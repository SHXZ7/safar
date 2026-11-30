import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampDrag, nextSlide, shouldUnlock, slideAt } from '../welcome-slider.ts';

test('the slider thumb stays inside its track', () => {
  assert.equal(clampDrag(-30, 200), 0);
  assert.equal(clampDrag(80, 200), 80);
  assert.equal(clampDrag(500, 200), 200);
  assert.equal(clampDrag(40, -10), 0);
});

test('a long drag or a quick flick unlocks, a short drag springs back', () => {
  assert.equal(shouldUnlock(119, 200, 0), false);
  assert.equal(shouldUnlock(120, 200, 0), true);
  assert.equal(shouldUnlock(60, 200, 1.2), true);
  assert.equal(shouldUnlock(20, 200, 2), false);
  assert.equal(shouldUnlock(-150, 200, -2), false);
  assert.equal(shouldUnlock(100, 0, 2), false);
});

test('slide position follows the scroll offset and wraps when auto advancing', () => {
  assert.equal(slideAt(0, 390, 3), 0);
  assert.equal(slideAt(200, 390, 3), 1);
  assert.equal(slideAt(2000, 390, 3), 2);
  assert.equal(slideAt(-40, 390, 3), 0);
  assert.equal(slideAt(100, 0, 3), 0);
  assert.equal(nextSlide(0, 3), 1);
  assert.equal(nextSlide(2, 3), 0);
  assert.equal(nextSlide(0, 0), 0);
});
