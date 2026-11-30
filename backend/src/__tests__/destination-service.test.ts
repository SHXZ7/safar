import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildDestinationCatalog, loadDestinationCatalog } from '../services/destination-service.js';
import { buildServer } from '../server.js';
import { extractTripIntakeDetails } from '../services/trip-intake.js';

const place = { id: 'p1', name: 'Samudra Beach', region: 'kerala', category: 'beach',
  lat: 8.39, lon: 76.97, source_url: 'https://www.openstreetmap.org/node/1',
  area_hint: 'Kovalam', visit_minutes: 90, entry_cost_inr: 0, best_season: ['oct-mar'],
  price_tier: 'budget', tags: ['beach', 'sunset'] };

test('a home destination seed preserves its local area instead of collapsing into the whole region', () => {
  const details = extractTripIntakeDetails([{ role: 'user', content: 'Destination: Kovalam, Kerala.\nI would like to include Samudra Beach.' }]);
  assert.equal(details.destination, 'Kovalam, Kerala');
  assert.equal(details.region, 'kerala');
  assert.equal(details.durationDays, null);
});

test('catalog exposes validated public planning data and counts only usable unique places', () => {
  const catalog = buildDestinationCatalog({ region: 'kerala', places: [place, place,
    { ...place, id: 'p2', source_url: 'https://example.com/place' }, { ...place, id: 'p3', name: ' ' },
    { ...place, id: 'p4', lat: 150 }, { ...place, id: 'p5', region: 'goa' }] });
  assert.equal(catalog.destinations.length, 1);
  assert.deepEqual(catalog.regions, [{ id: 'kerala', name: 'Kerala', placeCount: 1 }]);
  assert.equal(catalog.destinations[0].name, 'Samudra Beach');
  assert.equal(catalog.destinations[0].area, 'Kovalam');
  assert.equal(catalog.destinations[0].entryCostEstimate, 0);
  assert.equal(catalog.destinations[0].sourceUrl, place.source_url);
  assert.equal(catalog.destinations[0].latitude, place.lat);
  assert.equal(catalog.destinations[0].longitude, place.lon);
  assert.equal('userId' in catalog.destinations[0], false);
});

test('catalog fails on an invalid pack and returns an honest empty result for no eligible places', () => {
  assert.throws(() => buildDestinationCatalog({ region: 'kerala', places: 'bad' }));
  assert.deepEqual(buildDestinationCatalog({ region: 'kerala', places: [{ ...place, lat: 150 }] }).regions, []);
});

test('a place with only a name and position is shown, with nothing invented for the rest', () => {
  const bare = { id: 'p6', name: 'Marari Beach', region: 'kerala', category: 'beach', lat: 9.6, lon: 76.3,
    district: 'Alappuzha', source_url: 'https://www.wikidata.org/wiki/Q1', photo: { url: 'http://elsewhere.example/a.jpg' } };
  const [found] = buildDestinationCatalog({ region: 'kerala', places: [bare] }).destinations;
  assert.equal(found.area, 'Alappuzha');
  assert.deepEqual(found.seasons, []);
  assert.equal(found.priceTier, '');
  for (const key of ['entryCostEstimate', 'visitMinutes', 'openingHours', 'description', 'photo']) assert.equal(key in found, false, key);
});

test('public destination endpoint returns the real loaded catalog without account data', async () => {
  const app = buildServer();
  try {
    const catalog = await loadDestinationCatalog();
    const response = await app.inject({ method: 'GET', url: '/api/destinations' });
    assert.equal(response.statusCode, 200);
    const first = response.json().data;
    assert.equal(first.destinations.length, 10);
    assert.equal(first.total, catalog.destinations.length);
    assert.equal(first.totalPages, Math.ceil(catalog.destinations.length / 10));
    assert.ok(response.body.length < 20_000, `one page is ${response.body.length} bytes`);
    assert.equal('towns' in first, false);
    const second = (await app.inject({ method: 'GET', url: '/api/destinations?page=2' })).json().data;
    assert.equal(second.destinations.some((item: { id: string }) => first.destinations.some((other: { id: string }) => other.id === item.id)), false);
    assert.equal((await app.inject({ method: 'GET', url: '/api/destinations?pageSize=5000' })).statusCode, 400);
    const filtered = (await app.inject({ method: 'GET', url: '/api/destinations?category=beach&district=Alappuzha&sort=name' })).json().data;
    assert.ok(filtered.total > 0);
    assert.ok(filtered.destinations.every((item: { category: string; district: string }) => item.category === 'beach' && item.district === 'Alappuzha'));
    const index = (await app.inject({ method: 'GET', url: '/api/destinations/index' })).json().data.places;
    assert.equal(index.length, catalog.destinations.length);
    assert.equal('photo' in index[0] || 'description' in index[0], false);
    assert.ok(catalog.destinations.length > 500, `only ${catalog.destinations.length} places`);
    assert.equal(catalog.regions[0].placeCount, catalog.destinations.length);
    assert.equal(new Set(catalog.destinations.map(item => item.id)).size, catalog.destinations.length);
    const falls = catalog.destinations.find(item => item.id === 'osm_node_2013145760');
    assert.equal(falls?.entryCostEstimate, 50, 'The fee filled in by hand is kept.');
    // A photo address the server does not recognise is dropped silently, so most photos must survive.
    const raw = JSON.parse(await readFile(new URL('../../../data/kerala_places.catalog.json', import.meta.url), 'utf8')) as { places: { photo?: unknown }[] };
    assert.equal(catalog.destinations.filter(item => 'photo' in item).length, raw.places.filter(item => item.photo).length);
    assert.ok(catalog.destinations.every(item => item.region === 'kerala'));
  } finally { await app.close(); }
});
