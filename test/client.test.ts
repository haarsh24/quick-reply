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
