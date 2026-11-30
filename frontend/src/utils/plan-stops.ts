import type { PlanStop, TripPlanResult } from './plan-diff.ts';

export const DAY_COLORS = ['#245D46', '#8F512E', '#406E96', '#775486', '#66732E', '#A44359'];
export const dayColor = (day: number) => DAY_COLORS[(Math.max(1, day) - 1) % DAY_COLORS.length];
export interface MapPlace {
  id: string; name: string; area: string; district?: string; latitude?: number; longitude?: number;
  sourceUrl: string; visitMinutes?: number; entryCostEstimate?: number;
}
export type MappedStop = PlanStop & { latitude: number; longitude: number };
function coordinates(lat: unknown, lon: unknown): boolean {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90
    && typeof lon === 'number' && Number.isFinite(lon) && lon >= -180 && lon <= 180;
}
function source(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  try { const parsed = new URL(url); return parsed.protocol === 'https:' && (parsed.hostname === 'www.openstreetmap.org' || parsed.hostname === 'www.wikidata.org'); }
  catch { return false; }
}
export function isMappedStop(stop: PlanStop): stop is MappedStop {
  return !!stop && stop.locationStatus === 'matched' && coordinates(stop.latitude, stop.longitude) && source(stop.sourceUrl);
}
const clean = (text: string) => text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Pins further than this from the destination belong to some other trip. */
const TRIP_RADIUS_KM = 100;
function kilometres(a: { latitude?: number; longitude?: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180;
  const lat = a.latitude!, lon = a.longitude!;
  const h = Math.sin((b.latitude - lat) * rad / 2) ** 2 + Math.cos(lat * rad) * Math.cos(b.latitude * rad) * Math.sin((b.longitude - lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** The middle of the places filed under the destination town or district, or the sight of that name. */
export function destinationCentre(destination: string, places: MapPlace[]) {
  const town = clean(destination.split(',')[0] || '');
  const mapped = places.filter(place => coordinates(place.latitude, place.longitude));
  const filed = [(place: MapPlace) => clean(place.area) === town, (place: MapPlace) => clean(place.district || '') === town,
    (place: MapPlace) => clean(place.name) === town];
  for (const belongs of filed) {
    const local = mapped.filter(belongs);
    if (local.length) return middleOf(local);
  }
  return null;
}
function middleOf(places: MapPlace[]) {
  const middle = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
  return { latitude: middle(places.map(place => place.latitude!)), longitude: middle(places.map(place => place.longitude!)) };
}

// Re-resolve by activity text on every edit. Never carry a pin onto a different
// activity just because its array index stayed the same.
export function resolvePlanStops(plan: TripPlanResult, catalog: MapPlace[]): TripPlanResult {
  const usable = catalog.filter(place => coordinates(place.latitude, place.longitude) && source(place.sourceUrl));
  // Names are cleaned once. A very short single word is more likely ordinary speech than a place.
  const named = usable.map(place => ({ place, name: clean(place.name) }))
    .filter(item => item.name.includes(' ') || item.name.length >= 5);
  // For a village the catalog does not know, the plan's own unmistakable places show where the trip is.
  const centre = destinationCentre(plan.destination, usable) ?? (() => {
    const said = ` ${clean(plan.itinerary.flatMap(day => day.activities).join(' | '))} `;
    const sure = named.filter(item => said.includes(` ${item.name} `) && named.filter(other => other.name === item.name).length === 1);
    return sure.length ? middleOf(sure.map(item => item.place)) : null;
  })();
  const valid = named.filter(item => !centre || kilometres(item.place, centre) <= TRIP_RADIUS_KM);
  return { ...plan, itinerary: plan.itinerary.map(day => {
    const stops: PlanStop[] = [];
    for (const [index, activity] of day.activities.entries()) {
      const said = ` ${clean(activity)} `;
      let found = valid.filter(item => said.includes(` ${item.name} `));
      // Prefer the longest canonical name if one catalog name contains another.
      found = found.filter(item => !found.some(other => other.name !== item.name && ` ${other.name} `.includes(` ${item.name} `)));
      // One name for two spots is ambiguous, unless the activity names the town of one, or both pins mark the same site.
      const matches = found.filter((item, at) => {
        const same = found.filter(other => other.name === item.name);
        if (same.length === 1) return true;
        const named = same.filter(other => said.includes(` ${clean(other.place.area)} `));
        if (named.length === 1) return named[0] === item;
        return found.indexOf(same[0]!) === at
          && same.every(other => kilometres(other.place, { latitude: item.place.latitude!, longitude: item.place.longitude! }) <= 0.5);
      }).sort((a, b) => said.indexOf(` ${a.name} `) - said.indexOf(` ${b.name} `)).map(item => item.place);
      const base = { day: day.day, activityIndex: index, activityText: activity };
      const stored = Array.isArray(day.stops) ? day.stops.filter(stop => isMappedStop(stop) && stop.activityIndex === index && stop.activityText === activity && stop.day === day.day) : [];
      if (matches.length) for (const place of matches) stops.push({ ...base, id: `${day.day}:${index}:${place.id}`, order: stops.length + 1,
        name: place.name, locationStatus: 'matched', placeId: place.id, latitude: place.latitude, longitude: place.longitude,
        sourceUrl: place.sourceUrl, visitMinutes: place.visitMinutes, entryCostEstimate: place.entryCostEstimate });
      else if (!catalog.length && stored.length) for (const stop of stored) stops.push({ ...stop, order: stops.length + 1 });
      else stops.push({ ...base, id: `${day.day}:${index}:unresolved`, order: stops.length + 1, name: activity, locationStatus: 'unavailable' });
    }
    return { ...day, stops };
  }) };
}
/** The day the map opens on: the one asked for, unless it has no pins and other days do. */
export function openingDay(plan: TripPlanResult, day: number) {
  const pinned = plan.itinerary.filter(item => Array.isArray(item.stops) && item.stops.some(isMappedStop));
  return !day || !pinned.length || pinned.some(item => item.day === day) ? day : 0;
}
export function getPlanBudget(plan: Pick<TripPlanResult, 'budget' | 'budgetEstimated'>) {
  const amount = Number(plan.budget.replace(/[^\d.]/g, ''));
  const limit = Number.isFinite(amount) && amount > 0 ? amount : null;
  const value = plan.budgetEstimated;
  return { limit, estimate: typeof value === 'number' && Number.isFinite(value) && value > 0 && value !== limit ? value : null };
}
export function filterPlans<T extends { destination: string; duration: string; status: string; plan?: TripPlanResult }>(
  plans: T[], query: string, status: 'all' | 'saved' | 'draft', sort: 'saved' | 'name' | 'duration',
): T[] {
  const result = plans.filter(trip => (status === 'all' || status === trip.status)
    && clean(`${trip.destination} ${trip.plan?.origin || ''} ${trip.plan?.travelStyle || ''}`).includes(clean(query)));
  if (sort === 'name') result.sort((a, b) => a.destination.localeCompare(b.destination));
  if (sort === 'duration') result.sort((a, b) => (a.plan?.durationDays || parseInt(a.duration) || Infinity) - (b.plan?.durationDays || parseInt(b.duration) || Infinity));
  return result;
}
export function stopDirectionsUrl(stop: MappedStop): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${stop.latitude},${stop.longitude}`)}`;
}
