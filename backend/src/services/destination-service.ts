import { readFile } from 'node:fs/promises';
import { z } from 'zod';

const webAddress = (...hosts: string[]) => z.string().url().refine(value => value.startsWith('https://') && hosts.includes(new URL(value).hostname));
const photoSchema = z.object({
  url: webAddress('upload.wikimedia.org', 'thumb.wikimedia.org', 'commons.wikimedia.org'), credit: z.string().min(1).max(160), license: z.string().min(1).max(80),
  licenseUrl: z.string().url(), sourceUrl: webAddress('commons.wikimedia.org'),
});
// Only identity and position are required. A fee, visit time or season that nobody has recorded stays absent.
const placeSchema = z.object({
  id: z.string().min(1), name: z.string().trim().min(1).max(160), region: z.literal('kerala'),
  category: z.string().min(1).max(40),
  lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  source_url: webAddress('www.openstreetmap.org', 'www.wikidata.org'),
  area_hint: z.string().trim().max(100).nullable().optional(), district: z.string().max(60).optional(),
  visit_minutes: z.number().positive().optional(), entry_cost_inr: z.number().nonnegative().optional(),
  best_season: z.union([z.string().min(1), z.array(z.string().min(1))]).optional(),
  price_tier: z.string().optional(), tags: z.array(z.string().max(60)).max(30).default([]),
  name_ml: z.string().max(200).optional(), description: z.string().max(400).optional(),
  article_url: webAddress('en.wikipedia.org').optional(), opening_hours: z.string().max(300).optional(),
  photo: photoSchema.optional().catch(undefined), popularity: z.number().nonnegative().default(0),
  estimated: z.boolean().optional(),
});

export function buildDestinationCatalog(raw: unknown) {
  const pack = z.object({ region: z.literal('kerala'), places: z.array(z.unknown()) }).parse(raw);
  const unique = new Map<string, z.infer<typeof placeSchema>>();
  for (const rawPlace of pack.places) {
    const parsed = placeSchema.safeParse(rawPlace);
    if (parsed.success) unique.set(parsed.data.id, parsed.data);
  }
  // Absent facts are left out of the response altogether.
  const destinations = [...unique.values()].map(place => ({
    id: place.id, name: place.name, region: place.region, area: place.area_hint || place.district || 'Kerala',
    district: place.district, nameLocal: place.name_ml,
    category: place.category, tags: place.tags, visitMinutes: place.visit_minutes,
    entryCostEstimate: place.entry_cost_inr,
    seasons: place.best_season === undefined ? [] : Array.isArray(place.best_season) ? place.best_season : [place.best_season],
    priceTier: place.price_tier || '', sourceUrl: place.source_url,
    latitude: place.lat, longitude: place.lon,
    description: place.description, articleUrl: place.article_url, openingHours: place.opening_hours,
    photo: place.photo, popularity: place.popularity, estimated: place.estimated,
  })).map(place => Object.fromEntries(Object.entries(place).filter(([, value]) => value !== undefined)) as typeof place);
  const towns = z.array(z.object({ name: z.string(), lat: z.number(), lon: z.number() })).catch([]).parse((raw as { towns?: unknown }).towns ?? []);
  return {
    destinations,
    regions: destinations.length ? [{ id: 'kerala', name: 'Kerala', placeCount: destinations.length }] : [],
    towns,
  };
}

let pending: Promise<ReturnType<typeof buildDestinationCatalog>> | undefined;
export function loadDestinationCatalog() {
  pending ??= readFile(new URL('../../../data/kerala_places.catalog.json', import.meta.url), 'utf8')
    .then(text => buildDestinationCatalog(JSON.parse(text)))
    .catch(error => { pending = undefined; throw error; });
  return pending;
}
