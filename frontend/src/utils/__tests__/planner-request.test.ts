import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestPlannerResponse } from '../planner-request.ts';

test('planner uses the backend exclusively and propagates an unavailable backend without provider fallback', async () => {
  const urls: string[] = [];
  await assert.rejects(requestPlannerResponse('http://backend', [{ role: 'user', content: 'Plan a trip' }], undefined, async input => {
    urls.push(String(input));
    return Response.json({ success: false }, { status: 503 });
  }), /unavailable/i);
  assert.deepEqual(urls, ['http://backend/api/agent/plan']);
});

test('planner preserves real follow-up questions and rejects malformed successful responses', async () => {
  const response = await requestPlannerResponse('http://backend', [], undefined, async () => Response.json({ success: true, response: { type: 'question', text: 'When would you like to go?' } }));
  assert.deepEqual(response, { type: 'question', text: 'When would you like to go?' });
  await assert.rejects(requestPlannerResponse('http://backend', [], undefined, async () => Response.json({ success: true, response: { type: 'plan', plan: {} } })), /invalid/i);
});
