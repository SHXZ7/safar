import test from 'node:test';
import assert from 'node:assert/strict';
import { REGION_PACKS, getRegionPackById } from '../../constants/region-packs.ts';

test('REGION_PACKS contains expected curated Indian regions', () => {
  assert.equal(REGION_PACKS.length, 4);
  const ids = REGION_PACKS.map(p => p.id);
  assert.deepEqual(ids, ['kerala', 'himachal', 'rajasthan', 'goa']);
});

test('every region pack has valid required properties', () => {
  for (const pack of REGION_PACKS) {
    assert.ok(pack.id.length > 0);
    assert.ok(pack.packTag.includes('PACK'));
    assert.ok(pack.headline.length > 0);
    assert.ok(pack.theme.cardBg.startsWith('#'));
    assert.ok(pack.theme.primaryColor.startsWith('#'));
  }
});

test('getRegionPackById finds pack or returns fallback', () => {
  const kerala = getRegionPackById('kerala');
  assert.equal(kerala.packTag, 'KERALA PACK');

  const fallback = getRegionPackById('unknown');
  assert.equal(fallback.id, 'kerala');
});

