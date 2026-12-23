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
function call(method, category='Food', paise=12345, auth=token, month='2026-12') {
  return request(app)[method]('/api/budget/categories').query({category,month})
    .set('X-Expense-Request','1').set('Cookie',auth).send(method==='put'?{paise}:undefined);
}
async function list(auth=token,month='2026-12'){
  return (await call('get','',0,auth,month).expect(200)).body.limits;
}
test('All operations require a session',async()=>{
  for(const m of ['get','put','delete']) await call(m,'Food',100,trust).expect(401);
});
test('Invalid month, income categories and invalid amounts rejected',async()=>{
  await call('get','',1,token,'2026-13').expect(400);
  for(const cat of ['','Salary','Freelance','__proto__']) await call('put',cat).expect(400);
  for(const n of [null,'1',0,-1,1.4,1e11]) await call('put','Bills',n).expect(400);
  assert.deepEqual(await list(),[]);
});
test('Updating a limit keeps a single entry with exact paise',async()=>{
  await call('put').expect(200);
  await call('put','Food',111).expect(200);
  assert.deepEqual(await list(),[{category:'Food',paise:111}]);
});
test('Limits are isolated by account and month',async()=>{
  assert.deepEqual(await list(second),[]);
  assert.deepEqual(await list(token,'2026-11'),[]);
  await call('delete','Food',0,second).expect(200);
  assert.equal((await list())[0].paise,111);
});
test('Removing one limit preserves other categories and monthly budget',async()=>{
  await request(app).put('/api/budget').set('Cookie',token).set('X-Expense-Request','1')
    .send({month:'2026-12',amount:1000}).expect(200);
  await call('put','Bills',1).expect(200);
  await call('delete').expect(200);
  assert.deepEqual(await list(),[{category:'Bills',paise:1}]);
  assert.equal((await request(app).get('/api/budget?month=2026-12').set('Cookie',token)).body.amount,1000);
});
