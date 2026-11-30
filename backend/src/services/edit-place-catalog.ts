import { readFile } from 'node:fs/promises';
import { z } from 'zod';

const placeSchema = z.object({
  id: z.string(), name: z.string(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  category: z.string(), area_hint: z.string().nullable().optional(), district: z.string().optional(),
  // Absent means nobody has recorded it; it never means zero.
  visit_minutes: z.number().positive().optional(), entry_cost_inr: z.number().nonnegative().optional(),
  best_season: z.union([z.string(), z.array(z.string())]).optional(),
  closed_days: z.array(z.string()).default([]), opening_hours: z.string().optional(),
  popularity: z.number().default(0), estimated: z.boolean().optional(),
});
export type EditPlace = z.infer<typeof placeSchema>;
export interface Town { name: string; lat: number; lon: number }

const centers: Record<string, [number, number]> = {
  munnar: [10.0889, 77.0595], wayanad: [11.6854, 76.1320],
  varkala: [8.7379, 76.7163], alappuzha: [9.4981, 76.3388], alleppey: [9.4981, 76.3388],
  kochi: [9.9312, 76.2673], thekkady: [9.6031, 77.1615],
};

// Straight-line distance is a screening check, never a claimed driving route or ETA.
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Places in or near the destination, the best known first. */
export function selectEditPlaces(raw: unknown[], destination: string, towns: Town[] = []): EditPlace[] {
  const city = destination.split(',')[0]?.trim().toLowerCase() || '';
  // A district name covers its whole district, which is wider than the town of the same name.
  const isDistrict = raw.some((item) => (item as { district?: string }).district?.toLowerCase() === city);
  const town = towns.find((item) => item.name.toLowerCase() === city);
  // The destination may also be a sight itself, such as a waterfall or a hill.
  const sight = raw.find((item) => (item as { name?: string }).name?.toLowerCase() === city) as { lat?: number; lon?: number } | undefined;
  const center = centers[city] || (isDistrict ? undefined : town ? [town.lat, town.lon] as [number, number]
    : typeof sight?.lat === 'number' && typeof sight.lon === 'number' ? [sight.lat, sight.lon] as [number, number] : undefined);
  const found = raw.flatMap((item) => {
    const parsed = placeSchema.safeParse(item);
    if (!parsed.success) return [];
    const place = parsed.data;
    const local = center
      ? distanceKm({ lat: center[0], lon: center[1] }, place) <= 40
      : place.area_hint?.trim().toLowerCase() === city || place.district?.toLowerCase() === city;
    return local ? [place] : [];
  }).sort((a, b) => Number(!!b.estimated) - Number(!!a.estimated) || b.popularity - a.popularity);
  if (!center) return found;
  // Local sights come early, so that better known ones further away do not crowd them out.
  const close = (place: EditPlace) => distanceKm({ lat: center[0], lon: center[1] }, place) <= 12;
  const near = found.filter(close), far = found.filter((place) => !close(place));
  return [...near.slice(0, 35), ...far.slice(0, 25), ...near.slice(35), ...far.slice(25)];
}

export async function loadEditPlaces(destination: string): Promise<EditPlace[]> {
  try {
    const pack: unknown = JSON.parse(await readFile(new URL('../../../data/kerala_places.catalog.json', import.meta.url), 'utf8'));
    const parsed = z.object({ places: z.array(z.unknown()),
      towns: z.array(z.object({ name: z.string(), lat: z.number(), lon: z.number() })).default([]) }).parse(pack);
    return selectEditPlaces(parsed.places, destination, parsed.towns);
  } catch (error) {
    console.warn('[PlanEdit] Place pack unavailable:', error instanceof Error ? error.message : 'Invalid pack');
    return [];
  }
}
