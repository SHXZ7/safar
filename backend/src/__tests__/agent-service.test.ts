import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildServer } from '../server.js';
import { AgentService, buildTravelerProfileInstructions } from '../services/agent-service.js';
import { config } from '../config.js';
import { extractTripIntakeDetails, getNextTripIntakeQuestion } from '../services/trip-intake.js';

const travelerContext = {
  homeCity: 'Kochi',
  defaultBudget: 18000,
  travelPreferences: {
    accommodation: 'hotel' as const,
    transport: 'train' as const,
    activities: ['culture' as const],
    budgetStyle: 'backpacker' as const,
  },
  voiceSettings: { language: 'hi-IN' as const, speakResponses: true },
};

describe('AgentService & Routes', () => {
  test('AgentService.getMockPlan returns Kerala Munnar trip with tools and itinerary', () => {
    const plan = AgentService.getMockPlan('Munnar ka 4 din ka plan bana, under 15k from Kochi in October for 2 people');
    assert.equal(plan.region, 'kerala');
    assert.equal(plan.durationDays, 4);
    assert.ok(plan.destination.includes('Munnar'));
    assert.ok(plan.toolSteps.length >= 3);
    assert.equal(plan.itinerary.length, 4);
  });

  test('AgentService.getMockPlan returns Himachal Manali trip for himachal queries', () => {
    const plan = AgentService.getMockPlan('Plan 4 days in Manali in October for 2 people from Delhi', 'himachal');
    assert.equal(plan.region, 'himachal');
    assert.ok(plan.destination.includes('Manali'));
    assert.equal(plan.itinerary.length, 4);
  });

  test('fallback plans use saved origin, budget, trip style, and voice language', () => {
    const response = AgentService.fallbackConversation(
      [{ role: 'user', content: 'Plan 3 days in Manali in October for 2 people' }],
      travelerContext
    );
    assert.equal(response.type, 'plan');
    if (response.type !== 'plan') return;
    assert.equal(response.plan.origin, 'Kochi');
    assert.equal(response.plan.duration, '3 days');
    assert.equal(response.plan.travelWindow, 'October');
    assert.equal(response.plan.travelerCount, 2);
    assert.equal(response.plan.budget, '₹18,000');
    assert.equal(response.plan.itinerary[0]?.stay, 'Local hotel');
    assert.match(response.plan.summary, /तैयार है/);
  });

  test('fallback asks for travel timing when other key trip details are present', () => {
    const response = AgentService.fallbackConversation(
      [{ role: 'user', content: 'Plan 4 days in Manali from Delhi for 2 people under ₹20,000' }],
      travelerContext
    );

    assert.equal(response.type, 'question');
    if (response.type !== 'question') return;
    assert.match(response.text, /कब|महीना|मौसम/);
  });

  test('fallback combines conversation turns and preserves an unfamiliar destination', () => {
    const response = AgentService.fallbackConversation(
      [
        { role: 'user', content: 'Plan 4 days in Ooty from Chennai under ₹20,000' },
        { role: 'assistant', content: 'When would you like to travel, and how many people?' },
        { role: 'user', content: 'October for 2 people' },
      ],
      travelerContext
    );

    assert.equal(response.type, 'plan');
    if (response.type !== 'plan') return;
    assert.equal(response.plan.destination, 'Ooty');
    assert.equal(response.plan.origin, 'Chennai');
    assert.equal(response.plan.duration, '4 days');
    assert.equal(response.plan.travelWindow, 'October');
    assert.equal(response.plan.travelerCount, 2);
    assert.equal(response.plan.budget, '₹20,000');
    assert.equal(response.plan.region, 'other');
  });

  test('chatOrPlan stops before contacting Groq when intake details are missing', async () => {
    const originalFetch = globalThis.fetch;
    let fetchCalled = false;
    globalThis.fetch = (async () => {
      fetchCalled = true;
      throw new Error('The provider should not be called before intake is complete');
    }) as typeof fetch;

    try {
      const response = await AgentService.chatOrPlan(
        [{ role: 'user', content: 'Plan 4 days in Manali from Delhi for 2 people under ₹20,000' }],
        travelerContext
      );

      assert.equal(response.type, 'question');
      assert.equal(fetchCalled, false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test('formats persisted profile settings as agent instructions', () => {
    const instructions = buildTravelerProfileInstructions(travelerContext);
    assert.match(instructions, /Kochi/);
    assert.match(instructions, /₹18,000/);
    assert.match(instructions, /Hindi/);
  });

  test('server understands short replies to the localized intake questions', () => {
    const messages: { role: 'user' | 'assistant'; content: string }[] = [
      { role: 'user', content: 'Manali 3 days' },
    ];
    const timing = getNextTripIntakeQuestion(messages, travelerContext);
    assert.equal(timing?.field, 'travelWindow');
    messages.push({ role: 'assistant', content: timing!.text }, { role: 'user', content: 'अक्टूबर' });
    const party = getNextTripIntakeQuestion(messages, travelerContext);
    assert.equal(party?.field, 'travelerCount');
    messages.push({ role: 'assistant', content: party!.text }, { role: 'user', content: 'तीन' });
    assert.equal(getNextTripIntakeQuestion(messages, travelerContext), null);
    const details = extractTripIntakeDetails(messages, travelerContext);
    assert.equal(details.travelerCount, 3);
    assert.equal(details.travelWindow, 'October');
  });

  test('valid provider plans retain the collected timing, party size and spoken overrides', async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = config.GROQ_API_KEY;
    config.GROQ_API_KEY = 'test-key';
    globalThis.fetch = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ type: 'plan', plan: {
        destination: 'Manali', origin: 'Kochi', duration: '3 days', durationDays: 3,
        budget: '₹18,000', budgetEstimated: 18000, region: 'himachal',
        travelStyle: 'Mountain break', summary: 'Your three-day mountain trip.', toolSteps: [],
        itinerary: [1, 2, 3].map((day) => ({ day, title: `Day ${day}`, activities: ['Explore local trails'] })),
      } }) } }],
    }), { status: 200 })) as typeof fetch;
    try {
      const response = await AgentService.chatOrPlan([
        { role: 'user', content: 'Manali 3 days in October for 2 people from Delhi under 20k' },
      ], travelerContext);
      assert.equal(response.type, 'plan');
      if (response.type !== 'plan') return;
      assert.equal(response.plan.origin, 'Delhi');
      assert.equal(response.plan.budgetEstimated, 20000);
      assert.equal(response.plan.travelWindow, 'October');
      assert.equal(response.plan.travelerCount, 2);
      assert.equal(response.plan.itinerary.length, 3);
    } finally {
      globalThis.fetch = originalFetch;
      config.GROQ_API_KEY = originalKey;
    }
  });

  test('provider failure returns a retry question instead of a sample itinerary', async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = config.GROQ_API_KEY;
    config.GROQ_API_KEY = 'test-key';
    globalThis.fetch = (async () => new Response('{}', { status: 503 })) as typeof fetch;
    try {
      const response = await AgentService.chatOrPlan([
        { role: 'user', content: 'Manali 4 days in October for 2 people from Delhi under 20k' },
      ], travelerContext);
      assert.equal(response.type, 'question');
    } finally {
      globalThis.fetch = originalFetch;
      config.GROQ_API_KEY = originalKey;
    }
  });

  test('malformed provider JSON is rejected instead of sent to the screen', async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = config.GROQ_API_KEY;
    config.GROQ_API_KEY = 'test-key';
    globalThis.fetch = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ type: 'plan', plan: { destination: 'Manali' } }) } }],
    }), { status: 200 })) as typeof fetch;
    try {
      const response = await AgentService.chatOrPlan([
        { role: 'user', content: 'Manali 4 days in October for 2 people from Delhi under 20k' },
      ], travelerContext);
      assert.equal(response.type, 'question');
    } finally {
      globalThis.fetch = originalFetch;
      config.GROQ_API_KEY = originalKey;
    }
  });

  test('POST /api/agent/plan asks for missing trip details before calling the agent', async () => {
    const app = buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/agent/plan',
      payload: {
        prompt: 'Munnar ka 4 din ka plan bana, under 15k from Kochi',
        region: 'kerala',
        travelerContext,
      },
    });

    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.payload);
    assert.equal(body.success, true);
    assert.equal(body.response.type, 'question');
    assert.match(body.response.text, /कब|महीना|मौसम/);
  });
});



test('the planner is told the catalog names near the destination, and nothing for unlisted regions', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = config.GROQ_API_KEY;
  config.GROQ_API_KEY = 'test-key';
  const prompts: string[] = [];
  globalThis.fetch = (async (_url, init) => {
    prompts.push(JSON.parse(String(init?.body)).messages.filter((m: { role: string }) => m.role === 'system').map((m: { content: string }) => m.content).join('\n'));
    return new Response('{}', { status: 503 });
  }) as typeof fetch;
  try {
    await AgentService.chatOrPlan([{ role: 'user', content: 'Munnar for 3 days in December for 2 people from Kochi under 12000 rupees' }]);
    await AgentService.chatOrPlan([{ role: 'user', content: 'Manali for 3 days in December for 2 people from Delhi under 12000 rupees' }]);
  } finally { globalThis.fetch = originalFetch; config.GROQ_API_KEY = originalKey; }
  assert.match(prompts[0]!, /write its name exactly as listed/);
  assert.match(prompts[0]!, /- Eravikulam National Park \(wildlife/);
  assert.match(prompts[0]!, /- Mattupetty Dam /);
  assert.ok(prompts[0]!.split('\n').filter(line => line.startsWith('- ')).length <= 60);
  assert.doesNotMatch(prompts[1]!, /PLACES IN OUR CATALOG/);
});

test('any Kerala town, village or sight a traveller names becomes the destination', () => {
  const destination = (content: string) => extractTripIntakeDetails([{ role: 'user', content }]).destination;
  assert.equal(destination('I want to go to Aluva for 1 day'), 'Aluva, Kerala');
  assert.equal(destination('Pala, 2 days'), 'Pala, Kerala');
  assert.equal(destination('Kottayam'), 'Kottayam, Kerala');
  assert.equal(destination('I want to explore Kodungallur from Kochi'), 'Kodungallur, Kerala');
  assert.equal(destination('trip to Thrissur district'), 'Thrissur, Kerala');
  assert.equal(destination('Vagamon 2 days'), 'Vagamon, Kerala');
  assert.equal(destination('a trip to Aluva, Kerala'), 'Aluva, Kerala');
  assert.equal(destination('Illickal Kallu trip'), 'Illickal Kallu, Kerala');
  assert.equal(destination('trip to Illikkal Kallu'), 'Illickal Kallu, Kerala');
  assert.equal(destination('I want to travel with my family'), null);
  assert.equal(destination('Kerala for a week'), 'Kerala');
  assert.equal(destination('a budget trip for two people next month'), null);
});

test('one-day requests reject a provider itinerary containing extra days', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = config.GROQ_API_KEY;
  config.GROQ_API_KEY = 'test-key';
  globalThis.fetch = (async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ type: 'plan', plan: {
    destination: 'Munnar', origin: 'Kochi', duration: '3 days', durationDays: 3, budget: '₹800', budgetEstimated: 800,
    region: 'kerala', travelStyle: 'Day trip', summary: 'Trip', toolSteps: [],
    itinerary: [1, 2, 3].map(day => ({ day, title: 'Explore', activities: ['Local walk'] })),
  } }) } }] }))) as typeof fetch;
  try {
    const result = await AgentService.chatOrPlan([{ role: 'user', content: 'Munnar for 1 day in October for 2 people from Kochi under 800 rupees' }]);
    assert.equal(result.type, 'question');
  } finally { globalThis.fetch = originalFetch; config.GROQ_API_KEY = originalKey; }
});
