import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFavourites, toggleFavourite } from '../favourites.ts';

test('saved places survive a round trip and ignore damaged storage', () => {
  assert.deepEqual(parseFavourites('["a","b"]'), ['a', 'b']);
  assert.deepEqual(parseFavourites(null), []);
  assert.deepEqual(parseFavourites(''), []);
  assert.deepEqual(parseFavourites('not json'), []);
  assert.deepEqual(parseFavourites('{"a":1}'), []);
  assert.deepEqual(parseFavourites('["a",2,"",null,"a"]'), ['a']);
});

test('the heart adds a place once and removes it on the second press', () => {
  assert.deepEqual(toggleFavourite([], 'a'), ['a']);
  assert.deepEqual(toggleFavourite(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleFavourite(['a', 'b'], 'a'), ['b']);
});
