import { describe, it, expect } from 'vitest';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';
import {
  RegionPackSchema,
  PlaceSchema,
  isRecommendable,
  type Place,
  type RegionPack,
} from '../regionPack.schema.js';
import { loadRegionPack } from '../loadRegionPack.js';

describe('RegionPack Schema & Validation', () => {
  const validPlace: Place = {
    id: 'osm_node_101',
    name: 'Athirappilly Waterfalls',
    region: 'kerala',
    category: 'waterfall',
    lat: 10.2851,
    lon: 76.5698,
    osm: 'https://www.openstreetmap.org/node/101',
    wikidata: 'Q2869032',
    website: 'https://athirappilly.kerala.gov.in',
    opening_hours_osm: '08:00-17:00',
    area_hint: 'Chalakudy, Thrissur',
    visit_minutes: null,
    entry_cost_inr: null,
    best_season: null,
    closed_days: [],
    price_tier: null,
    tags: ['waterfall', 'nature'],
    notes: null,
    curated: false,
  };

  const validPack: RegionPack = {
    region: 'kerala',
    schema_version: 1,
    attribution: 'Data (c) OpenStreetMap contributors, ODbL',
    places: [validPlace],
  };

  it('validates a well-formed region pack', () => {
    const parsed = RegionPackSchema.parse(validPack);
    expect(parsed.region).toBe('kerala');
    expect(parsed.schema_version).toBe(1);
    expect(parsed.places.length).toBe(1);
    expect(parsed.places[0].name).toBe('Athirappilly Waterfalls');
  });

  it('rejects an invalid schema_version', () => {
    const invalidVersion = { ...validPack, schema_version: 2 };
    expect(() => RegionPackSchema.parse(invalidVersion)).toThrow();
  });

  it('rejects invalid coordinates', () => {
    const badLat = { ...validPlace, lat: 105.0 };
    expect(() => PlaceSchema.parse(badLat)).toThrow();

    const badLon = { ...validPlace, lon: -195.0 };
    expect(() => PlaceSchema.parse(badLon)).toThrow();
  });

  it('rejects unknown categories', () => {
    const badCategory = { ...validPlace, category: 'random_category' as any };
    expect(() => PlaceSchema.parse(badCategory)).toThrow();
  });

  it('rejects missing required fields (e.g. missing name or id)', () => {
    const missingName = { ...validPlace };
    delete (missingName as any).name;
    expect(() => PlaceSchema.parse(missingName)).toThrow();
  });
});

describe('isRecommendable Guard', () => {
  const basePlace: Place = {
    id: 'osm_node_101',
    name: 'Athirappilly Waterfalls',
    region: 'kerala',
    category: 'waterfall',
    lat: 10.2851,
    lon: 76.5698,
    osm: 'https://www.openstreetmap.org/node/101',
    wikidata: 'Q2869032',
    website: null,
    opening_hours_osm: null,
    area_hint: null,
    visit_minutes: null,
    entry_cost_inr: null,
    best_season: null,
    closed_days: [],
    price_tier: null,
    tags: [],
    notes: null,
    curated: false,
  };

  it('returns false for raw uncurated places (curated = false)', () => {
    expect(isRecommendable(basePlace)).toBe(false);
  });

  it('returns false if curated is true but any required curation field is null', () => {
    // Missing visit_minutes
    expect(
      isRecommendable({
        ...basePlace,
        curated: true,
        visit_minutes: null,
        entry_cost_inr: 50,
        best_season: 'Monsoon',
        price_tier: 'budget',
      })
    ).toBe(false);

    // Missing entry_cost_inr
    expect(
      isRecommendable({
        ...basePlace,
        curated: true,
        visit_minutes: 120,
        entry_cost_inr: null,
        best_season: 'Monsoon',
        price_tier: 'budget',
      })
    ).toBe(false);

    // Missing best_season
    expect(
      isRecommendable({
        ...basePlace,
        curated: true,
        visit_minutes: 120,
        entry_cost_inr: 50,
        best_season: null,
        price_tier: 'budget',
      })
    ).toBe(false);

    // Missing price_tier
    expect(
      isRecommendable({
        ...basePlace,
        curated: true,
        visit_minutes: 120,
        entry_cost_inr: 50,
        best_season: 'Monsoon',
        price_tier: null,
      })
    ).toBe(false);
  });

  it('returns true ONLY when curated is true and visit_minutes, entry_cost_inr, best_season, price_tier are all non-null', () => {
    const curatedPlace: Place = {
      ...basePlace,
      curated: true,
      visit_minutes: 120,
      entry_cost_inr: 50,
      best_season: 'Sept - Feb',
      price_tier: 'budget',
    };
    expect(isRecommendable(curatedPlace)).toBe(true);
  });
});

describe('loadRegionPack Loader', () => {
  it('reads JSON, validates against schema, and returns only recommendable places', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'safar-test-'));
    const tempFilePath = path.join(tempDir, 'test_region_pack.json');

    const samplePack = {
      region: 'kerala',
      schema_version: 1,
      attribution: 'Data (c) OpenStreetMap contributors, ODbL',
      places: [
        {
          id: 'osm_1',
          name: 'Uncurated Place',
          region: 'kerala',
          category: 'beach',
          lat: 8.733,
          lon: 76.716,
          osm: 'https://www.openstreetmap.org/node/1',
          wikidata: null,
          website: null,
          opening_hours_osm: null,
          area_hint: null,
          visit_minutes: null,
          entry_cost_inr: null,
          best_season: null,
          closed_days: [],
          price_tier: null,
          tags: [],
          notes: null,
          curated: false,
        },
        {
          id: 'osm_2',
          name: 'Curated Place',
          region: 'kerala',
          category: 'waterfall',
          lat: 10.285,
          lon: 76.569,
          osm: 'https://www.openstreetmap.org/node/2',
          wikidata: 'Q2869032',
          website: null,
          opening_hours_osm: null,
          area_hint: 'Chalakudy',
          visit_minutes: 90,
          entry_cost_inr: 40,
          best_season: 'Monsoon',
          closed_days: [],
          price_tier: 'budget',
          tags: ['waterfall'],
          notes: 'Great in monsoon',
          curated: true,
        },
      ],
    };

    fs.writeFileSync(tempFilePath, JSON.stringify(samplePack, null, 2), 'utf-8');

    const recommendable = await loadRegionPack(tempFilePath);
    expect(recommendable.length).toBe(1);
    expect(recommendable[0].id).toBe('osm_2');
    expect(recommendable[0].name).toBe('Curated Place');
    expect(recommendable[0].curated).toBe(true);

    // Clean up
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects corrupt or invalid JSON files', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'safar-test-'));
    const badFilePath = path.join(tempDir, 'bad_pack.json');
    fs.writeFileSync(badFilePath, JSON.stringify({ invalid: true }), 'utf-8');

    await expect(loadRegionPack(badFilePath)).rejects.toThrow();

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('validates the real generated kerala_places.json file against schema', async () => {
    const realPackPath = path.resolve('data/kerala_places.json');
    if (fs.existsSync(realPackPath)) {
      const raw = JSON.parse(fs.readFileSync(realPackPath, 'utf-8'));
      const parsed = RegionPackSchema.parse(raw);
      expect(parsed.region).toBe('kerala');
      expect(parsed.schema_version).toBe(1);
      expect(parsed.places.length).toBeGreaterThan(0);
      expect(parsed.places[0].lat).toBeGreaterThan(8.0);
      expect(parsed.places[0].lat).toBeLessThan(13.0);
    }
  });

  it('validates and loads data/kerala_places.enriched.json returning the 7 recommendable places', async () => {
    const enrichedPath = path.resolve('data/kerala_places.enriched.json');
    if (fs.existsSync(enrichedPath)) {
      const places = await loadRegionPack(enrichedPath);
      expect(places.length).toBe(7);
      for (const place of places) {
        expect(place.curated).toBe(true);
        expect(place.visit_minutes).not.toBeNull();
        expect(place.entry_cost_inr).not.toBeNull();
        expect(place.best_season).not.toBeNull();
        expect(place.price_tier).not.toBeNull();
      }
      const names = places.map((p) => p.name);
      expect(names).toContain('Mittayi Theruvu (S M Street)');
      expect(names).toContain('Athirappilly Falls');
      expect(names).toContain('Samudra Beach');
    }
  });
});

