import assert from 'node:assert/strict';
import test from 'node:test';
import {
  USDC_TESTNET_ISSUER, assetConfig, canonicalInvoice, formatStroops,
  parseAmountToStroops, sha256Hex, splitAmount,
} from '../public/core.js';

test('split preserves every stroop', () => {
  const splits = splitAmount('10.0000001', [
    { name: 'A', percent: 60 }, { name: 'B', percent: 25 }, { name: 'C', percent: 15 },
  ]);
  assert.equal(splits.reduce((sum, item) => sum + BigInt(item.stroops), 0n), 100000001n);
  assert.deepEqual(splits.map((item) => item.amount), ['6.0000000', '2.5000000', '1.5000001']);
});

test('amount parser rejects excess precision', () => {
  assert.equal(parseAmountToStroops('1.0000001'), 10000001n);
  assert.equal(formatStroops(10000001n), '1.0000001');
  assert.throws(() => parseAmountToStroops('1.00000001'));
  assert.throws(() => parseAmountToStroops('0'));
});

test('USDC uses Circle testnet issuer', () => {
  assert.deepEqual(assetConfig('USDC'), { code: 'USDC', issuer: USDC_TESTNET_ISSUER, native: false });
  assert.equal(USDC_TESTNET_ISSUER, 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
});

test('invoice hash is deterministic', async () => {
  const invoice = { client: 'GCLIENT', freelancer: 'GFREE', milestone: 'Ship', amount: '25', asset: 'USDC', dueAt: '2027-01-01' };
  assert.equal(await sha256Hex(canonicalInvoice(invoice)), await sha256Hex(canonicalInvoice({ ...invoice })));
  assert.match(await sha256Hex(canonicalInvoice(invoice)), /^[0-9a-f]{64}$/);
});
