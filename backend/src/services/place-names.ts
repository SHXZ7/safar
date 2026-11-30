// Recognises any Kerala district, town, village or catalog sight that a traveller names.
import { readFileSync } from 'node:fs';

export type PlaceKind = 'district' | 'city' | 'town' | 'village' | 'sight';
export interface NamedPlace { name: string; kind: PlaceKind }

const words = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// Ordinary words of a trip request, some of which are also village names.
const ORDINARY = new Set(('day days trip tour plan from with under budget people person month week next this weekend flexible solo couple family food beach falls waterfall temple '
  + 'church park lake hill hills town city road stay hotel bus train cab visit explore kerala india january february march april may june july august september october november december '
  + 'one two three four five six seven for and the want going go see near around').split(' '));
const LEADS = new Set(['to', 'in', 'visit', 'explore', 'near', 'around', 'at', 'see']);
const TRAILS = /^(trip|tour|for|weekend|days?|\d+)$/;
const RANK: Record<PlaceKind, number> = { district: 5, city: 4, town: 3, village: 2, sight: 1 };

/** Malayalam names are written many ways in English: "Illikkal" and "Illickal", "Kottayam" and "Kotayam". */
const loose = (key: string) => key.replace(/ck/g, 'k').replace(/th/g, 't').replace(/y/g, 'i').replace(/(\p{L})\1+/gu, '$1');

let names: Map<string, NamedPlace> | undefined;
let spellings: Map<string, NamedPlace | null> | undefined;
/** Names that can be found by another spelling; one shared by two different places is left out. */
function looseNames() {
  if (spellings) return spellings;
  const found = new Map<string, NamedPlace | null>();
  for (const [key, place] of placeNames()) {
    const short = loose(key);
    if (short.length < 6) continue;
    const other = found.get(short);
    found.set(short, other === undefined || other?.name === place.name ? place : null);
  }
  spellings = found;
  return found;
}
function placeNames() {
  if (names) return names;
  const found = new Map<string, NamedPlace>();
  const add = (name: string, kind: PlaceKind) => {
    const key = words(name).join(' ');
    const old = found.get(key);
    // A name used twice keeps its larger meaning: a district over a town of the same name.
    if (key.length >= 4 && !ORDINARY.has(key) && (!old || RANK[kind] > RANK[old.kind])) found.set(key, { name, kind });
  };
  try {
    const pack = JSON.parse(readFileSync(new URL('../../../data/kerala_places.catalog.json', import.meta.url), 'utf8')) as {
      towns?: { name: string; kind: PlaceKind }[]; places?: { name: string; district?: string }[];
    };
    for (const place of pack.places ?? []) {
      if (place.district) add(place.district, 'district');
      // A single word is too easily an ordinary one to count as a sight.
      if (words(place.name).length > 1) add(place.name, 'sight');
    }
    for (const town of pack.towns ?? []) add(town.name, town.kind);
  } catch (error) {
    console.warn('[PlaceNames] Place pack unavailable:', error instanceof Error ? error.message : 'Invalid pack');
  }
  names = found;
  return found;
}

/**
 * The place named in a sentence, or null. A village counts only where a destination would stand
 * ("to Vagamon", "Vagamon trip"), so that ordinary words are not mistaken for one.
 */
export function findKeralaPlace(text: string): NamedPlace | null {
  const said = words(text);
  const known = placeNames();
  let best: { place: NamedPlace; length: number; at: number } | null = null;
  for (let at = 0; at < said.length; at++) {
    for (let length = Math.min(6, said.length - at); length > 0; length--) {
      const heard = said.slice(at, at + length).join(' ');
      // Another spelling is accepted only where a destination would stand.
      const exact = known.get(heard);
      const place = exact ?? (said.slice(at, at + length).some(word => ORDINARY.has(word)) ? null : looseNames().get(loose(heard)));
      if (!place) continue;
      const placed = LEADS.has(said[at - 1] ?? '') || TRAILS.test(said[at + length] ?? '') || length === said.length;
      if ((place.kind === 'village' || !exact) && !placed) continue;
      // The longest name wins; between equals, the one said later.
      if (!best || length > best.length || (length === best.length && at > best.at)) best = { place, length, at };
      break;
    }
  }
  return best?.place ?? null;
}
