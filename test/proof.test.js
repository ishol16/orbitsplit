import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('proof renders without wallet SDK imports', async () => {
  const [index, proofJs, appJs, proofRaw] = await Promise.all([
    readFile(new URL('../public/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/proof.js', import.meta.url), 'utf8'),
    readFile(new URL('../public/app.js', import.meta.url), 'utf8'),
    readFile(new URL('../public/proof.json', import.meta.url), 'utf8'),
  ]);
  const proof = JSON.parse(proofRaw);
  assert.equal(index.includes('Loading proof'), false);
  assert.match(index, /<script src="proof\.js"><\/script>/);
  assert.equal(proofJs.includes('import '), false);
  assert.equal(appJs.includes("fetch('proof.json')"), false);
  for (const url of Object.values(proof.explorer)) {
    assert.equal(index.includes(url), true, url);
  }
});
