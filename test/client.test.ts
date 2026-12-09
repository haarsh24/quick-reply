import test from 'node:test';
import assert from 'node:assert/strict';
import { generateReplies } from '../src/lib/gemini.js';

const stub = (res: Response) => {
  globalThis.fetch = (async () => res) as typeof fetch;
};

test('a missing backend is an error, not canned replies', async () => {
  stub(new Response('NOT_FOUND', { status: 404 }));
  await assert.rejects(generateReplies('my dog passed away', 'rizz'), /try again/i);
});

test('shows the message the server sent', async () => {
  stub(Response.json({ error: 'Too many requests. Wait a minute.' }, { status: 429 }));
  await assert.rejects(generateReplies('hi', 'rizz'), /Wait a minute/);
});

test('a network failure is an error', async () => {
  globalThis.fetch = (async () => {
    throw new TypeError('offline');
  }) as typeof fetch;
  await assert.rejects(generateReplies('hi', 'rizz'), /connection/i);
});

test('waits long enough for a model fallback, then says it took too long', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let aborted = false;
  globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init!.signal!.addEventListener('abort', () => {
        aborted = true;
        reject(new DOMException('aborted', 'AbortError'));
      });
    })) as typeof fetch;

  const pending = generateReplies('hi', 'rizz').catch((e: Error) => e);
  t.mock.timers.tick(40_000);
  await Promise.resolve();
  assert.equal(aborted, false, 'should still be waiting after 40s');
  t.mock.timers.tick(15_000);
  const error = (await pending) as Error;
  assert.equal(aborted, true);
  assert.match(error.message, /too long/i);
});
