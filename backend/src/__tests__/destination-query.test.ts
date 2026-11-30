import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDestinationCatalog } from '../services/destination-service.js';
import { catalogFacets, destinationQuerySchema, placeIndex, queryDestinations, townCentre } from '../services/destination-query.js';

const raw = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: id, region: 'kerala', category: 'attraction',
  lat: 10, lon: 76, district: 'Ernakulam', area_hint: 'Aluva', source_url: 'https://www.openstreetmap.org/node/1', ...extra });
const photo = { url: 'https://upload.wikimedia.org/a.jpg', credit: 'A', license: 'CC0', licenseUrl: 'https://creativecommons.org/x', sourceUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg' };
const { destinations: places, towns } = buildDestinationCatalog({ region: 'kerala', towns: [{ name: 'Aluva', lat: 10, lon: 76 }], places: [
  raw('Cherai Beach', { category: 'beach', lat: 10.1, photo, popularity: 900 }),
  raw('Hill Museum', { category: 'museum', lat: 10.05, entry_cost_inr: 40, opening_hours: '09:00-17:00' }),
  raw('Free Garden', { category: 'park', lat: 10.01, entry_cost_inr: 0, popularity: 50 }),
  raw('Far Falls', { category: 'waterfall', lat: 11.5, district: 'Wayanad', area_hint: 'Kalpetta', name_ml: 'വെള്ളച്ചാട്ടം' }),
  raw('Old Temple', { category: 'temple_or_worship', popularity: 5000 }),
] });
const ask = (input: Record<string, string> = {}) => queryDestinations(places, towns, destinationQuerySchema.parse(input));
const names = (input: Record<string, string> = {}) => ask(input).destinations.map(place => place.name);

test('results come one page at a time and a page past the end shows the last one', () => {
  const first = ask({ pageSize: '2', sort: 'name' });
  assert.deepEqual([first.page, first.totalPages, first.total, first.destinations.length], [1, 3, 5, 2]);
  assert.deepEqual(names({ pageSize: '2', page: '3', sort: 'name' }), ['Old Temple']);
  assert.equal(ask({ pageSize: '2', page: '99' }).page, 3);
  assert.deepEqual([ask({ q: 'nothing here' }).totalPages, ask({ q: 'nothing here' }).page], [1, 1]);
  assert.equal(destinationQuerySchema.parse({}).pageSize, 10);
});

test('filters narrow by category, district, theme and what is on record', () => {
  assert.deepEqual(names({ category: 'beach,museum', sort: 'name' }), ['Cherai Beach', 'Hill Museum']);
  assert.deepEqual(names({ district: 'wayanad' }), ['Far Falls']);
  assert.deepEqual(names({ theme: 'culture', sort: 'name' }), ['Hill Museum', 'Old Temple']);
  assert.deepEqual(names({ photo: '1' }), ['Cherai Beach']);
  assert.deepEqual(names({ hours: '1' }), ['Hill Museum']);
  assert.deepEqual(names({ fee: 'free' }), ['Free Garden']);
  assert.deepEqual(names({ fee: 'known', sort: 'name' }), ['Free Garden', 'Hill Museum']);
  assert.deepEqual(names({ theme: 'nature', district: 'Ernakulam', photo: '1' }), ['Cherai Beach']);
  assert.deepEqual(names({ area: 'kalpetta' }), ['Far Falls']);
});

test('search needs every word', () => {
  assert.deepEqual(names({ q: 'beach cherai' }), ['Cherai Beach']);
  assert.deepEqual(names({ q: 'വെള്ളച്ചാട്ടം' }), ['Far Falls']);
  assert.deepEqual(names({ q: 'cherai wayanad' }), []);
});

test('a search for one kind of place of worship does not return the others', () => {
  const worship = (name: string) => raw(name, { category: 'temple_or_worship', tags: ['temple_or_worship'] });
  const sites = buildDestinationCatalog({ region: 'kerala', places: [worship('Sree Krishna Kshethram'), worship('Siva Temple'),
    worship('Santa Cruz Basilica'), worship('Cheraman Juma Masjid'), worship('Paradesi Synagogue'), worship('Odathil Palli')] }).destinations;
  const find = (q: string) => queryDestinations(sites, [], destinationQuerySchema.parse({ q, sort: 'name' })).destinations.map(place => place.name);
  assert.deepEqual(find('temple'), ['Siva Temple', 'Sree Krishna Kshethram']);
  assert.deepEqual(find('church'), ['Santa Cruz Basilica']);
  assert.deepEqual(find('mosque'), ['Cheraman Juma Masjid']);
  assert.deepEqual(find('synagogue'), ['Paradesi Synagogue']);
  assert.equal(find('place of worship').length, 6);
});

test('nearby search measures from a town and an unknown town matches nothing', () => {
  const near = ask({ near: 'aluva', within: '10', sort: 'distance' });
  assert.deepEqual(near.destinations.map(place => place.name), ['Old Temple', 'Free Garden', 'Hill Museum']);
  assert.equal(near.distanceFrom, 'Aluva');
  assert.equal((near.destinations[2] as { distanceKm?: number }).distanceKm, 5.6);
  assert.equal(ask({ near: 'Atlantis' }).unknownTown, true);
  assert.equal(ask({ near: 'Atlantis' }).total, 0);
  assert.equal(ask({ near: 'Atlantis', sort: 'distance', homeCity: 'Aluva' }).distanceFrom, undefined);
  // A district with no town of that name is measured from the middle of its places.
  assert.equal(townCentre('Wayanad', towns, places)?.lat, 11.5);
});

test('sorting by name, readers, distance from home and recommendation', () => {
  assert.equal(names({ sort: 'popular' })[0], 'Old Temple');
  assert.equal(names({ sort: 'distance', homeCity: 'Kalpetta' })[0], 'Far Falls');
  assert.equal(ask({ sort: 'distance' }).distanceFrom, undefined);
  assert.equal(names({ interests: 'nature' })[0], 'Cherai Beach');
  assert.equal(names({ interests: 'culture', homeCity: 'Aluva' })[0], 'Old Temple');
});

test('facets count the whole catalog and the map index stays small', () => {
  const facets = catalogFacets(places);
  assert.equal(facets.categories.beach, 1);
  assert.deepEqual(facets.districts, { Ernakulam: 4, Wayanad: 1 });
  assert.deepEqual([facets.themes.culture, facets.themes.food, facets.withPhoto, facets.withHours, facets.free, facets.withFee], [2, 0, 1, 1, 1, 2]);
  assert.deepEqual(Object.keys(placeIndex(places)[1]!).sort(), ['area', 'district', 'entryCostEstimate', 'id', 'latitude', 'longitude', 'name', 'sourceUrl', 'visitMinutes']);
});

test('invalid filter values are refused', () => {
  for (const wrong of [{ page: '0' }, { pageSize: '51' }, { sort: 'random' }, { fee: 'cheap' }, { within: '0' }, { photo: 'yes' }]) {
    assert.equal(destinationQuerySchema.safeParse(wrong).success, false, JSON.stringify(wrong));
  }
});
