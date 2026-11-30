import { z } from 'zod';

export const CategoryEnum = z.enum([
  'waterfall',
  'beach',
  'viewpoint',
  'wildlife',
  'heritage',
  'museum',
  'temple_or_worship',
  'park',
  'lake',
  'attraction',
]);

export type PlaceCategory = z.infer<typeof CategoryEnum>;

export const PlaceSchema = z.object({
  id: z.string().min(1, 'Place id cannot be empty'),
  name: z.string().min(1, 'Place name cannot be empty'),
  region: z.string().min(1, 'Region cannot be empty'),
  category: CategoryEnum,
  lat: z.number().min(-90).max(90, 'Latitude must be between -90 and 90'),
  lon: z.number().min(-180).max(180, 'Longitude must be between -180 and 180'),
  osm: z.string().url('Must be a valid OSM URL'),
  wikidata: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  opening_hours_osm: z.string().nullable().optional(),

  // Curation fields (initially null or empty)
  area_hint: z.string().nullable().optional(),
  visit_minutes: z.number().positive().nullable().optional(),
  entry_cost_inr: z.number().nonnegative().nullable().optional(),
  best_season: z.union([z.string(), z.array(z.string())]).nullable().optional(),
  closed_days: z.array(z.string()).default([]),
  price_tier: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
  notes: z.string().nullable().optional(),
  curated: z.boolean(),
});

export type Place = z.infer<typeof PlaceSchema>;

export const RegionPackSchema = z.object({
  region: z.string().min(1, 'Region name is required'),
  schema_version: z.literal(1),
  attribution: z.string().min(1, 'Attribution is required'),
  places: z.array(PlaceSchema),
});

export type RegionPack = z.infer<typeof RegionPackSchema>;

/**
 * Validated Recommendable Place type where all curation fields are strictly non-null.
 */
export type RecommendablePlace = Place & {
  curated: true;
  visit_minutes: number;
  entry_cost_inr: number;
  best_season: string | string[];
  price_tier: string;
};

/**
 * Returns true only if the place has been curated and all essential planning attributes are non-null.
 */
export function isRecommendable(place: Place): place is RecommendablePlace {
  return (
    place.curated === true &&
    place.visit_minutes !== null &&
    place.visit_minutes !== undefined &&
    place.entry_cost_inr !== null &&
    place.entry_cost_inr !== undefined &&
    place.best_season !== null &&
    place.best_season !== undefined &&
    place.price_tier !== null &&
    place.price_tier !== undefined
  );
}

