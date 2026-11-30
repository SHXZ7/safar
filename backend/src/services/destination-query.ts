// Filtering, ordering and paging of the place catalog, so the app only receives the page it shows.
import { z } from 'zod';
import type { loadDestinationCatalog } from './destination-service.js';

type Catalog = Awaited<ReturnType<typeof loadDestinationCatalog>>;
export type Destination = Catalog['destinations'][number];
export interface Town { name: string; lat: number; lon: number }

export const THEMES = ['beach', 'nature', 'culture', 'food'] as const;
const list = z.string().max(600).default('').transform(value => value.split(',').map(item => item.trim().toLowerCase()).filter(Boolean));
const flag = z.enum(['0', '1']).default('0').transform(value => value === '1');

export const destinationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().max(80).default(''),
  theme: z.enum(['all', ...THEMES]).default('all'),
  category: list, district: list,
  photo: flag, hours: flag,
  fee: z.enum(['any', 'free', 'known']).default('any'),
  /** A town or district name that the place itself must carry. */
  area: z.string().trim().max(80).default(''),
  /** Only places within `within` kilometres of this town. */
  near: z.string().trim().max(80).default(''),
  within: z.coerce.number().min(1).max(300).default(25),
  sort: z.enum(['recommended', 'popular', 'name', 'distance']).default('recommended'),
  interests: list,
  homeCity: z.string().trim().max(100).default(''),
  budgetStyle: z.enum(['', 'backpacker', 'comfortable', 'premium']).default(''),
});
export type DestinationQuery = z.infer<typeof destinationQuerySchema>;

export function matchesInterest(place: Pick<Destination, 'category' | 'tags'>, interest: string) {
  const tags = place.tags.join(' ').toLowerCase();
  if (interest === 'nature') return ['waterfall', 'beach', 'viewpoint', 'wildlife', 'park', 'lake'].includes(place.category);
  if (interest === 'culture') return ['heritage', 'museum', 'temple_or_worship'].includes(place.category) || /culture|heritage/.test(tags);
  if (interest === 'food') return /food|cuisine/.test(tags);
  if (interest === 'trek') return /trek|hik/.test(tags);
  return place.category === interest;
}

const TIERS: Record<string, string[]> = { backpacker: ['budget'], comfortable: ['mid', 'midrange', 'moderate', 'comfortable'], premium: ['premium'] };

/** Preference matches first; among equals, places with more to show and more readers. */
function score(place: Destination, query: DestinationQuery) {
  const home = query.homeCity.toLowerCase();
  const matched = query.interests.filter(interest => matchesInterest(place, interest)).length;
  const sameCity = !!home && (place.area.toLowerCase() === home || place.district?.toLowerCase() === home);
  const budget = (TIERS[query.budgetStyle] || []).includes(place.priceTier.toLowerCase());
  const known = Number(!!place.estimated) * 3 + Number(!!place.photo) * 2 + Math.min(4, Math.log10((place.popularity || 0) + 1));
  return matched * 4 + Number(sameCity) * 2 + Number(budget) + known;
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** The town to measure from: a listed town, or else the middle of the places filed under that name. */
export function townCentre(name: string, towns: Town[], places: Destination[]) {
  const wanted = name.toLowerCase();
  const town = towns.find(item => item.name.toLowerCase() === wanted);
  if (town) return { name: town.name, lat: town.lat, lon: town.lon };
  const local = places.filter(place => place.area.toLowerCase() === wanted || place.district?.toLowerCase() === wanted);
  if (!local.length) return null;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { name: local[0]!.area.toLowerCase() === wanted ? local[0]!.area : local[0]!.district!,
    lat: mean(local.map(place => place.latitude)), lon: mean(local.map(place => place.longitude)) };
}

const words = (text: string) => text.toLocaleLowerCase().split(/\s+/).filter(Boolean);
// Places of worship share one category, so the name says which kind one is.
const WORSHIP: [RegExp, string][] = [
  [/temple|kshe?th?ram|kovil|kavu\b|devasthanam/, 'temple'],
  [/church|cathedral|basilica|chapel/, 'church'],
  [/mosque|masjid/, 'mosque'],
  [/synagogue/, 'synagogue'],
];
const worshipWords = (name: string) => ['place of worship', ...WORSHIP.filter(([pattern]) => pattern.test(name.toLowerCase())).map(([, word]) => word)];
const searchable = (place: Destination) => (place.category === 'temple_or_worship'
  ? [place.name, place.nameLocal, place.area, place.district, ...worshipWords(place.name)]
  : [place.name, place.nameLocal, place.area, place.district, place.category.replace(/_/g, ' '), ...place.tags]).join(' ').toLocaleLowerCase();

const count = (places: Destination[], key: (place: Destination) => string | undefined) => {
  const totals: Record<string, number> = {};
  for (const place of places) { const value = key(place); if (value) totals[value] = (totals[value] || 0) + 1; }
  return totals;
};

/** What the filters can offer, counted over the whole catalog. */
export function catalogFacets(places: Destination[]) {
  return {
    categories: count(places, place => place.category),
    districts: count(places, place => place.district),
    themes: Object.fromEntries(THEMES.map(theme => [theme, places.filter(place => matchesInterest(place, theme)).length])),
    withPhoto: places.filter(place => place.photo).length,
    withHours: places.filter(place => place.openingHours).length,
    free: places.filter(place => place.entryCostEstimate === 0).length,
    withFee: places.filter(place => place.entryCostEstimate !== undefined).length,
  };
}

export function queryDestinations(places: Destination[], towns: Town[], query: DestinationQuery) {
  const terms = words(query.q);
  const area = query.area.toLowerCase();
  const centre = query.near ? townCentre(query.near, towns, places) : null;
  // An unknown town cannot be measured from, so it matches nothing rather than everything.
  const unknownTown = !!query.near && !centre;
  const found = unknownTown ? [] : places.filter(place => {
    if (query.theme !== 'all' && !matchesInterest(place, query.theme)) return false;
    if (query.category.length && !query.category.includes(place.category)) return false;
    if (query.district.length && !query.district.includes(place.district?.toLowerCase() || '')) return false;
    if (query.photo && !place.photo) return false;
    if (query.hours && !place.openingHours) return false;
    if (query.fee === 'free' && place.entryCostEstimate !== 0) return false;
    if (query.fee === 'known' && place.entryCostEstimate === undefined) return false;
    if (area && place.area.toLowerCase() !== area && place.district?.toLowerCase() !== area) return false;
    if (centre && distanceKm(centre, { lat: place.latitude, lon: place.longitude }) > query.within) return false;
    if (!terms.length) return true;
    const text = searchable(place);
    return terms.every(term => text.includes(term));
  });

  const from = centre ?? (!unknownTown && query.sort === 'distance' && query.homeCity ? townCentre(query.homeCity, towns, places) : null);
  const away = (place: Destination) => from ? distanceKm(from, { lat: place.latitude, lon: place.longitude }) : undefined;
  const byName = (a: Destination, b: Destination) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  const ranked = found.map(place => ({ place, score: score(place, query), distance: away(place) })).sort((a, b) => {
    if (query.sort === 'name') return byName(a.place, b.place);
    if (query.sort === 'popular') return (b.place.popularity || 0) - (a.place.popularity || 0) || byName(a.place, b.place);
    // Without a town to measure from, "nearest" falls back to the recommended order.
    if (query.sort === 'distance' && from) return a.distance! - b.distance! || byName(a.place, b.place);
    return b.score - a.score || byName(a.place, b.place);
  });

  const totalPages = Math.max(1, Math.ceil(ranked.length / query.pageSize));
  const page = Math.min(query.page, totalPages);
  return {
    destinations: ranked.slice((page - 1) * query.pageSize, page * query.pageSize)
      .map(({ place, distance }) => distance === undefined ? place : { ...place, distanceKm: Math.round(distance * 10) / 10 }),
    page, pageSize: query.pageSize, total: ranked.length, totalPages,
    distanceFrom: from?.name, unknownTown,
  };
}

/** Only what is needed to put a plan's activities on the map. */
export function placeIndex(places: Destination[]) {
  return places.map(({ id, name, area, district, latitude, longitude, sourceUrl, visitMinutes, entryCostEstimate }) =>
    ({ id, name, area, district, latitude, longitude, sourceUrl, visitMinutes, entryCostEstimate }));
}
