const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const { headers } = require('./middleware/security');
const handlers = require('./controllers/transactionController');
const Transaction = require('./models/Transaction');

const cases = [
  ['list', 'getTransactions', 'find'],
  ['create', 'addTransaction', 'create'],
  ['update', 'updateTransaction', 'findById'],
  ['delete', 'deleteTransaction', 'findById'],
  ['summary', 'getTransactionSummary', 'aggregate']
];

for (const [operation, handler, method] of cases) {
  test(operation + ' logs one sanitized failure', async t => {
    const app = express();
    const logger = t.mock.method(console, 'error', () => {});
    const expected = operation === 'delete' ? 'Error' : 'MongoNetworkError';
    t.mock.method(Transaction, method, () => {
      const err = new Error('private-marker');
      err.name = operation === 'delete' ? 'private-marker' : expected;
      throw err;
    });
    app.use(headers, express.json());
    app.post('/:id', (req, res) => {
      req.user = { _id: 'private-marker' };
      return handlers[handler](req, res);
    });
    const response = await request(app).post('/1234567890abcdef12345678')
      .send({type:'expense', amount:12, category:'Food', description:'private-marker'})
      .expect(500);
    assert.doesNotMatch(response.text, /private-marker/);
    assert.equal(logger.mock.callCount(), 1);
    const args = logger.mock.calls[0].arguments;
    assert.equal(args.length, 1);
    assert.ok(response.headers['x-request-id']);
    assert.deepEqual(JSON.parse(args[0]), {
      event:'request_failed', id:response.headers['x-request-id'],
      status:500, operation, errorType:expected
    });
  });
}
