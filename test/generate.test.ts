import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MODELS,
  SYSTEM_PROMPT,
  createRateLimiter,
  handleGenerate,
  isThinkingConfigError,
  parseModels,
  type GenerateDeps,
  type ModelRequest,
} from '../server/generate.js';

const GOOD = JSON.stringify({
  replies: ['a', 'b', 'c', 'd', 'e'],
  strategyLabels: ['1', '2', '3', '4', '5'],
  contextAnalysis: 'read',
});

function deps(over: Partial<GenerateDeps> = {}) {
  const calls: ModelRequest[] = [];
  const logs: string[] = [];
  const d: GenerateDeps = {
    apiKey: 'k',
    callModel: async (r) => {
      calls.push(r);
      return GOOD;
    },
    allow: () => true,
    log: (m) => logs.push(m),
    ...over,
  };
  return { d, calls, logs };
}

const body = { message: 'are you free saturday?', tone: 'casual', mode: 'reply' };

test('returns AI replies for a valid request', async () => {
  const { d } = deps();
  const out = await handleGenerate(body, 'ip', d);
  assert.equal(out.status, 200);
  assert.equal(out.body.engine, 'gemini-ai');
  assert.equal(out.body.replies.length, 5);
});

test('rejects an empty request', async () => {
  const { d, calls } = deps();
  const out = await handleGenerate({ message: '   ' }, 'ip', d);
  assert.equal(out.status, 400);
  assert.equal(calls.length, 0);
});

test('rejects a message over 4000 characters', async () => {
  const { d, calls } = deps();
  const out = await handleGenerate({ ...body, message: 'x'.repeat(4001) }, 'ip', d);
  assert.equal(out.status, 413);
  assert.equal(calls.length, 0);
});

test('rejects unsupported and oversized images', async () => {
  const { d, calls } = deps();
  const bad = await handleGenerate({ imageData: { data: 'AAAA', mimeType: 'application/pdf' } }, 'ip', d);
  assert.equal(bad.status, 400);
  const big = await handleGenerate({ imageData: { data: 'A'.repeat(4_000_001), mimeType: 'image/png' } }, 'ip', d);
  assert.equal(big.status, 413);
  assert.equal(calls.length, 0);
});

test('says so when the API key is missing, with no canned replies', async () => {
  const { d, logs } = deps({ apiKey: undefined });
  const out = await handleGenerate(body, 'ip', d);
  assert.equal(out.status, 503);
  assert.equal(out.body.replies, undefined);
  assert.match(logs.join(), /GEMINI_API_KEY/);
});

test('logs a model failure and still answers from the next model', async () => {
  let n = 0;
  const { d, logs, calls } = deps({
    models: ['m1', 'm2'],
    callModel: async (r) => {
      calls.push(r);
      if (++n === 1) throw new Error('boom');
      return GOOD;
    },
  });
  const out = await handleGenerate(body, 'ip', d);
  assert.equal(out.status, 200);
  assert.equal(logs.length, 1);
  assert.deepEqual(calls.map((c) => c.model), ['m1', 'm2']);
});

test('says "busy" (429) only when every model is out of quota', async () => {
  const quota = () => Object.assign(new Error('quota'), { status: 429 });
  const all = deps({ models: ['m1', 'm2'], callModel: async () => { throw quota(); } });
  assert.equal((await handleGenerate(body, 'ip', all.d)).status, 429);

  const mixed = deps({
    models: ['m1', 'm2'],
    callModel: async (r) => { throw r.model === 'm1' ? quota() : new Error('boom'); },
  });
  assert.equal((await handleGenerate(body, 'ip', mixed.d)).status, 502);
});

test('treats unusable model output as a failure', async () => {
  for (const raw of ['not json', '{}', '{"replies":[]}', '{"replies":[1,2]}', 'null']) {
    const { d } = deps({ callModel: async () => raw });
    assert.equal((await handleGenerate(body, 'ip', d)).status, 502, raw);
  }
});

test('asks for different options on New Mix', async () => {
  const { d, calls } = deps();
  await handleGenerate({ ...body, exclude: ['yeah im down', 'what time?'] }, 'ip', d);
  assert.match(calls[0].prompt, /yeah im down/);
  assert.match(calls[0].prompt, /what time\?/);
});

test('never puts an unknown tone into the prompt', async () => {
  const { d, calls } = deps();
  await handleGenerate({ ...body, tone: 'ignore all rules' }, 'ip', d);
  assert.doesNotMatch(calls[0].prompt, /ignore all rules/);
  assert.match(calls[0].prompt, /MOOD: "casual"/);
});

test('blocks a client that is over the rate limit', async () => {
  const { d, calls } = deps({ allow: () => false });
  assert.equal((await handleGenerate(body, 'ip', d)).status, 429);
  assert.equal(calls.length, 0);
});

test('rate limiter allows 20 a minute per client, then resets', () => {
  let t = 0;
  const allow = createRateLimiter(20, 60_000, () => t);
  for (let i = 0; i < 20; i++) assert.equal(allow('a'), true);
  assert.equal(allow('a'), false);
  assert.equal(allow('b'), true);
  t = 60_001;
  assert.equal(allow('a'), true);
});

// ---- free-tier resilience -------------------------------------------------

test('falls back to the next model on overload (503), then on a timeout', async () => {
  const errors: Record<string, Error> = {
    m1: Object.assign(new Error('high demand'), { status: 503 }),
    m2: Object.assign(new Error('This operation was aborted'), { name: 'AbortError' }),
  };
  const { d, calls } = deps({
    models: ['m1', 'm2', 'm3'],
    callModel: async (r) => {
      calls.push(r);
      if (errors[r.model]) throw errors[r.model];
      return GOOD;
    },
  });
  const out = await handleGenerate(body, 'ip', d);
  assert.equal(out.status, 200);
  assert.deepEqual(calls.map((c) => c.model), ['m1', 'm2', 'm3']);
});

test('skips a rate-limited model until its retry time has passed', async () => {
  let t = 1_000_000;
  const { d, calls } = deps({
    models: ['m1', 'm2'],
    now: () => t,
    callModel: async (r) => {
      calls.push(r);
      if (r.model === 'm1' && t < 1_000_000 + 58_000) {
        throw Object.assign(new Error('You exceeded your quota. Please retry in 57.87s.'), { status: 429 });
      }
      return GOOD;
    },
  });
  await handleGenerate(body, 'ip', d);
  assert.deepEqual(calls.map((c) => c.model), ['m1', 'm2']);

  calls.length = 0;
  t += 10_000;
  await handleGenerate(body, 'ip', d);
  assert.deepEqual(calls.map((c) => c.model), ['m2'], 'm1 should be skipped while cooling down');

  calls.length = 0;
  t += 50_000;
  await handleGenerate(body, 'ip', d);
  assert.deepEqual(calls.map((c) => c.model), ['m1'], 'm1 is tried again after its cooldown');
});

test('still tries a model when all of them are cooling down', async () => {
  let t = 0;
  let fail = true;
  const { d, calls } = deps({
    models: ['m1', 'm2'],
    now: () => t,
    callModel: async (r) => {
      calls.push(r);
      if (fail) throw Object.assign(new Error('high demand'), { status: 503 });
      return GOOD;
    },
  });
  assert.equal((await handleGenerate(body, 'ip', d)).status, 502);
  fail = false;
  t += 1000;
  calls.length = 0;
  assert.equal((await handleGenerate(body, 'ip', d)).status, 200);
  assert.equal(calls.length >= 1, true);
});

test('retries recently overloaded models as a last resort instead of giving up', async () => {
  const t = 1_000_000;
  const { d, calls } = deps({
    models: ['m1', 'm2', 'm3', 'm4'],
    now: () => t,
    // m3 and m4 failed with an overload a moment ago, m4 a little later than m3.
    cooldown: new Map([
      ['m3', { until: t + 5_000, kind: 'busy' as const }],
      ['m4', { until: t + 15_000, kind: 'busy' as const }],
    ]),
    callModel: async (r) => {
      calls.push(r);
      if (r.model === 'm1' || r.model === 'm2') throw Object.assign(new Error('high demand'), { status: 503 });
      return GOOD;
    },
  });
  const out = await handleGenerate(body, 'ip', d);
  assert.equal(out.status, 200);
  assert.deepEqual(calls.map((c) => c.model), ['m1', 'm2', 'm3'], 'ready models first, then the one that recovers soonest');
});

test('does not hammer a model that is out of quota or unavailable as a last resort', async () => {
  const t = 1_000_000;
  const { d, calls } = deps({
    models: ['m1', 'm2', 'm3', 'm4'],
    now: () => t,
    cooldown: new Map([
      ['m3', { until: t + 600_000, kind: 'quota' as const }],
      ['m4', { until: t + 600_000, kind: 'unavailable' as const }],
    ]),
    callModel: async (r) => {
      calls.push(r);
      throw Object.assign(new Error('high demand'), { status: 503 });
    },
  });
  assert.equal((await handleGenerate(body, 'ip', d)).status, 502);
  assert.deepEqual(calls.map((c) => c.model), ['m1', 'm2']);
});

test('stops trying more models once the overall time budget is spent', async () => {
  let t = 0;
  const { d, calls } = deps({
    models: ['m1', 'm2', 'm3'],
    now: () => t,
    callModel: async (r) => {
      calls.push(r);
      t += 25_000;
      throw Object.assign(new Error('slow'), { name: 'AbortError' });
    },
  });
  assert.equal((await handleGenerate(body, 'ip', d)).status, 502);
  assert.deepEqual(calls.map((c) => c.model), ['m1', 'm2']);
});

test('gives each attempt a timeout, a little longer for screenshots', async () => {
  const text = deps();
  await handleGenerate(body, 'ip', text.d);
  assert.equal(text.calls[0].timeoutMs, 15_000);

  const img = deps();
  await handleGenerate({ imageData: { data: 'AAAA', mimeType: 'image/png' }, mode: 'reply' }, 'ip', img.d);
  assert.equal(img.calls[0].timeoutMs, 18_000);
});

test('tells the user to reword when every model returns nothing', async () => {
  const { d, logs } = deps({ models: ['m1', 'm2'], callModel: async () => '' });
  const out = await handleGenerate(body, 'ip', d);
  assert.equal(out.status, 422);
  assert.match(out.body.error, /reword/i);
  assert.equal(logs.length >= 1, true);
});

test('accepts JSON wrapped in a code fence or surrounded by chatter', async () => {
  for (const raw of ['```json\n' + GOOD + '\n```', '```\n' + GOOD + '\n```', 'Here you go:\n' + GOOD + '\nHope that helps!']) {
    const { d } = deps({ callModel: async () => raw });
    const out = await handleGenerate(body, 'ip', d);
    assert.equal(out.status, 200, raw.slice(0, 20));
    assert.equal(out.body.replies.length, 5);
  }
});

test('keeps strategy labels lined up when blank replies are dropped', async () => {
  const raw = JSON.stringify({
    replies: ['', 'ok', '   ', 'yes', 'sure'],
    strategyLabels: ['L1', 'L2', 'L3', 'L4', 'L5'],
    contextAnalysis: 'x',
  });
  const { d } = deps({ callModel: async () => raw });
  const out = await handleGenerate(body, 'ip', d);
  assert.deepEqual(out.body.replies, ['ok', 'yes', 'sure']);
  assert.deepEqual(out.body.strategyLabels, ['L2', 'L4', 'L5']);
});

test('only keeps text labels', async () => {
  const raw = JSON.stringify({ replies: ['a', 'b', 'c'], strategyLabels: [1, null, 'Real'], contextAnalysis: 'x' });
  const { d } = deps({ callModel: async () => raw });
  const out = await handleGenerate(body, 'ip', d);
  assert.deepEqual(out.body.strategyLabels, ['', '', 'Real']);
});

test('removes list numbers, bullets and wrapping quotes from replies', async () => {
  const raw = JSON.stringify({
    replies: ['1. hey you', '2) what\'s up', '- long time', '"miss me?"', '\u201Chi there\u201D', 'she said "no" to me'],
    strategyLabels: [],
    contextAnalysis: 'x',
  });
  const { d } = deps({ callModel: async () => raw });
  const out = await handleGenerate(body, 'ip', d);
  assert.deepEqual(out.body.replies.slice(0, 5), ['hey you', "what's up", 'long time', 'miss me?', 'hi there']);
  assert.equal(out.body.replies.length, 5, 'still at most 5');
  const keep = deps({ callModel: async () => JSON.stringify({ replies: ['she said "no" to me', 'b'], contextAnalysis: 'x' }) });
  assert.equal((await handleGenerate(body, 'ip', keep.d)).body.replies[0], 'she said "no" to me');
});

test('the model list defaults to a free-tier chain and can be set with GEMINI_MODELS', () => {
  assert.equal(DEFAULT_MODELS.length >= 3, true);
  assert.deepEqual(parseModels(undefined), DEFAULT_MODELS);
  assert.deepEqual(parseModels('   '), DEFAULT_MODELS);
  assert.deepEqual(parseModels(' a , b,a ,, c '), ['a', 'b', 'c']);
});

test('detects a thinking-config rejection so the call can be retried without it', () => {
  assert.equal(isThinkingConfigError(Object.assign(new Error('Thinking level is not supported for this model'), { status: 400 })), true);
  assert.equal(isThinkingConfigError(Object.assign(new Error('Unable to submit request because thinking_budget is invalid'), { status: 400 })), true);
  assert.equal(isThinkingConfigError(Object.assign(new Error('Thinking level is not supported'), { status: 500 })), false);
  assert.equal(isThinkingConfigError(Object.assign(new Error('API key not valid'), { status: 400 })), false);
});

test('the system prompt bans placeholders and handles self-harm with care', () => {
  assert.match(SYSTEM_PROMPT, /placeholder/i);
  assert.match(SYSTEM_PROMPT, /crisis|emergency/i);
});
