import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlanStops, isMappedStop, getPlanBudget, filterPlans, openingDay, destinationCentre, stopDirectionsUrl } from '../plan-stops.ts';
import { normalizeTripPlan } from '../plan-diff.ts';

const beach = { id: 'beach', name: 'Samudra Beach', area: 'Kovalam', latitude: 8.39, longitude: 76.97,
  sourceUrl: 'https://www.openstreetmap.org/node/1', visitMinutes: 90, entryCostEstimate: 0 };
const plan = normalizeTripPlan({ destination: 'Kovalam', origin: 'Kochi', budget: '₹5,000', budgetEstimated: 5000,
  itinerary: [{ day: 1, title: 'Coast', activities: ['Visit Samudra Beach', 'Lunch and rest'] }] });

test('resolved stops keep activity order, valid free-entry estimates and honest unresolved activities', () => {
  const result = resolvePlanStops(plan, [beach]);
  assert.equal(result.itinerary[0].stops?.length, 2);
  const [first, second] = result.itinerary[0].stops!;
  assert.ok(isMappedStop(first));
  assert.equal(first.placeId, 'beach');
  assert.equal(first.entryCostEstimate, 0);
  assert.equal(second.locationStatus, 'unavailable');
  assert.equal(second.activityText, 'Lunch and rest');
  assert.equal(second.latitude, undefined);
  assert.deepEqual(result.itinerary[0].activities, plan.itinerary[0].activities);
});

test('matching respects word boundaries and rejects ambiguous or invalid locations', () => {
  const ambiguous = { ...beach, id: 'other', latitude: 9 };
  assert.equal(resolvePlanStops(plan, [beach, ambiguous]).itinerary[0].stops?.filter(isMappedStop).length, 0);
  assert.equal(resolvePlanStops(plan, [{ ...beach, latitude: 91 }]).itinerary[0].stops?.filter(isMappedStop).length, 0);
  const nearName = { ...beach, name: 'Samudra' };
  const modified = { ...plan, itinerary: [{ ...plan.itinerary[0], activities: ['Samudraville walk'] }] };
  assert.equal(resolvePlanStops(modified, [nearName]).itinerary[0].stops?.filter(isMappedStop).length, 0);
});

test('a pin far from the destination, or named like an ordinary word, is never used', () => {
  const place = (id: string, name: string, area: string, latitude: number, longitude: number) => ({ ...beach, id, name, area, latitude, longitude });
  const munnar = [place('park', 'Eravikulam National Park', 'Munnar', 10.19, 77.06), place('dam', 'Mattupetty Dam', 'Munnar', 10.11, 77.12),
    place('tea', 'Tea', 'Munnar', 10.09, 77.08), place('ride', 'Boat Ride', 'Vadakara', 11.56, 75.6),
    place('near', 'St. George Church', 'Munnar', 10.08, 77.06), place('far', 'St. George Church', 'Kannur', 11.9, 75.4)];
  const trip = normalizeTripPlan({ destination: 'Munnar, Kerala', origin: 'Kochi', budget: '₹9,000',
    itinerary: [{ day: 1, title: 'Hills', activities: ['Visit the Tea Museum', 'Mattupetty Dam boat ride', 'See St. George Church'] }] });
  assert.deepEqual(resolvePlanStops(trip, munnar).itinerary[0].stops!.filter(isMappedStop).map(stop => stop.placeId), ['dam', 'near']);
});

test('two pins of one name on the same spot count as one place', () => {
  const twin = { ...beach, id: 'twin', latitude: 8.3902 };
  assert.deepEqual(resolvePlanStops(plan, [beach, twin]).itinerary[0].stops!.filter(isMappedStop).map(stop => stop.placeId), ['beach']);
});

test('an activity that names the town picks between two places of one name', () => {
  const here = { ...beach, id: 'here', name: 'Echo Point', area: 'Mattupetty' };
  const there = { ...beach, id: 'there', name: 'Echo Point', area: 'Rajakkad', latitude: 8.6 };
  const ask = (activity: string) => resolvePlanStops({ ...plan, itinerary: [{ ...plan.itinerary[0]!, activities: [activity] }] }, [here, there])
    .itinerary[0]!.stops!.filter(isMappedStop).map(stop => stop.placeId);
  assert.deepEqual(ask('Sunset at Echo Point (Mattupetty area)'), ['here']);
  assert.deepEqual(ask('Sunset at Echo Point'), []);
});

test('a local destination is placed by town, district, sight name, or the plan’s own places', () => {
  const place = (id: string, name: string, area: string, district: string, latitude: number) => ({ ...beach, id, name, area, district, latitude, longitude: 76.5 });
  const places = [place('a', 'River Ghat Park', 'Aluva', 'Ernakulam', 10.1), place('b', 'Hill Palace Complex', 'Thrippunithura', 'Ernakulam', 9.95),
    place('twin1', 'St. Mary’s Church', 'Vazhakulam', 'Ernakulam', 9.99), place('twin2', 'St. Mary’s Church', 'Mattool', 'Kannur', 11.9)];
  assert.equal(destinationCentre('Aluva, Kerala', places)?.latitude, 10.1);
  assert.equal(destinationCentre('Kannur', places)?.latitude, 11.9);
  assert.equal(destinationCentre('Hill Palace Complex, Kerala', places)?.latitude, 9.95);
  assert.equal(destinationCentre('Kadungalloor', places), null);
  // An unknown village: the one unmistakable place settles where the trip is, so the nearby church is chosen.
  const trip = { ...plan, destination: 'Kadungalloor', itinerary: [{ ...plan.itinerary[0]!, activities: ['River Ghat Park', 'St. Mary’s Church'] }] };
  assert.deepEqual(resolvePlanStops(trip, places).itinerary[0]!.stops!.filter(isMappedStop).map(stop => stop.placeId), ['a', 'twin1']);
});

test('the map opens on all days when the chosen day has nothing to show', () => {
  const two = { ...plan, itinerary: [plan.itinerary[0]!, { ...plan.itinerary[0]!, day: 2, activities: ['Rest'] }] };
  const resolved = resolvePlanStops(two, [beach]);
  assert.equal(openingDay(resolved, 1), 1);
  assert.equal(openingDay(resolved, 2), 0);
  assert.equal(openingDay(resolved, 0), 0);
  // With no pins at all, or before the places have loaded, the chosen day stays.
  assert.equal(openingDay(two, 2), 2);
});

test('persisted stops survive normalization and offline loading but never survive a changed activity', () => {
  const resolved = resolvePlanStops(plan, [beach]);
  const normalized = normalizeTripPlan(resolved);
  assert.equal(normalized.itinerary[0].stops?.[0].placeId, 'beach');
  assert.ok(isMappedStop(resolvePlanStops(normalized, []).itinerary[0].stops![0]));
  const edited = { ...resolved, itinerary: [{ ...resolved.itinerary[0], activities: ['Free time to rest'] }] };
  assert.equal(resolvePlanStops(edited, []).itinerary[0].stops?.filter(isMappedStop).length, 0);
});

test('an allocation copied from the budget limit is not presented as a separate cost estimate', () => {
  assert.deepEqual(getPlanBudget(plan), { limit: 5000, estimate: null });
  assert.equal(getPlanBudget({ ...plan, budgetEstimated: 4200 }).estimate, 4200);
});

test('multiple places in one activity retain their visit order and stable IDs', () => {
  const second = { ...beach, id: 'falls', name: 'Charpa Waterfall' };
  const multi = { ...plan, itinerary: [{ ...plan.itinerary[0], activities: ['Visit Charpa Waterfall before Samudra Beach'] }] };
  const stops = resolvePlanStops(multi, [beach, second]).itinerary[0].stops!;
  assert.deepEqual(stops.map(stop => stop.placeId), ['falls', 'beach']);
  assert.equal(new Set(stops.map(stop => stop.id)).size, 2);
  assert.deepEqual(stops.map(stop => stop.id), resolvePlanStops(multi, [second, beach]).itinerary[0].stops?.map(stop => stop.id));
});

test('external directions use only validated coordinates and unsupported saved metadata stays harmless', () => {
  const stop = resolvePlanStops(plan, [beach]).itinerary[0].stops![0];
  assert.ok(isMappedStop(stop));
  assert.equal(new URL(stopDirectionsUrl(stop)).searchParams.get('destination'), '8.39,76.97');
  const legacy = { ...plan, itinerary: [{ ...plan.itinerary[0], stops: { invalid: true } as never }] };
  assert.doesNotThrow(() => resolvePlanStops(legacy, []));
  assert.equal(isMappedStop({ ...stop, sourceUrl: 'https://example.com' }), false);
});

test('plan search and sorting preserve saved order and tolerate legacy cards without an itinerary', () => {
  const trips = [
    { id: 'a', destination: 'Munnar', duration: '3 days', cost: '₹5,000', status: 'saved' as const },
    { id: 'b', destination: 'Kovalam', duration: '1 day', cost: '₹1,000', status: 'draft' as const, plan },
  ];
  assert.deepEqual(filterPlans(trips, 'kochi', 'all', 'saved'), [trips[1]]);
  assert.deepEqual(filterPlans(trips, '', 'draft', 'saved'), [trips[1]]);
  assert.deepEqual(filterPlans(trips, '', 'all', 'name').map(item => item.id), ['b', 'a']);
  assert.deepEqual(filterPlans(trips, '', 'all', 'saved').map(item => item.id), ['a', 'b']);
});
