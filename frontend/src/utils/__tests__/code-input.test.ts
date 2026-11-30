import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeSlots, sanitizeCode } from '../code-input.ts';

test('codes keep digits only and stop at the longest accepted length', () => {
  assert.equal(sanitizeCode('', 6), '');
  assert.equal(sanitizeCode(' 24 68-10 ', 6), '246810');
  assert.equal(sanitizeCode('abc', 8), '');
  assert.equal(sanitizeCode('1234567890', 8), '12345678');
});

test('code boxes start at the shortest length and grow for longer email codes', () => {
  assert.equal(codeSlots(0, 6, 8), 6);
  assert.equal(codeSlots(6, 6, 8), 6);
  assert.equal(codeSlots(7, 6, 8), 7);
  assert.equal(codeSlots(12, 6, 8), 8);
  assert.equal(codeSlots(3, 6, 6), 6);
});
