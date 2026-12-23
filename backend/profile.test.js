const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const request = require('supertest');
process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
process.env.NODE_ENV = 'test';
delete process.env.VERCEL;
require('nodemailer').createTransport = () => ({ sendMail: async () => {} });
const app = require('./server');
const User = require('./models/User');
const sessions = require('./middleware/sessions');
let mongo, user, other, token, second, trust;
const old = 'Private-test-123', next = 'Another-test-456';
function issue(person, remember = false) {
  let result;
  (remember ? sessions.remember : sessions.issue)({
    cookie: (name, value) => { result = name + '=' + value; }
  }, person);
  return result;
}
const post = (route, data, auth = token) => request(app).post('/api/auth/'+route)
  .set('X-Expense-Request','1').set('Cookie',auth).send(data);
const read = auth => request(app).get('/api/auth/profile').set('Cookie',auth);
before(async () => {
  mongo = await MongoMemoryServer.create({instance:{args:process.platform === 'win32' ? [] : ['--nounixsocket']}});
  await mongoose.connect(mongo.getUri());
  user = await User.create({name:'Demo User',email:'demo@example.com',password:old,isVerified:true});
  other = await User.create({name:'Google Test',email:'google@example.com',googleId:'stub',authProvider:'google'});
  token = issue(user);
  second = issue(user);
  trust = issue(user,true);
});
after(async () => { await mongoose.disconnect(); await mongo?.stop(); });
test('Profile and changes require a session', async () => {
  await read(trust).expect(401);
  for (const path of ['profile','change-password']) await post(path,{},trust).expect(401);
});
test('Profile excludes secrets and identifies browser trust', async () => {
  const {body} = await read(token+'; '+trust).expect(200);
  assert.deepEqual(Object.keys(body.user).sort(),['_id','email','hasPassword','id','joined','name','provider','trusted']);
  assert.equal(body.user.trusted,true);
});
test('Name validation and account isolation', async () => {
  for (const body of [{name:' '},{name:'a'.repeat(101)},{name:'Test',email:other.email},{name:'Change',_id:other.id}])
    await post('profile',body).expect(400);
  await post('profile',{name:'  Aarav Shah  '}).expect(200);
  assert.equal((await read(second)).body.user.name,'Aarav Shah');
  assert.equal((await read(issue(other))).body.user.name,other.name);
});
test('Google-only account needs email recovery', async () => {
  assert.equal((await read(issue(other))).body.user.hasPassword,false);
  await post('change-password',{currentPassword:old,newPassword:next},issue(other)).expect(400);
});
test('Weak, reused and incorrect credentials are rejected', async () => {
  for (const [currentPassword,newPassword,status] of [[old,'short',400],[old,'🙃'.repeat(19),400],[old,old,400],['bad',next,403]])
    await post('change-password',{currentPassword,newPassword}).expect(status);
  await read(token).expect(200);
});
test('Change revokes sessions, trust and pending resets only for the caller', async () => {
  const untouched = issue(other);
  await User.updateOne({_id:user.id},{$set:{resetPasswordToken:'pending',resetPasswordExpires:new Date(Date.now()+60000)}});
  const r = await post('change-password',{currentPassword:old,newPassword:next}).expect(200);
  assert.ok(r.headers['set-cookie'].some(c=>c.startsWith('expense_trust=;')));
  for (const value of [token,second]) await read(value).expect(401);
  await read(untouched).expect(200);
  const updated = await User.findById(user.id).select('+resetPasswordToken');
  assert.ok(!updated.resetPasswordToken);
  assert.ok(await updated.comparePassword(next));
  await post('login',{email:user.email,password:old},trust).expect(401);
  await post('login',{email:user.email,password:next},trust).expect(202);
});
test('Too many password attempts are blocked',async () => {
  const fresh = issue(await User.findById(user.id));
  let status;
  for(let i=0;i<6;i++){
    status=(await post('change-password',{currentPassword:'bad',newPassword:old},fresh)).status;
    if(status===429) break;
  }
  assert.equal(status,429);
});
