const mongoose = require('mongoose');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { production } = require('./security');
const name = production ? '__Host-expense_session' : 'expense_session';
const options = { httpOnly: true, sameSite: 'strict', secure: production, path: '/' };
const audience = 'expense-tracker-web';
const Revoked = mongoose.models.RevokedSession || mongoose.model('RevokedSession',
  new mongoose.Schema({_id:String, until:{type:Date,expires:0}}));

function issue(res, user) {
  const token = jwt.sign({id:String(user._id), version:user.__v ?? 0}, process.env.JWT_SECRET,
    {algorithm:'HS256', audience, jwtid:crypto.randomUUID(), expiresIn:'1d'});
  res.cookie(name,token,{...options,maxAge:86400000});
}
function clear(res) { res.clearCookie(name, options); }
function read(req) {
  const token = (req.headers.cookie || '').split(';').map(v=>v.trim())
    .find(v=>v.startsWith(name+'='))?.slice(name.length+1);
  const claims = jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256'],audience});
  if (!claims.jti || !Number.isInteger(claims.exp)) throw new Error('Expired session');
  return claims;
}
async function revoke(req) {
  let claims;
  try { claims = read(req); } catch { return; }
  await Revoked.updateOne({_id:claims.jti},{$set:{until:new Date(claims.exp*1000)}},{upsert:true});
}
// A remembered browser never authorizes API access. Check it only after
// a password or Google credential succeeds. It has a fixed, non-sliding expiry.
const trustName = production ? '__Host-expense_trust' : 'expense_trust';
const trustAudience = 'expense-tracker-remembered-browser';
function remember(res, user) {
  const token = jwt.sign({id:String(user._id),version:user.__v ?? 0},process.env.JWT_SECRET,
    {algorithm:'HS256', audience:trustAudience, jwtid:crypto.randomUUID(), expiresIn:'30d'});
  res.cookie(trustName,token,{...options,maxAge:30*86400000});
}
function trusted(req, user) {
  const token = (req.headers.cookie || '').split(';').map(v=>v.trim())
    .find(v=>v.startsWith(trustName+'='))?.slice(trustName.length+1);
  if (!token) return false;
  try {
    const claims = jwt.verify(token,process.env.JWT_SECRET,
      {algorithms:['HS256'],audience:trustAudience,maxAge:'30d'});
    return Number.isInteger(claims.exp) && claims.id === String(user._id)
      && claims.version === (user.__v ?? 0);
  } catch { return false; }
}
function forget(res) { res.clearCookie(trustName, options); }

module.exports = {remember,trusted,forget,issue,read,clear,revoke,revoked:id=>Revoked.exists({_id:id})};
