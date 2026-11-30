import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeText } from '../home-copy.ts';
import { buildHomeIdentity, explainPlaces, buildSavedTripBudget } from '../home-data.ts';

test('home copy follows English, Hindi and Hinglish settings while preserving account values', () => {
  assert.equal(homeText('en-IN', 'Where to next?'), 'Where to next?');
  assert.equal(homeText('hi-IN', 'Where to next?'), 'अब कहाँ चलें?');
  assert.equal(homeText('en-hi', 'Where to next?'), 'Ab kahan chalein?');
  assert.equal(homeText('hi-IN', 'Starting from {city}', { city: 'Kannur' }), 'शुरुआत Kannur से');
  assert.equal(homeText('hi-IN', 'Safar'), 'Safar');
});

test('greetings and budget summaries follow the saved language without translating names', () => {
  assert.equal(buildHomeIdentity('Anita Nair', 9, 'hi-IN').greeting, 'सुप्रभात, Anita');
  assert.equal(buildHomeIdentity('Traveler', 19, 'en-hi').greeting, 'Shubh sandhya');
  assert.equal(buildSavedTripBudget({ cost: '₹5,000', plan: { budgetEstimated: 3200 } }, 'hi-IN'), 'अनुमान ₹3,200 · सीमा ₹5,000');
});

test('personalized recommendation reasons follow the selected language', () => {
  const ranked = explainPlaces([{ id: 'p1', name: 'Beach', area: 'Kovalam', region: 'kerala', category: 'beach', tags: [],
    visitMinutes: 60, entryCostEstimate: 0, seasons: [], sourceUrl: 'https://www.openstreetmap.org/node/1', priceTier: 'budget' }],
  ['nature'], { language: 'hi-IN' });
  assert.equal(ranked[0]!.reason, 'प्रकृति में आपकी रुचि से मेल खाता है');
});
