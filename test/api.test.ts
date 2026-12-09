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

test('the function may run longer than the browser waits, so fallbacks can finish', async () => {
  const { readFileSync } = await import('node:fs');
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(config.functions['api/generate-replies.ts'].maxDuration >= 55, true);
});
