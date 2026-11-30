import { describe, expect, it } from 'vitest';
// @ts-expect-error The builder is plain JavaScript so that it runs with nothing installed.
import { insideOutline, isJunkName, isUnreliable, shorten, osmCategory, priceFromTags, samePlace, wikidataCategory } from '../build_catalog.mjs';

describe('catalog builder', () => {
  it('drops names that say what a thing is rather than which place it is', () => {
    for (const name of ['Attraction', 'View Point', 'Photo point', 'Waterfall', 'Mercy junction', 'Public Works Department Guest House', 'Rakthasakshi mandapam', '12', 'Guppy Shop', 'CK Aquarium Store', 'House Boats', 'Munnar Stay Place', "mina's house", 'Silent Valley National Park ESZ (Proposed)', 'M G Road', 'Tea', 'Top', 'Boat Ride', 'entance', 'field']) {
      expect(isJunkName(name), name).toBe(true);
    }
    for (const name of ['Athirappilly Falls', 'Lakkidi Viewpoint', 'Fort Immanuel', 'Marari Beach', 'Kerala Museum', 'Edakkal Caves', 'Punalur Suspension Bridge', "St. Mary's Church", 'Hill Palace Complex']) {
      expect(isJunkName(name), name).toBe(false);
    }
  });

  it('leaves out a bulk upload of unchecked entries and pet shops marked as aquariums', () => {
    expect(isUnreliable({ source: 'TravancoreTraits', tourism: 'attraction' })).toBe(true);
    expect(isUnreliable({ tourism: 'aquarium', name: 'Fine Aquarium' })).toBe(true);
    expect(isUnreliable({ tourism: 'aquarium', wikidata: 'Q1' })).toBe(false);
    expect(isUnreliable({ tourism: 'attraction', source: 'survey' })).toBe(false);
  });

  it('sorts map tags and Wikidata kinds into the app categories', () => {
    expect(osmCategory({ natural: 'beach' })).toBe('beach');
    expect(osmCategory({ amenity: 'place_of_worship', historic: 'monument' })).toBe('temple_or_worship');
    expect(osmCategory({ boundary: 'protected_area' })).toBe('wildlife');
    expect(osmCategory({ historic: 'fort' })).toBe('heritage');
    expect(wikidataCategory(['Hindu temple'])).toBe('temple_or_worship');
    expect(wikidataCategory(['waterfall'])).toBe('waterfall');
    expect(wikidataCategory(['village'])).toBe(null);
  });

  it('shortens a long description at the end of a word', () => {
    expect(shorten('A short note.', 40)).toBe('A short note.');
    expect(shorten('The temple stands atop the Sabarimala hill', 38)).toBe('The temple stands atop the…');
    expect(shorten('word '.repeat(200)).length).toBeLessThanOrEqual(320);
  });

  it('takes a price only when the map states one', () => {
    expect(priceFromTags({ fee: 'yes', charge: 'INR 40' })).toBe(40);
    expect(priceFromTags({ charge: '₹ 25 per adult' })).toBe(25);
    expect(priceFromTags({ fee: 'no' })).toBe(0);
    expect(priceFromTags({ fee: 'yes' })).toBeUndefined();
    expect(priceFromTags({})).toBeUndefined();
    expect(priceFromTags({ charge: '5 USD' })).toBeUndefined();
  });

  it('merges two records of one place but not two places that share a word', () => {
    const falls = { name: 'Athirappilly Falls', category: 'waterfall', lat: 10.2850, lon: 76.5698 };
    expect(samePlace(falls, { ...falls, name: 'Athirappalli Waterfalls', lat: 10.2852 })).toBe(true);
    expect(samePlace({ ...falls, wikidata: 'Q1' }, { ...falls, name: 'Another name', lat: 11, wikidata: 'Q1' })).toBe(true);
    expect(samePlace(falls, { ...falls, lat: 10.4 })).toBe(false);
    expect(samePlace(falls, { ...falls, name: 'Charpa Falls', lat: 10.2853 })).toBe(false);
    expect(samePlace(falls, { ...falls, name: 'Athirappalli Waterfalls', category: 'park' })).toBe(false);
    // Large sites are pinned far apart; two churches of one name in different villages are two churches.
    const park = { name: 'Eravikulam National Park', category: 'wildlife', lat: 10.2, lon: 77.05 };
    expect(samePlace(park, { ...park, lat: 10.3 })).toBe(true);
    expect(samePlace(park, { ...park, category: 'attraction', lat: 10.3 })).toBe(true);
    const palace = { name: 'Mattancherry Dutch Palace Complex', category: 'heritage', lat: 9.95844, lon: 76.25898 };
    expect(samePlace(palace, { name: 'Mattancherry Dutch Palace', category: 'museum', lat: 9.95834, lon: 76.2594 })).toBe(true);
    expect(samePlace({ ...falls, name: 'Adyanpara Waterfalls' }, { ...falls, name: 'Adyanpara Falls', category: 'attraction', lat: 10.29 })).toBe(true);
    const church = { name: 'St. George Church', category: 'temple_or_worship', lat: 10.2, lon: 77.05 };
    expect(samePlace(church, { ...church, lat: 10.3 })).toBe(false);
  });

  it('tells whether a point lies inside an outline made of separate pieces', () => {
    const ways = [
      { points: [[0, 0], [0, 10], [10, 10]] },
      { points: [[10, 10], [10, 0], [0, 0]] },
    ];
    expect(insideOutline({ lat: 5, lon: 5 }, ways)).toBe(true);
    expect(insideOutline({ lat: 15, lon: 5 }, ways)).toBe(false);
    expect(insideOutline({ lat: 5, lon: -1 }, ways)).toBe(false);
  });
});
