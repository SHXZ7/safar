import { homeText } from './home-copy.ts';
import { extractTripIntakeDetails } from './trip-intake.ts';

export interface PlacePhoto { url: string; credit: string; license: string; licenseUrl: string; sourceUrl: string }
export interface HomeDestination {
  id: string; name: string; area: string; region: string; category: string; tags: string[];
  seasons: string[]; sourceUrl: string; priceTier: string;
  // Absent when nobody has recorded it. A missing fee never means free.
  visitMinutes?: number; entryCostEstimate?: number;
  latitude?: number; longitude?: number;
  district?: string; nameLocal?: string; description?: string; articleUrl?: string; openingHours?: string;
  photo?: PlacePhoto; popularity?: number;
  /** Straight-line distance from the town searched around. */
  distanceKm?: number;
  /** Visit time, season and price level were estimated by hand. */
  estimated?: boolean;
}
export interface PlaceRegion { id: string; name: string; placeCount: number }
/** What the filters can offer, counted over the whole catalog. */
export interface PlaceFacets {
  categories: Record<string, number>; districts: Record<string, number>; themes: Record<string, number>;
  withPhoto: number; withHours: number; free: number; withFee: number;
}
export interface PlacePage {
  destinations: HomeDestination[];
  page: number; pageSize: number; total: number; totalPages: number;
  distanceFrom?: string; unknownTown: boolean;
  regions: PlaceRegion[]; facets: PlaceFacets;
}
export type DestinationFilter = 'all' | 'day-trip' | 'nature' | 'beach' | 'culture' | 'food';

export function buildHomeIdentity(fullName: string, hour: number, language = 'en-IN') {
  const cleaned = fullName.trim();
  const nameParts = /^(traveler|guest)$/i.test(cleaned) ? [] : cleaned.split(/\s+/).filter(Boolean);
  const name = nameParts[0] || '';
  const initials = nameParts.length ? nameParts.slice(0, 2).map(part => part[0]).join('').toUpperCase() : 'S';
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return { name, initials, greeting: homeText(language, greeting) + (name ? `, ${name}` : '') };
}

function matches(place: HomeDestination, interest: string) {
  const tags = place.tags.join(' ').toLowerCase();
  if (interest === 'nature') return ['waterfall', 'beach', 'viewpoint', 'wildlife', 'park', 'lake'].includes(place.category);
  if (interest === 'culture') return ['heritage', 'museum', 'temple_or_worship'].includes(place.category) || /culture|heritage/.test(tags);
  if (interest === 'food') return /food|cuisine/.test(tags);
  if (interest === 'trek') return /trek|hik/.test(tags);
  return place.category === interest;
}

/** Says why each place suits this traveller. The server has already put them in order. */
export function explainPlaces(places: HomeDestination[], interests: string[],
  context: { homeCity?: string; budgetStyle?: string; language?: string } = {}) {
  const t = (text: string, values?: Record<string, string | number>) => homeText(context.language || 'en-IN', text, values);
  const homeCity = context.homeCity?.trim().toLowerCase();
  const tiers: Record<string, string[]> = { backpacker: ['budget'], comfortable: ['mid', 'midrange', 'moderate', 'comfortable'], premium: ['premium'] };
  return places.map(place => {
    const matched = interests.filter(interest => matches(place, interest));
    const sameCity = !!homeCity && (homeCity === place.area.trim().toLowerCase() || homeCity === place.district?.toLowerCase());
    const budgetMatch = (tiers[context.budgetStyle || ''] || []).includes(place.priceTier.toLowerCase());
    const reasons = [matched.length ? t('Matches your {interest} preference', { interest: t(matched[0]) }) : '',
      sameCity ? t('In your starting city, {city}', { city: place.area }) : '',
      budgetMatch ? t('Matches your {style} budget style', { style: t(context.budgetStyle || '') }) : ''].filter(Boolean);
    return { ...place, reason: reasons.join(' · ') || t('From the Kerala planning catalog') };
  });
}

export function buildPlanningPrompt(idea: string, filter: DestinationFilter): string {
  const context: Record<DestinationFilter, string> = {
    all: '', 'day-trip': 'I want a 1 day trip.', nature: 'I would like nature activities.',
    beach: 'My activity preference is beaches.', culture: 'I would like cultural activities.', food: 'I would like local food experiences.',
  };
  const duration = filter === 'day-trip'
    ? extractTripIntakeDetails([{ role: 'user', content: idea }], { homeCity: '', defaultBudget: 0 }).durationDays : null;
  return [idea.trim(), duration ? '' : context[filter]].filter(Boolean).join('\n');
}

/** A typed idea that names a place goes as written; the category picked for browsing must not change that trip. */
export function buildTypedPrompt(idea: string, filter: DestinationFilter): string {
  const { destination } = extractTripIntakeDetails([{ role: 'user', content: idea }], { homeCity: '', defaultBudget: 0 });
  return destination ? idea.trim() : buildPlanningPrompt(idea, filter);
}

export function buildSavedTripBudget(trip: { cost: string; plan?: { budgetEstimated?: number } }, language = 'en-IN'): string {
  const estimate = trip.plan?.budgetEstimated;
  return typeof estimate === 'number' && Number.isFinite(estimate) && estimate > 0
    ? homeText(language, 'Estimated ₹{estimate} · Limit {limit}', { estimate: estimate.toLocaleString('en-IN'), limit: trip.cost })
    : homeText(language, 'Budget limit {limit}', { limit: trip.cost });
}

export function buildDestinationPrompt(place: Pick<HomeDestination, 'name' | 'area'>) {
  return `Destination: ${place.area}, Kerala.\nI would like to include ${place.name}. Help me plan a trip there.`;
}

export function selectSavedTrip<T extends { plan?: { destination?: string; itinerary?: unknown[] } }>(trips: T[]): T | null {
  return trips.find(trip => trip.plan?.destination?.trim() && Array.isArray(trip.plan.itinerary) && trip.plan.itinerary.length > 0) || null;
}

async function requestData<T>(url: string, fetcher: typeof fetch): Promise<T> {
  const response = await fetcher(url, { signal: AbortSignal.timeout(15000) });
  const body = await response.json() as { success?: boolean; data?: T };
  if (!response.ok || !body.success || !body.data) throw new Error('Could not load destination suggestions. Please retry.');
  return body.data;
}

const whole = (value: unknown, least: number) => Number.isInteger(value) && (value as number) >= least;

export async function loadPlacePage(url: string, fetcher: typeof fetch = fetch): Promise<PlacePage> {
  const data = await requestData<PlacePage>(url, fetcher);
  if (!Array.isArray(data.destinations) || !Array.isArray(data.regions) || !data.facets
    || !whole(data.page, 1) || !whole(data.totalPages, 1) || !whole(data.total, 0)) {
    throw new Error('Could not load destination suggestions. Please retry.');
  }
  if (!data.destinations.every(place => typeof place.id === 'string' && typeof place.name === 'string'
    && typeof place.area === 'string' && typeof place.region === 'string' && typeof place.category === 'string'
    && Array.isArray(place.tags) && place.tags.every(tag => typeof tag === 'string')
    && Array.isArray(place.seasons) && place.seasons.every(season => typeof season === 'string')
    && typeof place.priceTier === 'string' && typeof place.sourceUrl === 'string'
    && /^https:\/\/www\.(openstreetmap|wikidata)\.org\//.test(place.sourceUrl)
    && (place.visitMinutes === undefined || (Number.isFinite(place.visitMinutes) && place.visitMinutes > 0))
    && (place.entryCostEstimate === undefined || (Number.isFinite(place.entryCostEstimate) && place.entryCostEstimate >= 0))
    && (place.photo === undefined || /^https:\/\/(upload|thumb|commons)\.wikimedia\.org\//.test(place.photo?.url)))
    || !data.regions.every(region => typeof region.id === 'string' && typeof region.name === 'string'
      && Number.isInteger(region.placeCount) && region.placeCount >= 0)) {
    throw new Error('Invalid destination data. Please retry.');
  }
  return data;
}

/** Names and positions of every place, for matching a plan's activities to the map. */
export async function loadPlaceIndex(url: string, fetcher: typeof fetch = fetch) {
  const data = await requestData<{ places: Pick<HomeDestination, 'id' | 'name' | 'area' | 'district' | 'latitude' | 'longitude' | 'sourceUrl' | 'visitMinutes' | 'entryCostEstimate'>[] }>(url, fetcher);
  if (!Array.isArray(data.places) || !data.places.every(place => typeof place.id === 'string' && typeof place.name === 'string'
    && typeof place.area === 'string' && typeof place.sourceUrl === 'string')) {
    throw new Error('Invalid destination data. Please retry.');
  }
  return data.places;
}
