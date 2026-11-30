import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchSavedTrips } from '../place-search.ts';

test('saved plans are found by destination and only listed for a search', () => {
  const trips = [{ id: '1', destination: 'Kovalam' }, { id: '2', destination: 'Munnar' }];
  assert.deepEqual(searchSavedTrips('', trips), []);
  assert.deepEqual(searchSavedTrips('mun', trips).map(trip => trip.id), ['2']);
});
