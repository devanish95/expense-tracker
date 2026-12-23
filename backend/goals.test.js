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
before(async () => {
  mongo = await MongoMemoryServer.create({instance:{args:process.platform === 'win32' ? [] : ['--nounixsocket']}});
  await mongoose.connect(mongo.getUri());
  user = await User.create({name:'Demo User',email:'demo@example.com',password:old,isVerified:true});
  other = await User.create({name:'Google Test',email:'google@example.com',googleId:'stub',authProvider:'google'});
  token = issue(user);
  second = issue(other);
  trust = issue(user,true);
});
after(async () => { await mongoose.disconnect(); await mongo?.stop(); });
const data={name:"Trip",target:10001,saved:42,scene:"Coast"};
function api(method,body,id="",cookie=token){
  return request(app)[method]("/api/budget/goals"+(id?"/"+id:"")).set("X-Expense-Request","1").set("Cookie",cookie).send(body);
}
test("Requires a session",async()=>{await api("get",undefined,"","").expect(401)});
test("Validates integer paise, cover and range",async()=>{
  for(const bad of [{name:" "},{scene:"bad"},{target:0},{saved:0.5},{saved:10002},{saved:-1}])
    await api("post",{...data,...bad}).expect(400);
});
test("Isolated goals, stale writes, completion and deletion",async()=>{
  const g=(await api("post",data).expect(201)).body.goal;
  assert.deepEqual((await api("get",undefined,"",second)).body.goals,[]);
  for(const m of ["put","delete"]) await api(m,g,g._id,second).expect(409);
  const updated=(await api("put",{...g,saved:g.target},g._id).expect(200)).body.goal;
  await api("put",g,g._id).expect(409);
  await api("delete",g,g._id).expect(409);
  assert.equal((await api("get")).body.goals[0].saved,10001);
  await api("delete",updated,g._id).expect(200);
  assert.deepEqual((await api("get")).body.goals,[]);
});
