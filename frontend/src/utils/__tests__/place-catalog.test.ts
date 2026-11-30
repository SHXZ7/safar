import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainPlaces, loadPlaceIndex, loadPlacePage, type HomeDestination } from '../home-data.ts';
import { categoryName } from '../home-cards.ts';
import { activeFilters, countFilters, NO_FILTERS, placePageUrl } from '../place-query.ts';

const bare: HomeDestination = { id: 'a', name: 'Marari Beach', area: 'Mararikulam', district: 'Alappuzha', region: 'kerala',
  category: 'beach', tags: ['beach'], seasons: [], priceTier: '', sourceUrl: 'https://www.wikidata.org/wiki/Q1' };
const photo = { url: 'https://upload.wikimedia.org/a.jpg', credit: 'A', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg' };
const answer = (data: unknown) => async () => Response.json({ success: true, data });
const pageOf = (destination: unknown) => ({ destinations: [destination], regions: [], facets: {}, page: 1, pageSize: 10, total: 1, totalPages: 1, unknownTown: false });
const load = (destination: unknown) => loadPlacePage('/api/destinations', answer(pageOf(destination)));

test('a place with no recorded fee, visit time or season is accepted as it is', async () => {
  const [place] = (await load(bare)).destinations;
  assert.equal(place?.entryCostEstimate, undefined);
  assert.equal(place?.visitMinutes, undefined);
});

test('wrong values and pictures from elsewhere are still refused', async () => {
  for (const wrong of [{ visitMinutes: 0 }, { entryCostEstimate: -1 }, { entryCostEstimate: null },
    { sourceUrl: 'https://example.com/a' }, { photo: { ...photo, url: 'https://example.com/a.jpg' } }]) {
    await assert.rejects(load({ ...bare, ...wrong }), /Invalid destination data/, JSON.stringify(wrong));
  }
  await load({ ...bare, photo });
  await load({ ...bare, photo: { ...photo, url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a.jpg/960px-a.jpg' } });
});

test('an answer without page numbers, or a failed one, is not shown as a page', async () => {
  await assert.rejects(loadPlacePage('/x', answer({ destinations: [], regions: [] })), /Could not load/);
  await assert.rejects(loadPlacePage('/x', answer({ ...pageOf(bare), totalPages: 0 })), /Could not load/);
  await assert.rejects(loadPlacePage('/x', async () => Response.json({ success: false }, { status: 503 })), /Could not load/);
});

test('the map index keeps names and positions', async () => {
  const entry = { id: 'a', name: 'Marari Beach', area: 'Mararikulam', sourceUrl: 'https://www.openstreetmap.org/node/1', latitude: 9.6, longitude: 76.3 };
  assert.deepEqual(await loadPlaceIndex('/x', answer({ places: [entry] })), [entry]);
  await assert.rejects(loadPlaceIndex('/x', answer({ places: [{ id: 'a' }] })), /Invalid destination data/);
});

test('reasons are added without reordering the page, and the starting city also matches its district', () => {
  const explained = explainPlaces([{ ...bare, id: 'x', category: 'museum', district: 'Wayanad' }, bare], ['nature'], { homeCity: 'alappuzha' });
  assert.deepEqual(explained.map(place => place.id), ['x', 'a']);
  assert.match(explained[1]!.reason, /nature.*starting city/);
});

test('a page address carries only the choices that differ from the plain list', () => {
  assert.equal(placePageUrl('http://api', {}), 'http://api/api/destinations?page=1&pageSize=10');
  assert.equal(placePageUrl('', { theme: 'day-trip', filters: NO_FILTERS, query: '  ' }), '/api/destinations?page=1&pageSize=10');
  const url = placePageUrl('', { page: 3, theme: 'nature', query: ' tea hills ', interests: ['trek', 'culture'], homeCity: 'Kochi', budgetStyle: 'premium',
    filters: { categories: ['waterfall', 'beach'], districts: ['Idukki'], photo: true, hours: true, fee: 'free', near: ' Munnar ', within: 50, sort: 'distance' } });
  assert.deepEqual(Object.fromEntries(new URL(url, 'http://x').searchParams), { page: '3', pageSize: '10', q: 'tea hills', theme: 'nature',
    category: 'beach,waterfall', district: 'Idukki', photo: '1', hours: '1', fee: 'free', near: 'Munnar', within: '50', sort: 'distance',
    interests: 'culture,trek', homeCity: 'Kochi', budgetStyle: 'premium' });
  // The same choices made in another order ask for the same page.
  assert.equal(placePageUrl('', { filters: { ...NO_FILTERS, categories: ['beach', 'lake'] } }), placePageUrl('', { filters: { ...NO_FILTERS, categories: ['lake', 'beach'] } }));
});

test('each filter in force can be counted and removed on its own', () => {
  const filters = { ...NO_FILTERS, categories: ['beach', 'lake'], districts: ['Kollam'], photo: true, near: 'Varkala', sort: 'name' as const };
  assert.equal(countFilters(filters), 6);
  assert.equal(countFilters(NO_FILTERS), 0);
  const active = activeFilters(filters, categoryName);
  assert.deepEqual(active.map(item => item.id), ['category:beach', 'category:lake', 'district:Kollam', 'near', 'photo', 'sort']);
  assert.deepEqual(active[0]!.without.categories, ['lake']);
  assert.equal(countFilters(active[3]!.without), 5);
  assert.equal(activeFilters({ ...NO_FILTERS, near: 'fort kochi' }, categoryName)[0]!.values!.town, 'Fort Kochi');
});

test('categories read as words', () => {
  assert.equal(categoryName('temple_or_worship'), 'Place of worship');
  assert.equal(categoryName('waterfall'), 'Waterfall');
});
