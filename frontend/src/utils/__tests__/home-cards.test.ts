import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryLabelKey, formatVisitTime, seasonLabel, sentenceCase } from '../home-cards.ts';

test('visit time badges read as minutes or hours', () => {
  assert.equal(formatVisitTime(30), '30 min');
  assert.equal(formatVisitTime(60), '1 h');
  assert.equal(formatVisitTime(90), '1.5 h');
  assert.equal(formatVisitTime(100), '1.7 h');
  assert.equal(formatVisitTime(120), '2 h');
});

test('place categories keep their existing labels', () => {
  assert.equal(categoryLabelKey('waterfall'), 'WATER & WILDERNESS');
  assert.equal(categoryLabelKey('beach'), 'BY THE SEA');
  assert.equal(categoryLabelKey('attraction'), 'LOCAL DISCOVERIES');
});

test('place page labels read naturally', () => {
  assert.equal(sentenceCase('BY THE SEA'), 'By the sea');
  assert.equal(sentenceCase(''), '');
  assert.equal(seasonLabel(['year-round']), 'Year-round');
  assert.equal(seasonLabel(['oct-mar']), 'Oct – Mar');
  assert.equal(seasonLabel(['winter', 'monsoon']), 'Winter, Monsoon');
});

