import test from 'node:test';
import assert from 'node:assert/strict';
import fn from '../api/generate-replies.js';

const url = 'http://x/api/generate-replies';

test('API function rejects GET', async () => {
  assert.equal((await fn.fetch(new Request(url))).status, 405);
});

test('API function rejects invalid JSON', async () => {
  const res = await fn.fetch(new Request(url, { method: 'POST', body: '{nope' }));
  assert.equal(res.status, 400);
});
