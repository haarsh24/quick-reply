import test from 'node:test';
import assert from 'node:assert/strict';
import { formatWordCount } from '../src/lib/text-utils.js';

test('counts words with correct singular and plural', () => {
  assert.equal(formatWordCount('hey'), '1 word');
  assert.equal(formatWordCount('hey you'), '2 words');
  assert.equal(formatWordCount('  spaced   out  text '), '3 words');
  assert.equal(formatWordCount(''), '0 words');
});
