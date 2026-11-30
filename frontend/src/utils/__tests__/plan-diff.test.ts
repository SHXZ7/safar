import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlanDiff,
  normalizeTripPlan,
} from '../plan-diff.ts';
import type { TripPlanResult } from '../plan-diff.ts';

const BASE_PLAN: TripPlanResult = normalizeTripPlan({
  destination: 'Munnar',
  duration: '4 days',
  budget: '₹15,000',
  budgetEstimated: 15000,
  travelStyle: 'Misty hills escape',
  itinerary: [
    {
      day: 1,
      title: 'Kochi to Munnar',
      activities: ['KSRTC bus travel', 'Check in at homestay'],
      transport: 'KSRTC bus',
    },
    {
      day: 2,
      title: 'Tea estates & Mattupetty',
      activities: ['Mattupetty Dam visit', 'Echo point walk'],
      transport: 'Local auto or cab',
    },
    {
      day: 3,
      title: 'Eravikulam & Lakkam falls',
      activities: ['Eravikulam National Park', 'Lakkam waterfalls'],
      transport: 'Cab rental',
    },
  ],
});

test('computePlanDiff detects no changes when plans are identical or oldPlan is null', () => {
  assert.equal(computePlanDiff(null, BASE_PLAN).hasChanges, false);
  assert.equal(computePlanDiff(BASE_PLAN, BASE_PLAN).hasChanges, false);
});

test('normalizeTripPlan retains the collected date window and group size', () => {
  const plan = normalizeTripPlan({
    destination: 'Munnar',
    travelWindow: 'October',
    travelerCount: 2,
    itinerary: [],
  });

  assert.equal(plan.travelWindow, 'October');
  assert.equal(plan.travelerCount, 2);
});

test('normalizeTripPlan does not fabricate a weather forecast when none was supplied', () => {
  assert.equal(normalizeTripPlan({ destination: 'Munnar', region: 'kerala' }).weatherAlert, undefined);
});

test('computePlanDiff identifies only the changed day in a proposal', () => {
  const updated = { ...BASE_PLAN, itinerary: BASE_PLAN.itinerary.map((day) => day.day === 2
    ? { ...day, title: 'Rest afternoon', activities: ['Free time to rest'] } : day) };

  const diff = computePlanDiff(BASE_PLAN, updated);
  assert.equal(diff.hasChanges, true);
  assert.ok(diff.changedDays[2], 'Day 2 should be marked changed');
  assert.equal(diff.changedDays[2].titleChanged, true);
  assert.deepEqual(Object.keys(diff.changedDays), ['2']);
});

test('normalizeTripPlan recalculates stale breakdown after a budget change', () => {
  const updated = normalizeTripPlan({ ...BASE_PLAN, budget: '₹12,000', budgetEstimated: 12000 });
  assert.equal(updated.budget, '₹12,000');
  assert.equal(updated.budgetBreakdown?.totalBudget, 12000);

  const diff = computePlanDiff(BASE_PLAN, updated);
  assert.equal(diff.hasChanges, true);
  assert.ok(diff.budgetDiff, 'Budget diff should be captured');
  assert.equal(diff.budgetDiff?.oldBudget, '₹15,000');
  assert.equal(diff.budgetDiff?.newBudget, '₹12,000');
});
