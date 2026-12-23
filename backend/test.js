const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const rawRequest = require('supertest');
function request(app) {
  const client = rawRequest(app);
  for (const verb of ['post','put','delete','patch']) {
    const send = client[verb].bind(client);
    client[verb] = path => send(path).set('X-Expense-Request','1');
  }
  return client;
}
const cookie = r => r.headers['set-cookie']?.[0]?.split(';')[0];
let mailFails = false;
let alerts = 0;
async function confirmed(path, body) {
  testCode = undefined;
  const first = await request(app).post(path).send(body).expect(202);
  assert(!cookie(first) && !first.body.token && !first.body.user && !!testCode,
    'Email challenge required before session issuance');
  const payload = {...body, challenge:first.body.challenge, code:testCode};
  if (body.name === 'Alice Johnson') {
    await request(app).post(path).send({...payload,code:'000000'}).expect(400);
    assert(true,'Incorrect sign-up code rejected');
  }
  const result = await request(app).post(path).send(payload);
  if (path.endsWith('/login') && body.email.startsWith('bob')) {
    await request(app).post(path).send(payload).expect(400);
    assert(true, 'Used login code rejected');
  }
  return result;
}

// Use disposable data and an in-process mail stub.

process.env.NODE_ENV = 'test';
delete process.env.VERCEL;
process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
let testCode;
require('nodemailer').createTransport = () => ({
  async sendMail(message) {
    if (mailFails) throw new Error("mock delivery failure");
    if (message.subject.includes("Sign-in alert")) alerts++;
    testCode = message.text.match(/\b[0-9]{6}\b/)?.[0];
  }
});

process.env.GOOGLE_CLIENT_ID = 'testing-only';
require('google-auth-library').OAuth2Client.prototype.verifyIdToken = async () => ({
  getPayload: () => ({sub:'mock-google',email:'google@example.com',email_verified:true,name:'Google Test'})
});

let mongoServer;
let app;

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

const passedTests = [];
const failedTests = [];

function assert(condition, description) {
  if (condition) {
    console.log(`  ${GREEN}✓ PASS:${RESET} ${description}`);
    passedTests.push(description);
  } else {
    console.error(`  ${RED}✗ FAIL:${RESET} ${description}`);
    failedTests.push(description);
  }
}

async function runTests() {
  console.log(`\n${BLUE}==================================================${RESET}`);
  console.log(`${BLUE}  Starting Expense Tracker Backend Test Suite  ${RESET}`);
  console.log(`${BLUE}==================================================\n${RESET}`);

  try {
    mongoServer = await MongoMemoryServer.create({instance:{args:process.platform === 'win32' ? [] : ['--nounixsocket']}});

    const uri = mongoServer.getUri();
    process.env.MONGODB_URI = uri;

    await mongoose.connect(uri);

    console.log(
      `${GREEN}✓ In-memory MongoDB connected for test suite${RESET}\n`
    );

    app = require('./server');
    delete process.env.VERCEL;

    let userAToken = '';
    let userAId = '';
    let userBToken = '';
    let userBId = '';
    let userATxId = '';

    console.log(
      `${BLUE}[1] Testing User Registration & Validation${RESET}`
    );

    const regResA = await confirmed('/api/auth/register', {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Test-only-123'
      });

    assert(
      regResA.status === 201,
      'User A registered successfully (Status 201)'
    );

    assert(
      !regResA.body.token && /HttpOnly/.test(regResA.headers['set-cookie'][0]) && /SameSite=Strict/.test(regResA.headers['set-cookie'][0]),
      'HttpOnly Strict cookie, no token in response'
    );

    assert(
      regResA.body.user.password === undefined,
      'Password is NOT exposed in response payload'
    );

    assert(
      regResA.body.user.name === 'Alice Johnson',
      'User name stored correctly'
    );

    userAToken = cookie(regResA);
    userAId = regResA.body.user.id;

    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        password: 'Test-only-123'
      });

    assert(
      dupRes.status === 409,
      'Duplicate email registration rejected with Status 409'
    );

    const shortPassRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'ElevenChars'
      });

    assert(
      shortPassRes.status === 400,
      'Short password (< 12 chars) rejected with Status 400'
    );

    const regResB = await confirmed('/api/auth/register', {
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'Test-only-123'
      });

    userBToken = cookie(regResB);
    userBId = regResB.body.user.id;

    assert(
      regResB.status === 201,
      'User B registered successfully for isolation tests'
    );

    console.log(
      `\n${BLUE}[2] Testing User Login & Credentials${RESET}`
    );

    const loginRes = await confirmed('/api/auth/login', {
        email: 'alice@example.com',
        password: 'Test-only-123'
      });

    assert(
      loginRes.status === 200,
      'User A login succeeded with valid credentials'
    );

    assert(
      !!cookie(loginRes) && !loginRes.body.token && alerts === 1,
      'Sign-in cookie and email alert'
    );

    const badPassRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'alice@example.com',
        password: 'wrongpassword'
      });

    assert(
      badPassRes.status === 401,
      'Login with incorrect password rejected with Status 401'
    );

    const noUserRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'nobody@example.com',
        password: 'Test-only-123'
      });

    assert(
      noUserRes.status === 401,
      'Login with non-existent email rejected with Status 401'
    );

    console.log(
      `\n${BLUE}[3] Testing Route Protection (JWT Authentication)${RESET}`
    );

    const noTokenRes = await request(app)
      .get('/api/transactions');

    assert(
      noTokenRes.status === 401,
      'Accessing /api/transactions without token returns Status 401'
    );

    const badTokenRes = await request(app)
      .get('/api/transactions')
      .set(
        'Authorization',
        'Bearer invalid_fake_token_string'
      );

    assert(
      badTokenRes.status === 401,
      'Accessing /api/transactions with invalid token returns Status 401'
    );

    const validTokenRes = await request(app)
      .get('/api/auth/me')
      .set(
        'Cookie', userAToken
      );

    assert(
      validTokenRes.status === 200,
      'Accessing /api/auth/me with valid token returns Status 200'
    );

    assert(
      validTokenRes.body.user.name === 'Alice Johnson',
      'Authenticated user identity verified'
    );

    console.log(
      `\n${BLUE}[4] Testing Transaction CRUD Operations${RESET}`
    );

    const incomeRes = await request(app)
      .post('/api/transactions')
      .set(
        'Cookie', userAToken
      )
      .send({
        type: 'income',
        amount: 40000,
        category: 'Salary',
        description: 'Monthly Software Dev Salary',
        date: '2026-08-30'
      });

    assert(
      incomeRes.status === 201,
      'Created income transaction (₹40,000 Salary)'
    );

    userATxId = incomeRes.body.transaction._id;

    const expenseRes = await request(app)
      .post('/api/transactions')
      .set(
        'Cookie', userAToken
      )
      .send({
        type: 'expense',
        amount: 2500,
        category: 'Food',
        description: 'Weekly Grocery Shopping',
        date: '2026-08-29'
      });

    assert(
      expenseRes.status === 201,
      'Created expense transaction (₹2,500 Grocery)'
    );

    const invalidAmtRes = await request(app)
      .post('/api/transactions')
      .set(
        'Cookie', userAToken
      )
      .send({
        type: 'expense',
        amount: -50,
        category: 'Food',
        description: 'Invalid'
      });

    assert(
      invalidAmtRes.status === 400,
      'Negative amount rejected with Status 400'
    );

    for (const amount of ['12abc', 1.234, true]) {
      const invalidCreate = await request(app)
        .post('/api/transactions')
        .set('Cookie', userAToken)
        .send({ type: 'expense', amount, category: 'Food', description: 'Invalid' });
      assert(invalidCreate.status === 400, `Create rejects ${JSON.stringify(amount)}`);

      const invalidUpdate = await request(app)
        .put(`/api/transactions/${userATxId}`)
        .set('Cookie', userAToken)
        .send({ amount });
      assert(invalidUpdate.status === 400, `Update rejects ${JSON.stringify(amount)}`);
    }

    const getTxRes = await request(app)
      .get('/api/transactions')
      .set(
        'Cookie', userAToken
      );

    assert(
      getTxRes.status === 200,
      'Fetched User A transactions list'
    );

    assert(
      getTxRes.body.transactions.length === 2,
      'User A has exactly 2 transactions'
    );

    const updateRes = await request(app)
      .put(`/api/transactions/${userATxId}`)
      .set(
        'Cookie', userAToken
      )
      .send({
        amount: 45000,
        description: 'Promoted Monthly Salary'
      });

    assert(
      updateRes.status === 200,
      'Updated transaction successfully (Status 200)'
    );

    assert(
      updateRes.body.transaction.amount === 45000,
      'Amount updated to 45000 in database'
    );

    assert(
      updateRes.body.transaction.description ===
        'Promoted Monthly Salary',
      'Description updated'
    );

    console.log(
      `\n${BLUE}[5] Testing User Data Isolation (Multi-User Privacy)${RESET}`
    );

    const userBTxRes = await request(app)
      .get('/api/transactions')
      .set(
        'Cookie', userBToken
      );

    assert(
      userBTxRes.body.transactions.length === 0,
      "User B cannot see User A's transactions (returns 0 records)"
    );

    const otherUpdateRes = await request(app)
      .put(`/api/transactions/${userATxId}`)
      .set(
        'Cookie', userBToken
      )
      .send({
        amount: 999999
      });

    assert(
      otherUpdateRes.status === 403,
      "User B editing User A's transaction rejected with Status 403 Forbidden"
    );

    const otherDeleteRes = await request(app)
      .delete(`/api/transactions/${userATxId}`)
      .set(
        'Cookie', userBToken
      );

    assert(
      otherDeleteRes.status === 403,
      "User B deleting User A's transaction rejected with Status 403 Forbidden"
    );

    console.log(
      `\n${BLUE}[6] Testing Filters & Deletion${RESET}`
    );

    const filterIncomeRes = await request(app)
      .get('/api/transactions?type=income')
      .set(
        'Cookie', userAToken
      );

    assert(
      filterIncomeRes.body.transactions.length === 1,
      'Filter by type=income returned 1 item'
    );

    assert(
      filterIncomeRes.body.transactions[0].type === 'income',
      'Filtered item is indeed income'
    );

    const delRes = await request(app)
      .delete(`/api/transactions/${userATxId}`)
      .set(
        'Cookie', userAToken
      );

    assert(
      delRes.status === 200,
      'User A deleted their own transaction successfully (Status 200)'
    );

    const afterDelRes = await request(app)
      .get('/api/transactions')
      .set(
        'Cookie', userAToken
      );

    assert(
      afterDelRes.body.transactions.length === 1,
      'Transaction count decreased to 1 after deletion'
    );

    const page = await request(app).get('/api/transactions?page=1')
      .set('Cookie', userAToken);
    assert(page.status === 200 && page.body.total === 1 && page.body.limit === 10,
      'Pagination returns the current record count and page size');

    const budget = await request(app).put('/api/budget')
      .set('Cookie', userAToken)
      .send({month:'2026-12',amount:10000});
    assert(budget.status === 200 && budget.body.amount === 10000, 'Monthly budget saved');
    const saved = await request(app).get('/api/budget?month=2026-12')
      .set('Cookie', userAToken);
    assert(saved.body.amount === 10000, 'Monthly budget loaded');

    const client = rawRequest.agent(app).set('X-Expense-Request','1');
    const email = 'alice@example.com';
    await client.post('/api/auth/send-otp').send({email}).expect(200);
    assert(Boolean(testCode), 'Test mail generated locally');
    const verified = await client.post('/api/auth/verify-otp').send({email,otp:testCode});
    assert(verified.status === 200, 'Email code accepted');
    const password = 'New-Test-Password-42';
    const reset = await client.post('/api/auth/reset-password').send({identifier:email,password});
    assert(reset.status === 200, 'Password changed after verification');
    const fresh = await confirmed('/api/auth/login',{email,password});
    require('node:assert').equal(fresh.status,200);
    assert(true, 'Sign in with the new password');
    await request(app).get('/api/auth/me').set('Cookie', userAToken).expect(401);
    assert(true, 'Previous session expired after reset');

    await request(app).get('/api/auth/me').set('Cookie', cookie(loginRes)).expect(401);
    const bob = await confirmed('/api/auth/login',{email:'bob@example.com',password:'Test-only-123'});
    await request(app).post('/api/auth/logout').set('Cookie', cookie(bob)).expect(200);
    await request(app).get('/api/auth/me').set('Cookie', cookie(bob)).expect(401);
    await request(app).get('/api/auth/me').set('Cookie',userBToken).expect(200);
    assert(true,'Single logout revokes one session');
    const second = await confirmed('/api/auth/login',{email:'bob@example.com',password:'Test-only-123'});
    await request(app).post('/api/auth/logout-all').set('Cookie',userBToken).expect(200);
    for (const value of [userBToken,cookie(second)]) {
      await request(app).get('/api/budget?month=2026-12').set('Cookie',value).expect(401);
      await request(app).get('/api/transactions').set('Cookie',value).expect(401);
    }
    await request(app).get('/api/auth/me').set('Cookie',cookie(fresh)).expect(200);
    assert(true,'All-device logout isolated by account');
    await rawRequest(app).post('/api/auth/logout').expect(403);
    await request(app).post('/api/auth/logout').set('Origin','https://other.invalid').expect(403);
    assert(true,'Origin and required request header checked');
    const pageRes = await request(app).get('/').expect(200);
    assert(pageRes.headers['x-frame-options']==='DENY' && !!pageRes.headers['content-security-policy'] &&
      !pageRes.headers['access-control-allow-origin'] && !pageRes.headers['x-powered-by'], 'Security headers and same-origin policy');
    const googleSignup = await confirmed('/api/auth/google',{credential:'mock'});
    const googleLogin = await confirmed('/api/auth/google',{credential:'mock'});
    assert(googleSignup.status===201 && googleLogin.status===200 && !!cookie(googleLogin),
      'Google account creation and sign-in require email confirmation (mock Google)');
    const signup = {email:'expiry@example.com',name:'Verify Code',password:'Test-only-123'};
    const pending = await request(app).post('/api/auth/register').send(signup).expect(202);
    await mongoose.model('SignInCode').updateOne({_id:pending.body.challenge},{$set:{expiresAt:new Date(0)}});
    await request(app).post('/api/auth/register').send({...signup,code:testCode,challenge:pending.body.challenge}).expect(400);
    assert(!await mongoose.model('User').exists({email:signup.email}), 'Expired code cannot create a user');
    const person = {email:'remember@example.com',password:'Private-test-123'};
    const enrolled = await confirmed('/api/auth/register',{...person,name:'Private Browser',rememberBrowser:true});
    const trustHeader = enrolled.headers['set-cookie'].find(item=>item.startsWith('expense_trust='));
    const trust = trustHeader.split(';')[0];
    assert(/HttpOnly/.test(trustHeader) && /Max-Age=2592000/.test(trustHeader),
      'Opt-in creates a 30-day HttpOnly browser cookie');
    assert(!regResA.headers['set-cookie'].some(h=>h.startsWith('expense_trust=')), 'Trust defaults to off');
    await request(app).get('/api/auth/me').set('Cookie',trust).expect(401);
    await request(app).post('/api/auth/login').set('Cookie',trust).send({...person,password:'wrong'}).expect(401);
    assert(true,'Trust alone cannot sign in or access the dashboard');
    await request(app).post('/api/auth/logout').set('Cookie',cookie(enrolled)).expect(200);
    const remembered = await request(app).post('/api/auth/login').set('Cookie',trust)
      .send({...person,rememberBrowser:true}).expect(200);
    assert(!!cookie(remembered) && remembered.headers['set-cookie'].length===1,
      'Local logout preserves trust without extending its expiry');
    await request(app).post('/api/auth/login').send(person).expect(202);
    await request(app).post('/api/auth/login').set('Cookie',trust).send({email,password}).expect(202);
    assert(true,'New browser or different account needs a code');
    const sessions = require('./middleware/sessions');
    const originalNow = Date.now;
    const now = originalNow();
    try {
      Date.now = () => now + 31*86400000;
      assert(!sessions.trusted({headers:{cookie:trust}},{_id:enrolled.body.user.id,__v:0}), 'Expired trust rejected');
    } finally { Date.now = originalNow; }
    await request(app).post('/api/auth/logout-all').set('Cookie',cookie(remembered)).expect(200);
    await request(app).post('/api/auth/login').set('Cookie',trust).send(person).expect(202);
    assert(true,'Logout all invalidates existing browser trust on server');
    const again = await confirmed('/api/auth/login',{...person,rememberBrowser:true});
    const trust2 = again.headers['set-cookie'].find(item=>item.startsWith('expense_trust=')).split(';')[0];
    const resetClient = rawRequest.agent(app).set('X-Expense-Request','1');
    await resetClient.post('/api/auth/send-otp').send({email:person.email}).expect(200);
    await resetClient.post('/api/auth/verify-otp').send({email:person.email,otp:testCode}).expect(200);
    person.password = 'Updated-Test-Only-234';
    await resetClient.post('/api/auth/reset-password').send(person).expect(200);
    await request(app).post('/api/auth/login').set('Cookie',trust2).send(person).expect(202);
    assert(true,'Password reset revokes trust even if another browser retains its cookie');
    mailFails = true;
    const noMail = await request(app).post('/api/auth/login').send({email,password}).expect(503);
    assert(!cookie(noMail),'No session if email delivery fails');
    let status;
    for(let i=0;i<62 && status!==429;i++)
      status=(await request(app).post('/api/auth/login').send({})).status;
    assert(status===429,'Shared IP rate limit enforced');
    console.log('Passed: ' + passedTests.length + ' | Failed: ' + failedTests.length);
  } catch (error) {
    console.error(
      `\n${RED}Test runner error:${RESET}`,
      error
    );

    failedTests.push(error.message);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    if (mongoServer) {
      await mongoServer.stop();
    }

    if (failedTests.length > 0) {
      console.error(
        `${RED}Tests failed: ${failedTests.length}${RESET}`
      );

      process.exit(1);
    } else {
      process.exit(0);
    }
  }
}

runTests();
