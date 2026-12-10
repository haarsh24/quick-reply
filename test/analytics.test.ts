import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Vercel Web Analytics is installed and started when the app loads', () => {
  const pkg = JSON.parse(read('../package.json'));
  assert.ok(pkg.dependencies['@vercel/analytics'], '@vercel/analytics must be a dependency');

  const main = read('../src/main.tsx');
  assert.match(main, /from ['"]@vercel\/analytics['"]/);
  assert.match(main, /\binject\(/);
});

test('analytics never receives what people type or paste', () => {
  // Page views only: the app must not send custom events or message text to analytics.
  const app = read('../src/App.tsx');
  assert.doesNotMatch(app, /@vercel\/analytics/);
});
