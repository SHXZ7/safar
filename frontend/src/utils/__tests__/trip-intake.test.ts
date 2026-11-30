import { test } from 'node:test';
import assert from 'node:assert/strict';

import { applyTripIntakeToPlan, extractTripIntakeDetails, getNextTripIntakeQuestion } from '../trip-intake.ts';
import { normalizeTripPlan } from '../plan-diff.ts';

const profile = {
  homeCity: 'Bengaluru',
  defaultBudget: 15000,
  language: 'en-IN' as const,
};

test('asks for destination before any other trip detail', () => {
  const question = getNextTripIntakeQuestion([], profile);

  assert.equal(question?.field, 'destination');
  assert.match(question?.text || '', /where/i);
});

test('asks only for missing travel timing and party size, in order', () => {
  const initialMessages = [{ role: 'user' as const, content: 'Munnar for 4 days' }];
  const timingQuestion = getNextTripIntakeQuestion(initialMessages, profile);

  assert.equal(timingQuestion?.field, 'travelWindow');

  const afterTiming = [
    ...initialMessages,
    { role: 'assistant' as const, content: timingQuestion?.text || '' },
    { role: 'user' as const, content: 'October' },
  ];
  assert.equal(getNextTripIntakeQuestion(afterTiming, profile)?.field, 'travelerCount');

  const complete = [
    ...afterTiming,
    { role: 'assistant' as const, content: 'How many people are traveling?' },
    { role: 'user' as const, content: 'Two people' },
  ];
  assert.equal(getNextTripIntakeQuestion(complete, profile), null);
});

test('uses explicit origin and budget when profile defaults are unavailable', () => {
  const noDefaults = { homeCity: '', defaultBudget: 0, language: 'en-IN' as const };
  const messages = [
    {
      role: 'user' as const,
      content: 'Munnar 4 days in May for 2 people from Kochi, budget ₹20,000',
    },
  ];

  assert.equal(getNextTripIntakeQuestion(messages, noDefaults), null);
});

test('asks localized questions using the saved response language', () => {
  const question = getNextTripIntakeQuestion([], {
    ...profile,
    language: 'hi-IN',
  });

  assert.equal(question?.field, 'destination');
  assert.match(question?.text || '', /कहाँ/);
});

test('recognizes Hindi travel months as an answer to the travel-window question', () => {
  const details = extractTripIntakeDetails(
    [{ role: 'user', content: 'Munnar 5 दिन अक्टूबर में' }],
    { homeCity: 'Kochi', defaultBudget: 15000 }
  );

  assert.equal(details.travelWindow, 'October');
  assert.equal(
    getNextTripIntakeQuestion(
      [{ role: 'user', content: 'Munnar 5 दिन अक्टूबर में for 2 people' }],
      profile
    ),
    null
  );
});

test('accepts short answers in context without repeating questions', () => {
  const messages = [
    { role: 'assistant' as const, content: 'Where would you like to go? A city or region is fine.' },
    { role: 'user' as const, content: 'Ooty' },
    { role: 'assistant' as const, content: 'Which city will you be leaving from?' },
    { role: 'user' as const, content: 'Chennai' },
    { role: 'assistant' as const, content: 'How many days should I plan for?' },
    { role: 'user' as const, content: 'three' },
    { role: 'assistant' as const, content: 'When are you hoping to travel? A month or season is enough; say “flexible” if you are unsure.' },
    { role: 'user' as const, content: 'flexible' },
    { role: 'assistant' as const, content: 'How many people are travelling? You can say “solo” if it is just you.' },
    { role: 'user' as const, content: 'two' },
    { role: 'assistant' as const, content: 'What total budget should I plan around?' },
    { role: 'user' as const, content: '20000' },
  ];
  const context = { ...profile, homeCity: '', defaultBudget: 0 };
  assert.equal(getNextTripIntakeQuestion(messages, context), null);
  assert.deepEqual(extractTripIntakeDetails(messages, context), {
    destination: 'Ooty', origin: 'Chennai', durationDays: 3,
    travelWindow: 'Flexible dates', travelerCount: 2, budget: 20000,
  });
});

test('uses the latest correction and does not mistake the origin for the destination', () => {
  const details = extractTripIntakeDetails([
    { role: 'user', content: 'Manali from Kochi for 4 days in May for 2 people under 15k' },
    { role: 'user', content: 'Actually make it Munnar for 5 days in October for 3 people under 20k' },
  ], profile);
  assert.equal(details.destination, 'Munnar');
  assert.equal(details.origin, 'Kochi');
  assert.equal(details.durationDays, 5);
  assert.equal(details.travelWindow, 'October');
  assert.equal(details.travelerCount, 3);
  assert.equal(details.budget, 20000);
});

test('carries collected trip details into the returned plan', () => {
  const plan = applyTripIntakeToPlan(normalizeTripPlan({ destination: 'Ooty' }), {
    destination: 'Ooty', origin: 'Chennai', durationDays: 5,
    travelWindow: 'October', travelerCount: 3, budget: 25000,
  });
  assert.equal(plan.destination, 'Ooty');
  assert.equal(plan.origin, 'Chennai');
  assert.equal(plan.duration, '5 days');
  assert.equal(plan.travelWindow, 'October');
  assert.equal(plan.travelerCount, 3);
  assert.equal(plan.budget, '₹25,000');
  assert.equal(plan.budgetEstimated, 25000);
});
