// Builds data/kerala_places.catalog.json from the downloads in data/raw/. Run:  node data/build_catalog.mjs
// Nothing is guessed: a fee, visit time, season or hours appear only if a source (or the hand-filled file) has them.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MALAYALAM = /[ഀ-ൿ]/;
const latin = name => !!name && /[A-Za-z]{2}/.test(name) && !MALAYALAM.test(name);
const tidy = name => (name || '').replace(/\s+/g, ' ').trim();

export function metres(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

// Names that describe a kind of thing rather than a place, and things a traveller does not set out to see.
const GENERIC = /^(the )?(view ?points?|photo ?points?|selfie ?points?|sun ?(set|rise)( view)?( ?points?)?|view|attractions?|tourist (spot|place|attraction)s?|water ?falls?|falls|beach|temple|church|mosque|masjid|museum|park|garden|children'?s ?park|watch ?tower|tower|dam|lake|pond|river|statue|monument|memorial|ruins|fort|cave|peak|hill( ?top)?|spot|entrance|ticket ?counter|boat ?(house|jetty|ing|ride)s?|house ?boats?|tea|top|rides?|land|farm|field|ground|column|religious|ent?r?ance|aquarium|fossil|point|safari|trekking|zip ?line|amphi ?theat(er|re)|\d+)$/i;
const UNWANTED = /(guest ?house|rest ?house|home ?stay|\bresorts?\b|\bhotel\b|\blodge\b|\bparking\b|\btoilets?\b|bus ?(stop|stand)|\bjunction\b|\boffice\b|\bpetrol\b|\batm\b|super ?market|\bhospital\b|rakt?ha ?sakshi|\bmartyrs?\b|waiting shed|reading room|sports club|boat club|\bksrtc\b|\bkseb\b|\bshop\b|\bstore\b|stay ?place|\besz\b|\(proposed\)|railway station|shortcut|'s house$|\bcollege\b|schooling|provinsi?ol house|\broad$)/i;
export const isJunkName = name => name.length < 3 || GENERIC.test(name) || UNWANTED.test(name);

/**
 * Map entries not to rely on: one bulk upload listed events, people and a district as attractions, each "free",
 * with roughly placed pins; and most aquariums without a Wikidata item are pet shops.
 */
export const isUnreliable = tags => /travancore ?traits/i.test(tags.source || '') || (tags.tourism === 'aquarium' && !tags.wikidata);

export function osmCategory(tags) {
  const { natural, waterway, tourism, historic, leisure, amenity, boundary } = tags;
  if (waterway === 'waterfall' || natural === 'waterfall') return 'waterfall';
  if (natural === 'beach') return 'beach';
  if (tourism === 'museum' || tourism === 'gallery') return 'museum';
  if (amenity === 'place_of_worship') return 'temple_or_worship';
  if (boundary === 'national_park' || boundary === 'protected_area' || leisure === 'nature_reserve' || tourism === 'zoo' || tourism === 'aquarium') return 'wildlife';
  if (tourism === 'viewpoint' || natural === 'peak') return 'viewpoint';
  if (historic) return 'heritage';
  if (natural === 'water') return 'lake';
  if (leisure === 'park' || leisure === 'garden') return 'park';
  return 'attraction';
}

const WIKIDATA_KINDS = [
  [/water ?fall/, 'waterfall'], [/beach/, 'beach'], [/museum|art gallery/, 'museum'],
  [/temple|church|mosque|cathedral|basilica|synagogue|shrine|gurdwara|monastery|place of worship/, 'temple_or_worship'],
  [/national park|sanctuary|nature reserve|protected area|tiger reserve|\bzoo\b/, 'wildlife'],
  [/\bfort|palace|monument|archaeolog|heritage|lighthouse|castle|memorial|megalith|cave/, 'heritage'],
  [/lake|reservoir|backwater|lagoon/, 'lake'], [/\bdam\b/, 'attraction'],
  [/hill station|mountain|peak|\bhill\b|view ?point/, 'viewpoint'], [/\bpark\b|garden/, 'park'], [/tourist attraction/, 'attraction'],
];
export function wikidataCategory(kindLabels) {
  const text = kindLabels.join(' | ').toLowerCase();
  return WIKIDATA_KINDS.find(([pattern]) => pattern.test(text))?.[1] || null;
}

/** Even-odd rule over every outline segment, so the pieces of a boundary need no joining. */
export function insideOutline(point, ways) {
  let inside = false;
  for (const way of ways) {
    for (let i = 1; i < way.points.length; i++) {
      const [lat1, lon1] = way.points[i - 1];
      const [lat2, lon2] = way.points[i];
      if ((lat1 > point.lat) !== (lat2 > point.lat) && point.lon < lon1 + (point.lat - lat1) / (lat2 - lat1) * (lon2 - lon1)) inside = !inside;
    }
  }
  return inside;
}

/** Cuts a description at the end of a word and shows that it goes on. */
export function shorten(text, limit = 320) {
  if (text.length <= limit) return text;
  return text.slice(0, limit - 1).replace(/\s+\S*$/, '').replace(/[,;:(\[-]+$/, '') + '…';
}

export function priceFromTags(tags) {
  const charge = tags.charge || '';
  const amount = /(?:₹|\bRs\.?|\bINR)\s*(\d{1,5})|(\d{1,5})\s*(?:₹|\bINR\b|\bRs\b)/i.exec(charge);
  if (amount) return Number(amount[1] || amount[2]);
  return tags.fee === 'no' ? 0 : undefined;
}

const loose = name => name.toLowerCase().replace(/\b(water ?falls?|falls|view ?point|beach|temple|church|mosque|museum|fort|complex|project|the|sri|shri|st\.?|saint)\b/g, ' ').replace(/[^a-z0-9]+/g, '').replace(/(.)\1+/g, '$1').replace(/[iy]/g, 'i').replace(/h/g, '');
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** Two records for the same spot: the same Wikidata item, or near neighbours with the same name. */
export function samePlace(a, b) {
  if (a.wikidata && a.wikidata === b.wikidata) return true;
  const gap = metres(a, b);
  const plain = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const exact = plain(a.name) === plain(b.name);
  // A sanctuary or lake is recorded from points many kilometres apart; a church or temple name repeats between villages.
  const kinds = [a.category, b.category];
  const vague = kinds.includes('attraction');
  const large = kinds.some(kind => kind === 'wildlife' || kind === 'lake') && (vague || a.category === b.category);
  if (exact && gap <= (large ? 25000 : 1500)) return true;
  // A palace is often both heritage and museum; a plain "attraction" pin may sit beside a sight of the same name.
  const oneSite = gap <= 150 && kinds.every(kind => kind === 'heritage' || kind === 'museum');
  const nearEnough = oneSite || (a.category === b.category && gap <= 500) || (vague && gap <= 1500);
  if (!nearEnough) return false;
  const x = loose(a.name), y = loose(b.name);
  return x.length >= 4 && y.length >= 4 && distance(x, y) <= 1;
}

function main() {
  const here = fileURLToPath(new URL('./', import.meta.url));
  const read = name => JSON.parse(fs.readFileSync(here + name, 'utf8'));
  const osm = read('raw/osm-kerala.json');
  const { districts } = read('raw/osm-districts.json');
  const wikidata = read('raw/wikidata-kerala.json');
  const wikimedia = read('raw/wikimedia-kerala.json');
  const hand = read('kerala_places.enriched.json').places;
  const knownDuplicates = new Set(['osm_node_649308163', 'osm_node_1736716312', 'osm_node_1093529347']);
  const dropped = { unreliable: 0, noEnglishName: 0, junkName: 0, minor: 0, outsideKerala: 0, unknownKind: 0, duplicate: 0 };

  const districtOf = point => districts.find(district => insideOutline(point, district.ways))?.name.replace(/\s+district$/i, '');
  const towns = osm.towns.map(node => ({ name: tidy(node.tags['name:en'] || node.tags.name), kind: node.tags.place, lat: node.lat, lon: node.lon }))
    .filter(town => latin(town.name)).map(town => ({ ...town, district: districtOf(town) })).filter(town => town.district);
  const nearest = (point, kinds, limit) => {
    let best = null, gap = limit;
    for (const town of towns) {
      if (!kinds.includes(town.kind)) continue;
      const d = metres(point, town);
      if (d < gap) { best = town; gap = d; }
    }
    return best?.name;
  };

  function extras(id) {
    const entity = wikidata.entities[id];
    if (!entity) return {};
    const page = entity.enwiki ? wikimedia.pages[entity.enwiki] : undefined;
    const image = entity.image ? wikimedia.images[entity.image] : undefined;
    const usable = image && /^image\/(jpeg|png)$/.test(image.mime) && image.url && image.license;
    return {
      entity,
      popularity: page?.views || 0,
      description: page?.extract ? shorten(tidy(page.extract)) : undefined,
      article_url: page?.extract ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(entity.enwiki.replace(/ /g, '_')) : undefined,
      photo: usable ? { url: image.url, credit: image.credit.slice(0, 120) || 'Wikimedia Commons contributor', license: image.license, licenseUrl: /^https?:/.test(image.licenseUrl || '') ? image.licenseUrl.replace(/^http:/, 'https:') : image.sourceUrl, sourceUrl: image.sourceUrl } : undefined,
    };
  }

  const candidates = [];
  const add = record => {
    const district = districtOf(record);
    if (!district) { dropped.outsideKerala++; return; }
    candidates.push({ ...record, district, area_hint: nearest(record, ['city', 'town'], 8000) || nearest(record, ['village'], 6000) || district });
  };
  const linked = new Set();
  for (const element of osm.sights) {
    const tags = element.tags || {};
    if (knownDuplicates.has(`osm_${element.type}_${element.id}`)) { dropped.duplicate++; continue; }
    const lat = element.lat ?? element.center?.lat, lon = element.lon ?? element.center?.lon;
    const id = tags.wikidata?.split(';')[0];
    if (isUnreliable(tags)) { dropped.unreliable++; continue; }
    if (id) linked.add(id);
    const more = extras(id);
    const name = tidy([tags['name:en'], tags.name, more.entity?.label].find(latin));
    if (!name) { dropped.noEnglishName++; continue; }
    if (isJunkName(name)) { dropped.junkName++; continue; }
    const notable = !!(tags.wikidata || tags.wikipedia || tags.tourism);
    // Hills and check dams are listed by the hundred; only those someone marked as worth knowing are kept.
    if ((tags.natural === 'peak' || tags.waterway === 'dam') && !notable) { dropped.minor++; continue; }
    if (typeof lat !== 'number' || typeof lon !== 'number') { dropped.outsideKerala++; continue; }
    const category = osmCategory(tags);
    const { entity, ...rest } = more;
    add({
      id: `osm_${element.type}_${element.id}`, name, name_ml: tags['name:ml'] || (MALAYALAM.test(tags.name || '') ? tags.name : entity?.label_ml),
      region: 'kerala', category, lat: +lat.toFixed(6), lon: +lon.toFixed(6), source_url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      wikidata: id, tags: [category], entry_cost_inr: priceFromTags(tags), opening_hours: tags.opening_hours,
      website: tags.website || tags['contact:website'] || entity?.website, ...rest, popularity: rest.popularity || 0, detail: Object.keys(tags).length,
    });
  }
  // Notable sights that Wikidata knows and the map query did not return.
  for (const id of wikidata.sights) {
    if (linked.has(id)) continue;
    const { entity, ...rest } = extras(id);
    // Without a photo or an article there is too little to check the entry against.
    if (!entity || typeof entity.lat !== 'number' || !(rest.photo || rest.description)) { dropped.minor++; continue; }
    const name = tidy(entity.label);
    if (!latin(name)) { dropped.noEnglishName++; continue; }
    if (isJunkName(name)) { dropped.junkName++; continue; }
    const category = wikidataCategory(entity.kinds.map(kind => wikidata.kindNames[kind] || ''));
    if (!category) { dropped.unknownKind++; continue; }
    add({ id: `wikidata_${id}`, name, name_ml: entity.label_ml, region: 'kerala', category, lat: +entity.lat.toFixed(6), lon: +entity.lon.toFixed(6),
      source_url: `https://www.wikidata.org/wiki/${id}`, wikidata: id, tags: [category], website: entity.website, ...rest, popularity: rest.popularity || 0, detail: 0 });
  }

  // The richest record of each place is kept and takes any facts only its twins had.
  const richness = place => (place.photo ? 40 : 0) + (place.description ? 30 : 0) + (place.id.startsWith('osm_') ? 20 : 0) + Math.min(place.detail, 19);
  const places = [];
  for (const place of candidates.sort((a, b) => richness(b) - richness(a))) {
    const twin = places.find(other => samePlace(other, place));
    if (!twin) { places.push(place); continue; }
    dropped.duplicate++;
    if (twin.category === 'attraction' && place.category !== 'attraction') Object.assign(twin, { category: place.category, tags: place.tags });
    for (const [key, value] of Object.entries(place)) if (twin[key] === undefined || twin[key] === '') twin[key] = value;
    (twin.twins ||= []).push(place.id);
  }

  // Facts filled in by hand earlier win over the collected ones; visit time, season and tier there are estimates.
  let handKept = 0;
  for (const record of hand) {
    if (record.visit_minutes == null || knownDuplicates.has(record.id)) continue;
    let target = places.find(place => place.id === record.id || place.twins?.includes(record.id));
    const facts = {
      name: record.name, category: record.category, area_hint: record.area_hint, tags: record.tags, visit_minutes: record.visit_minutes,
      best_season: record.best_season, price_tier: record.price_tier, estimated: true,
      ...(record.entry_cost_inr == null ? {} : { entry_cost_inr: record.entry_cost_inr }),
      ...(record.closed_days?.length ? { closed_days: record.closed_days } : {}),
    };
    if (!target) {
      const district = districtOf(record);
      if (!district) continue;
      places.push(target = { id: record.id, region: 'kerala', lat: record.lat, lon: record.lon, source_url: record.osm, district, popularity: 0 });
    }
    // The app's bundled photos are filed under the original id.
    Object.assign(target, facts, { id: record.id, source_url: record.osm });
    // Where the named town is known, it settles the district better than a pin beside a boundary river.
    target.district = towns.find(town => town.name === record.area_hint)?.district || target.district;
    handKept++;
  }
  for (const place of places) { delete place.detail; delete place.twins; }
  places.sort((a, b) => Number(!!b.estimated) - Number(!!a.estimated) || b.popularity - a.popularity || Number(!!b.photo) - Number(!!a.photo) || a.name.localeCompare(b.name));

  const catalog = {
    region: 'kerala', schema_version: 2, generated_at: new Date().toISOString(),
    attribution: 'Places: OpenStreetMap contributors (ODbL) and Wikidata (CC0). Descriptions: Wikipedia (CC BY-SA 4.0). Photos: Wikimedia Commons, licence per photo.',
    towns: towns.map(({ name, kind, lat, lon, district }) => ({ name, kind, lat, lon, district })),
    places,
  };
  fs.writeFileSync(here + 'kerala_places.catalog.json', JSON.stringify(catalog));
  const have = key => places.filter(place => place[key] !== undefined && place[key] !== '').length;
  const tally = key => Object.entries(places.reduce((all, place) => ({ ...all, [place[key]]: (all[place[key]] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  console.log('places', places.length, 'hand-filled', handKept, 'towns', towns.length);
  console.log('left out', JSON.stringify(dropped));
  console.log('with photo', have('photo'), '| description', have('description'), '| Malayalam name', have('name_ml'), '| fee', have('entry_cost_inr'), '| hours', have('opening_hours'), '| visit time', have('visit_minutes'));
  console.log('by category', JSON.stringify(tally('category')));
  console.log('by district', JSON.stringify(tally('district')));
  console.log('file size', (fs.statSync(here + 'kerala_places.catalog.json').size / 1e6).toFixed(2), 'MB');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
