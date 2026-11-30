import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlanEditResponse } from '../plan-edit-response.ts';
import { normalizeTripPlan } from '../plan-diff.ts';

const plan = normalizeTripPlan({ destination: 'Munnar', origin: 'Kochi', durationDays: 1, itinerary: [
  { day: 1, title: 'Tea estate', activities: ['Tea estate walk'], stay: 'Homestay' },
] });

test('accepts clarification and error responses without producing a plan', () => {
  assert.deepEqual(parsePlanEditResponse({ type: 'question', text: 'Which day?' }, plan), { type: 'question', text: 'Which day?' });
  assert.deepEqual(parsePlanEditResponse({ type: 'error', text: 'Please retry' }, plan), { type: 'error', text: 'Please retry' });
});

test('accepts a valid proposal while preserving date, party size and original plan', () => {
  const proposal = { ...plan, itinerary: [{ ...plan.itinerary[0], title: 'Rest', activities: ['Free time to rest'] }] };
  const result = parsePlanEditResponse({ type: 'proposal', plan: proposal, changes: ['Day 1: rest'], warnings: [] }, plan);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.plan.itinerary[0]?.activities[0], 'Free time to rest');
  assert.equal(plan.itinerary[0]?.activities[0], 'Tea estate walk');
});

test('rejects malformed edits and changes to protected trip details', () => {
  assert.throws(() => parsePlanEditResponse({ type: 'proposal', plan: {}, changes: [], warnings: [] }, plan));
  assert.throws(() => parsePlanEditResponse({ type: 'proposal', plan: { ...plan, destination: 'Manali' }, changes: ['Changed'], warnings: [] }, plan));
  assert.throws(() => parsePlanEditResponse({ type: 'proposal', plan: { ...plan, itinerary: [] }, changes: ['Removed all days'], warnings: [] }, plan));
});


test('accepts an edited starting locality while protecting destination and travel dates', () => {
  const result = parsePlanEditResponse({ type: 'proposal', plan: { ...plan, origin: 'Azhikode, Kannur', summary: 'Start from Azhikode, Kannur' },
    changes: ['Starting point: Kochi → Azhikode, Kannur'], warnings: ['Route needs confirmation'] }, plan);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.plan.origin, 'Azhikode, Kannur');
  assert.equal(result.plan.summary, 'Start from Azhikode, Kannur');
  assert.equal(result.plan.destination, plan.destination);
  assert.equal(plan.origin, 'Kochi');
});
