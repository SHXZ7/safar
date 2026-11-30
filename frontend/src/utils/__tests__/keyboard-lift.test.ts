import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyboardLift } from '../keyboard-lift.ts';

test('the page rests in place while the keyboard is closed or only covers the spare space', () => {
  assert.equal(keyboardLift(0, 100, 400), 0);
  assert.equal(keyboardLift(60, 100, 400), 0);
  // With nothing spare below, a closed keyboard still must not nudge the page.
  assert.equal(keyboardLift(0, 0, 400), 0);
});

test('the page rises with the keyboard, leaving the area below the form behind it', () => {
  assert.equal(keyboardLift(336, 100, 400), 244);
  assert.equal(keyboardLift(200, 100, 400), 108);
});

test('the page never rises past the top of the screen', () => {
  assert.equal(keyboardLift(500, 40, 180), 180);
  assert.equal(keyboardLift(336, 100, -20), 0);
});
