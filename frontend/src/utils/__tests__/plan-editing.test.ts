import { test } from 'node:test';
import assert from 'node:assert/strict';

import { calculateBudgetBreakdown, detectDayIcon } from '../plan-diff.ts';

test('calculateBudgetBreakdown parses budget and creates 4-way split', () => {
  const breakdown = calculateBudgetBreakdown('₹15,000', 15000);
  assert.equal(breakdown.totalBudget, 15000);
  assert.equal(breakdown.stay, 6300);
  assert.equal(breakdown.travel, 3600);
  assert.equal(breakdown.food, 2400);
  assert.equal(breakdown.entry, 750);
  assert.equal(breakdown.totalSpent, 13050);
  assert.ok(breakdown.totalSpent <= breakdown.totalBudget);
});

test('calculateBudgetBreakdown handles raw string without explicit estimated amount', () => {
  const breakdown = calculateBudgetBreakdown('12000 rupees');
  assert.equal(breakdown.totalBudget, 12000);
  assert.ok(breakdown.totalSpent > 0);
});

test('detectDayIcon detects transport types correctly', () => {
  assert.equal(detectDayIcon('Kochi to Munnar', 'KSRTC bus 4h'), 'bus');
  assert.equal(detectDayIcon('Tea estates & Mattupetty', 'Driver needed - cab'), 'cab');
  assert.equal(detectDayIcon('Munnar to Ernakulam', 'Train 16342'), 'train');
  assert.equal(detectDayIcon('Eravikulam National Park', 'Walk to sanctuary'), 'pin');
});



test('one-day allocations exclude overnight stay and preserve a small budget limit', () => {
  const breakdown = calculateBudgetBreakdown('₹800', 800, 1);
  assert.equal(breakdown.totalBudget, 800);
  assert.equal(breakdown.stay, 0);
  assert.ok(breakdown.totalSpent <= 800);
});
