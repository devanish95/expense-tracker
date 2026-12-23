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
const {advance,Rule}=require('./controllers/planner');
const send=(path,body={},cookie=token,method="post")=>request(app)[method]("/api/budget/planner/"+path).set("Cookie",cookie).set("X-Expense-Request","1").send(body);
test("Planner logs one sanitised event per failed request", async t => {
  const {Category} = require("./controllers/planner");
  const log = t.mock.method(console, "error", () => {});
  for (const name of ["MongoNetworkError", "private-marker"]) {
    const stub = t.mock.method(Category, "find", () => {
      throw Object.assign(new Error("private-marker"), {name});
    });
    const response = await send("sync").expect(500);
    stub.mock.restore();
    assert.equal(log.mock.callCount(), 1);
    const event = JSON.parse(log.mock.calls[0].arguments[0]);
    assert.deepEqual(event, {
      event: "request_failed", status: 500, operation: "planner",
      id: response.headers["x-request-id"],
      errorType: name === "MongoNetworkError" ? name : "Error"
    });
    assert.ok(event.id);
    assert.doesNotMatch(response.text, /private-marker/);
    log.mock.resetCalls();
  }
});

test("Month end restores original day",()=>{
 assert.equal(advance("2028-01-31",31),"2028-02-29");
 assert.equal(advance("2028-02-29",31),"2028-03-31");
});
test("Private categories and category budgets",async()=>{
 await send("sync",{},"").expect(401);
 const category={name:"Rent",icon:"Home",color:"#abc123"};
 await send("category",category).expect(200);
 await send("category",category).expect(400);
 assert.equal((await send("sync",{},second)).body.categories.length,0);
 for(const auth of [token,second])await request(app).put('/api/budget/categories?month=2026-12&category=Rent').set("Cookie",auth).set("X-Expense-Request","1").send({paise:200}).expect(auth===token?200:400);
});
test("Monthly entries sync once across tabs and stopping keeps history",async()=>{
 const start=new Date(Date.now()+19800000).toISOString().slice(0,10);
 const rule={start,description:"Travel",category:"Transport",type:"expense",paise:3999};
 await send("schedule",{...rule,paise:-1}).expect(400);
 const id=(await send("schedule",rule).expect(200)).body.rules[0]._id;
 await send("schedule/"+id,{},second,"delete").expect(200);
 assert.ok(await Rule.exists({_id:id}));
 await Rule.updateOne({_id:id},{next:start});
 await Promise.all([send("sync").expect(200),send("sync").expect(200)]);
 await send("schedule/"+id,{},token,"delete").expect(200);
 assert.equal((await send("sync")).body.rules.length,0);
 const tx=await require("./models/Transaction").find({user:user._id});
 assert.equal(tx.length,1);assert.equal(tx[0].amount,39.99);
});
