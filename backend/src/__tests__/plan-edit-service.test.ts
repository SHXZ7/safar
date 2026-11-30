import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPlanOperations, editRequestSchema, PlanEditService } from '../services/plan-edit-service.js';
import Fastify from 'fastify';
import { agentRoutes } from '../routes/agent.js';
import { selectEditPlaces } from '../services/edit-place-catalog.js';
import { config } from '../config.js';

const plan = {
  destination: 'Munnar', origin: 'Kochi', duration: '10 days', durationDays: 10,
  travelWindow: 'October', travelerCount: 2, budget: '₹20,000', budgetEstimated: 20000,
  region: 'kerala' as const, travelStyle: 'Nature', toolSteps: [], summary: 'Original trip',
  budgetBreakdown: { stay: 8000, travel: 4000, food: 4000, entry: 1000, totalSpent: 17000, totalBudget: 20000 },
  itinerary: Array.from({ length: 10 }, (_, i) => ({
    day: i + 1, title: `Day ${i + 1}`, activities: ['Morning trek', 'Afternoon tea estate', 'Evening market'],
    stay: 'Original homestay', transport: 'Original bus', subtext: 'Original detail',
  })),
};

test('removes only the specified activity on day ten, preserving the original plan and other days', () => {
  const before = structuredClone(plan);
  const result = applyPlanOperations(plan, [{ kind: 'remove_activity', day: 10, activity: 'Morning trek' }], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.deepEqual(result.plan.itinerary[9]?.activities, ['Afternoon tea estate', 'Evening market']);
  assert.deepEqual(result.plan.itinerary.slice(0, 9), plan.itinerary.slice(0, 9));
  assert.equal(result.plan.origin, plan.origin);
  assert.equal(result.plan.travelWindow, plan.travelWindow);
  assert.deepEqual(plan, before);
});

test('relative budget reduction recalculates the estimate and leaves itinerary intact', () => {
  const result = applyPlanOperations(plan, [{ kind: 'adjust_budget', amount: -2000 }], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.plan.budgetEstimated, 18000);
  assert.equal(result.plan.budgetBreakdown?.totalBudget, 18000);
  assert.notEqual(result.plan.budgetBreakdown?.stay, 8000);
  assert.deepEqual(result.plan.itinerary, plan.itinerary);
  assert.match(result.warnings.join(' '), /estimate|prices/i);
});

test('invalid days and ambiguous activity matches ask a question without partial edits', () => {
  assert.equal(applyPlanOperations(plan, [{ kind: 'remove_activity', day: 11, activity: 'Morning trek' }], []).type, 'question');
  assert.equal(applyPlanOperations(plan, [{ kind: 'remove_activity', day: 2, activity: 'not in this plan' }], []).type, 'question');
  const result = applyPlanOperations(plan, [
    { kind: 'adjust_budget', amount: -2000 },
    { kind: 'remove_activity', day: 20, activity: 'Morning trek' },
  ], []);
  assert.equal(result.type, 'question');
  assert.equal(plan.budgetEstimated, 20000);
});

test('rejects made-up places and supports a scoped rest replacement', () => {
  assert.equal(applyPlanOperations(plan, [{ kind: 'replace_activity', day: 2, activity: 'Morning trek', replacement: { kind: 'place', id: 'invented' } }], []).type, 'question');
  const result = applyPlanOperations(plan, [{ kind: 'replace_activity', day: 2, activity: 'Afternoon tea estate', replacement: { kind: 'rest' } }], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.deepEqual(result.plan.itinerary[1]?.activities, ['Morning trek', 'Free time to rest', 'Evening market']);
});

test('request validation rejects duplicate day numbers and unknown operation-shaped input', () => {
  assert.equal(editRequestSchema.safeParse({ plan: { ...plan, itinerary: [plan.itinerary[0], plan.itinerary[0]] }, messages: [{ role: 'user', content: 'remove trekking' }] }).success, false);
});

test('provider failure preserves the plan and returns an explicit error', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = config.GROQ_API_KEY;
  config.GROQ_API_KEY = 'test-key';
  globalThis.fetch = (async () => new Response('{}', { status: 503 })) as typeof fetch;
  try {
    const result = await PlanEditService.edit(plan, [{ role: 'user', content: 'Remove trekking from day 2' }], 'en-IN', []);
    assert.equal(result.type, 'error');
    assert.equal(plan.itinerary[1]?.activities[0], 'Morning trek');
  } finally {
    globalThis.fetch = originalFetch;
    config.GROQ_API_KEY = originalKey;
  }
});


test('multiple scoped edits preserve all unrelated days and trip details', () => {
  const result = applyPlanOperations(plan, [
    { kind: 'set_stay', day: 2, value: 'hotel' },
    { kind: 'set_transport', day: 2, value: 'cab' },
    { kind: 'replace_activity', day: 2, activity: 'Afternoon tea estate', replacement: { kind: 'rest' } },
  ], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.changes.length, 3);
  assert.equal(result.plan.itinerary[1]?.stay, 'Preferred stay: hotel');
  assert.equal(result.plan.itinerary[1]?.transport, 'Preferred transport: cab');
  assert.deepEqual(result.plan.itinerary[0], plan.itinerary[0]);
  assert.deepEqual(result.plan.itinerary.slice(2), plan.itinerary.slice(2));
  assert.deepEqual(result.plan.itinerary[1]?.activities, ['Morning trek', 'Free time to rest', 'Evening market']);
});

test('catalog screens out distant and malformed records and keeps unknown facts unknown', () => {
  const place = { id: 'local', name: 'Local attraction', lat: 10.09, lon: 77.06,
    category: 'nature', visit_minutes: 60, entry_cost_inr: 20, best_season: 'October', popularity: 5 };
  const bare = { id: 'bare', name: 'Quiet viewpoint', lat: 10.1, lon: 77.07, category: 'viewpoint', popularity: 900 };
  const found = selectEditPlaces([place, { ...place, id: 'distant', lat: 8 }, { ...place, id: 'broken', visit_minutes: 0 }, bare], 'Munnar, Kerala');
  assert.deepEqual(found.map(p => p.id), ['bare', 'local']);
  assert.equal(found[0]?.entry_cost_inr, undefined);
  assert.equal(found[0]?.visit_minutes, undefined);
});

test('a destination is found by town centre or by district', () => {
  const near = { id: 'near', name: 'Near the town', lat: 10.01, lon: 76.31, category: 'park', district: 'Ernakulam' };
  const far = { ...near, id: 'far', name: 'Far in the district', lat: 10.2, lon: 76.9 };
  const towns = [{ name: 'Aluva', lat: 10.1, lon: 76.35 }, { name: 'Ernakulam', lat: 9.98, lon: 76.28 }];
  assert.deepEqual(selectEditPlaces([near, far], 'Aluva, Kerala', towns).map(p => p.id), ['near']);
  assert.deepEqual(selectEditPlaces([near, far], 'Ernakulam, Kerala', towns).map(p => p.id), ['near', 'far']);
});

test('model responses use operations, retain clarification context and reject malformed output', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = config.GROQ_API_KEY;
  config.GROQ_API_KEY = 'test-key';
  let modelOutput: unknown = { type: 'question', text: 'Which day?' };
  globalThis.fetch = (async (_url, init) => {
    const request = JSON.parse(String(init?.body));
    assert.equal(request.temperature, 0);
    assert.equal(request.messages.at(-1).content, 'Day ten');
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(modelOutput) } }] }));
  }) as typeof fetch;
  const messages = [{ role: 'user' as const, content: 'Remove trekking' },
    { role: 'assistant' as const, content: 'Which day?' }, { role: 'user' as const, content: 'Day ten' }];
  try {
    assert.equal((await PlanEditService.edit(plan, messages, 'en-IN', [])).type, 'question');
    modelOutput = { type: 'operations', operations: [{ kind: 'remove_activity', day: 10, activity: 'Morning trek' }] };
    const proposal = await PlanEditService.edit(plan, messages, 'en-IN', []);
    assert.equal(proposal.type, 'proposal');
    if (proposal.type === 'proposal') assert.equal(proposal.plan.itinerary[9]?.activities.includes('Morning trek'), false);
    modelOutput = { type: 'plan', itinerary: [] };
    assert.equal((await PlanEditService.edit(plan, messages, 'en-IN', [])).type, 'error');
  } finally { globalThis.fetch = originalFetch; config.GROQ_API_KEY = originalKey; }
});

test('edit endpoint validates requests and returns proposal, clarification and service failure contracts', async () => {
  const app = Fastify();
  await app.register(agentRoutes);
  const originalEdit = PlanEditService.edit;
  const payload = { plan, messages: [{ role: 'user', content: 'Remove trekking from day 2' }] };
  try {
    assert.equal((await app.inject({ method: 'POST', url: '/api/agent/plan/edit', payload: {} })).statusCode, 400);
    for (const type of ['proposal', 'question', 'error'] as const) {
      PlanEditService.edit = async () => type === 'proposal'
        ? { type, plan, changes: ['Changed'], warnings: [] } : { type, text: 'Please try again' };
      const response = await app.inject({ method: 'POST', url: '/api/agent/plan/edit', payload });
      assert.equal(response.statusCode, type === 'error' ? 503 : 200);
      assert.equal(response.json().response.type, type);
      assert.equal(response.json().success, type !== 'error');
    }
  } finally { PlanEditService.edit = originalEdit; await app.close(); }
});


test('changes the trip starting locality without requiring a catalog place ID', () => {
  const original = { ...plan, origin: 'Bengaluru', summary: 'Travel from Bengaluru to Munnar',
    itinerary: [{ ...plan.itinerary[0]!, title: 'Arrival', activities: ['Travel from Bangalore to Munnar', 'Evening market'], transport: 'Bus from Bengaluru to Munnar' }] };
  const before = structuredClone(original);
  const result = applyPlanOperations(original, [{ kind: 'set_origin', value: 'Azhikode, Kannur' }], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.plan.origin, 'Azhikode, Kannur');
  assert.equal(result.plan.destination, original.destination);
  assert.equal(result.plan.itinerary[0]?.activities[1], 'Evening market');
  assert.match(result.plan.itinerary[0]!.activities[0]!, /Azhikode, Kannur/);
  assert.doesNotMatch(result.plan.summary, /Bengaluru/);
  assert.match(result.plan.itinerary[0]!.transport!, /Azhikode, Kannur/);
  assert.match(result.warnings.join(' '), /route|travel/i);
  assert.deepEqual(original, before);
});

test('clarifications never ask the traveler for internal place IDs', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = config.GROQ_API_KEY;
  config.GROQ_API_KEY = 'test-key';
  globalThis.fetch = (async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ type: 'question', text: 'Please provide the place ID for Kannur.' }) } }] }))) as typeof fetch;
  try {
    const response = await PlanEditService.edit(plan, [{ role: 'user', content: 'Change where the trip starts to Azhikode in Kannur' }], 'en-IN', []);
    assert.equal(response.type, 'question');
    if (response.type === 'question') assert.doesNotMatch(response.text, /place.?id|identifier/i);
  } finally { globalThis.fetch = originalFetch; config.GROQ_API_KEY = originalKey; }
});


test('one-day budget edits do not allocate hotel nights or expand the itinerary', () => {
  const dayTrip = { ...plan, duration: '1 day', durationDays: 1, itinerary: [plan.itinerary[0]!] };
  const result = applyPlanOperations(dayTrip, [{ kind: 'set_budget', amount: 800 }], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.plan.budgetBreakdown?.stay, 0);
  assert.equal(result.plan.budgetBreakdown?.totalBudget, 800);
  assert.equal(result.plan.itinerary.length, 1);
});


test('origin changes preserve sightseeing names and remove stale travel quotes', () => {
  const original = { ...plan, origin: 'Bengaluru', itinerary: [{ ...plan.itinerary[0]!,
    activities: ['Travel from Bengaluru to Munnar for ₹2000 in 8 hours', 'Bengaluru Palace'], transport: 'Bus from Bengaluru to Munnar: ₹2000, 8 hours' }] };
  const result = applyPlanOperations(original, [{ kind: 'set_origin', value: 'Jaipur' }], []);
  assert.equal(result.type, 'proposal');
  if (result.type !== 'proposal') return;
  assert.equal(result.plan.itinerary[0]?.activities[1], 'Bengaluru Palace');
  assert.doesNotMatch(result.plan.itinerary[0]!.transport!, /2000|8 hours/);
  assert.doesNotMatch(result.plan.itinerary[0]!.activities[0]!, /2000|8 hours/);
  assert.match(result.plan.itinerary[0]!.activities[0]!, /Jaipur/);
});
