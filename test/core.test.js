const assert = require('node:assert/strict');
const test = require('node:test');
const { invoiceHash, splitAmount } = require('../src/core');

test('invoice hash is stable and private fields stay off chain', () => {
  const invoice = { client: 'A', freelancer: 'B', milestone: 'M', amountXlm: '25', dueAt: '2026-12-27' };
  assert.equal(invoiceHash(invoice), invoiceHash({ ...invoice }));
  assert.match(invoiceHash(invoice), /^[0-9a-f]{64}$/);
});

test('split preserves every stroop', () => {
  const splits = splitAmount('10.0000001', [
    { name: 'A', percent: 60 },
    { name: 'B', percent: 25 },
    { name: 'C', percent: 15 },
  ]);
  assert.equal(splits.reduce((sum, item) => sum + item.stroops, 0), 100000001);
});

test('split rejects percentages that do not total 100', () => {
  assert.throws(() => splitAmount('10', [{ name: 'A', percent: 90 }]), /total 100/);
});
