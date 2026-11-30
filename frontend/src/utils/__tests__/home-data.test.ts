import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHomeIdentity, explainPlaces, buildDestinationPrompt, selectSavedTrip } from '../home-data.ts';
import { extractTripIntakeDetails } from '../trip-intake.ts';

const places = [
  { id: 'beach', name: 'Samudra Beach', area: 'Kovalam', region: 'kerala', category: 'beach', tags: ['sunset'], visitMinutes: 90, entryCostEstimate: 0, seasons: ['oct-mar'], sourceUrl: 'https://www.openstreetmap.org/node/1', priceTier: 'budget' },
  { id: 'falls', name: 'Athirappilly Falls', area: 'Athirappilly', region: 'kerala', category: 'waterfall', tags: ['forest'], visitMinutes: 60, entryCostEstimate: 50, seasons: ['sep-jan'], sourceUrl: 'https://www.openstreetmap.org/node/2', priceTier: 'budget' },
];

test('home identity uses real name initials and neutral copy for an incomplete account', () => {
  assert.deepEqual(buildHomeIdentity('Anita Nair', 9), { name: 'Anita', initials: 'AN', greeting: 'Good morning, Anita' });
  assert.deepEqual(buildHomeIdentity('Traveler', 19), { name: '', initials: 'S', greeting: 'Good evening' });
  assert.equal(buildHomeIdentity('   ', 14).greeting, 'Good afternoon');
});

test('suggestions explain saved preference matches without invented distances', () => {
  assert.equal(explainPlaces(places, ['nature'])[0]!.reason, 'Matches your nature preference');
  assert.equal(explainPlaces(places, ['food'])[0]!.reason, 'From the Kerala planning catalog');
});

test('place selection carries a readable destination and area into planning without inventing dates or costs', () => {
  const prompt = buildDestinationPrompt(places[1]);
  assert.match(prompt, /Athirappilly Falls/);
  assert.match(prompt, /Athirappilly/);
  assert.equal(/₹|\bday\b|osm_|place id/i.test(prompt), false);
  assert.equal(extractTripIntakeDetails([{ role: 'user', content: prompt }], { homeCity: '', defaultBudget: 0 }).destination, 'Athirappilly, Kerala');
});

test('continue planning selects only a saved itinerary belonging to the supplied profile data', () => {
  assert.equal(selectSavedTrip([]), null);
  const old = { id: 'old', destination: 'Old record', duration: '3 days', cost: 'draft', status: 'saved' as const };
  const valid = { ...old, id: 'real', plan: { destination: 'Kovalam', itinerary: [{ day: 1 }] } };
  assert.equal(selectSavedTrip([old, valid])?.id, 'real');
  assert.equal(selectSavedTrip([old]), null);
});

test('reasons use the exact catalog locality and budget tier', () => {
  const [home] = explainPlaces([places[0]!], [], { homeCity: '  Kovalam ', budgetStyle: 'backpacker' });
  assert.match(home!.reason, /Kovalam/);
  assert.match(home!.reason, /budget/i);
  assert.doesNotMatch(explainPlaces([places[0]!], [], { homeCity: 'Kova' })[0]!.reason, /starting city/);
  assert.ok(explainPlaces(places, [], { homeCity: 'Delhi', budgetStyle: 'premium' }).every(item => !/near|distance|hours|km/i.test(item.reason)));
});

test('selected suggestion context reaches a destination prompt without guessing travel dates', async () => {
  const { buildPlanningPrompt } = await import('../home-data.ts');
  const prompt = buildPlanningPrompt(buildDestinationPrompt(places[0]), 'day-trip');
  assert.match(prompt, /Samudra Beach/);
  assert.match(prompt, /1 day/);
  assert.equal(extractTripIntakeDetails([{ role: 'user', content: prompt }], { homeCity: '', defaultBudget: 0 }).durationDays, 1);
  assert.match(buildPlanningPrompt('A quiet break', 'nature'), /nature/i);
  assert.equal(buildPlanningPrompt('  My own idea  ', 'all'), 'My own idea');
});

test('saved trip budget summary distinguishes an actual estimate from the budget limit', async () => {
  const { buildSavedTripBudget } = await import('../home-data.ts');
  assert.equal(buildSavedTripBudget({ cost: '₹5,000', plan: { budgetEstimated: 3200 } }), 'Estimated ₹3,200 · Limit ₹5,000');
  assert.equal(buildSavedTripBudget({ cost: '₹5,000' }), 'Budget limit ₹5,000');
  assert.equal(buildSavedTripBudget({ cost: '₹5,000', plan: { budgetEstimated: NaN } }), 'Budget limit ₹5,000');
});

test('activity chips do not invent a destination or override an explicitly typed duration', async () => {
  const { buildPlanningPrompt } = await import('../home-data.ts');
  const context = { homeCity: '', defaultBudget: 0 };
  for (const filter of ['nature', 'beach', 'culture', 'food', 'day-trip'] as const) {
    const details = extractTripIntakeDetails([{ role: 'user', content: buildPlanningPrompt('', filter) }], context);
    assert.equal(details.destination, null, `${filter} still needs a destination`);
  }
  const explicit = buildPlanningPrompt('Munnar for four days', 'day-trip');
  assert.equal(extractTripIntakeDetails([{ role: 'user', content: explicit }], context).durationDays, 4);
  assert.doesNotMatch(explicit, /1 day/);
});

test('a typed idea that names a place is sent as written, whatever category is picked', async () => {
  const { buildTypedPrompt } = await import('../home-data.ts');
  for (const idea of ['2 days in Munnar from Kochi in December for 2 people, budget 12000 rupees', 'Wayanad weekend', 'I want to go to Aluva']) {
    for (const filter of ['all', 'nature', 'beach', 'culture', 'food', 'day-trip'] as const) {
      assert.equal(buildTypedPrompt(`  ${idea} `, filter), idea, `${filter}: ${idea}`);
    }
  }
  assert.match(buildTypedPrompt('A quiet break', 'beach'), /^A quiet break\n.*beaches/);
  assert.match(buildTypedPrompt('Something relaxing from Kochi', 'day-trip'), /1 day/);
});
