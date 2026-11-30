// Downloads the open records for Kerala into data/raw/. Run:  node data/fetch_open_data.mjs [osm|districts|wikidata|wikimedia]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const raw = fileURLToPath(new URL('./raw/', import.meta.url));
fs.mkdirSync(raw, { recursive: true });
const AGENT = 'kerala-places-import/1.0';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const read = name => JSON.parse(fs.readFileSync(raw + name, 'utf8'));
const save = (name, data) => {
  fs.writeFileSync(raw + name, JSON.stringify(data));
  console.log('saved', name, (fs.statSync(raw + name).size / 1e6).toFixed(2), 'MB');
};

async function request(url, options = {}, attempts = 6) {
  let last = '';
  for (let attempt = 0; attempt < attempts; attempt++) {
    const target = Array.isArray(url) ? url[attempt % url.length] : url;
    try {
      const response = await fetch(target, { ...options, headers: { 'User-Agent': AGENT, ...options.headers }, signal: AbortSignal.timeout(200000) });
      if (response.ok) {
        const text = await response.text();
        if (text.startsWith('{')) return JSON.parse(text);
        last = 'not JSON';
      } else last = 'HTTP ' + response.status;
    } catch (error) { last = error.message; }
    console.log('  retrying:', last);
    await wait(8000 + attempt * 7000);
  }
  throw new Error('Download failed: ' + last);
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function overpass(query) {
  const body = await request(OVERPASS, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(query) });
  if (body.remark && /error|timed out/i.test(body.remark)) throw new Error('Overpass: ' + body.remark);
  return body;
}
const KERALA = 'area["ISO3166-2"="IN-KL"]->.k;';

const steps = {
  // Sights of every kind (points, areas and relations), then the towns used to name each place's area.
  // The public servers are often busy, so each small question is kept as soon as it is answered.
  async osm() {
    const questions = {
      tourism: 'nwr["tourism"~"^(attraction|viewpoint|museum|gallery|theme_park|zoo|aquarium)$"]["name"](area.k);',
      historic: 'nwr["historic"~"^(fort|castle|ruins|archaeological_site|monument|palace)$"]["name"](area.k);',
      nature: 'nwr["natural"~"^(beach|waterfall|peak|cave_entrance)$"]["name"](area.k);',
      water: 'nwr["waterway"~"^(waterfall|dam)$"]["name"](area.k);nwr["natural"="water"]["name"]["wikidata"](area.k);',
      protected: 'nwr["boundary"~"^(national_park|protected_area)$"]["name"](area.k);nwr["leisure"="nature_reserve"]["name"](area.k);',
      parks: 'nwr["leisure"~"^(park|garden|water_park)$"]["name"]["wikidata"](area.k);nwr["leisure"~"^(park|garden|water_park)$"]["name"]["tourism"](area.k);',
      worship: 'nwr["amenity"="place_of_worship"]["name"]["wikidata"](area.k);',
      worshipTourism: 'nwr["amenity"="place_of_worship"]["name"]["tourism"](area.k);',
      towns: 'node["place"~"^(city|town|village)$"]["name"](area.k);',
    };
    fs.mkdirSync(raw + 'parts', { recursive: true });
    for (const [key, body] of Object.entries(questions)) {
      const part = `parts/osm-${key}.json`;
      if (fs.existsSync(raw + part)) continue;
      const answer = await overpass(`[out:json][timeout:150];${KERALA}(${body});out center;`);
      save(part, answer.elements);
      console.log(key, answer.elements.length);
      await wait(4000);
    }
    const all = new Map();
    for (const key of Object.keys(questions).filter(key => key !== 'towns')) {
      for (const element of read(`parts/osm-${key}.json`)) all.set(element.type + element.id, element);
    }
    const towns = read('parts/osm-towns.json');
    save('osm-kerala.json', { fetched_at: new Date().toISOString(), source: 'OpenStreetMap contributors (ODbL) via Overpass', sights: [...all.values()], towns });
    console.log('sights', all.size, 'towns', towns.length);
  },
  async districts() {
    const result = await overpass(`[out:json][timeout:180];${KERALA}rel["boundary"="administrative"]["admin_level"="5"](area.k);out geom;`);
    // Only the outline points are needed to tell which district a place is in.
    const districts = result.elements.map(element => ({
      name: element.tags['name:en'] || element.tags.name,
      ways: element.members.filter(member => member.type === 'way' && member.geometry && member.role !== 'subarea')
        .map(member => ({ role: member.role, points: member.geometry.map(point => [+point.lat.toFixed(5), +point.lon.toFixed(5)]) })),
    }));
    save('osm-districts.json', { fetched_at: new Date().toISOString(), districts });
    console.log('districts', districts.map(district => district.name).join(', '));
  },
  // Wikidata: items already linked from the map, plus notable Kerala sights the map does not link.
  async wikidata() {
    const linked = read('osm-kerala.json').sights.map(element => element.tags?.wikidata?.split(';')[0]).filter(id => /^Q\d+$/.test(id || ''));
    const kinds = 'wd:Q34038 wd:Q40080 wd:Q33506 wd:Q57821 wd:Q44539 wd:Q842402 wd:Q16970 wd:Q32815 wd:Q46169 wd:Q20268444 wd:Q12323 wd:Q23397 wd:Q16560 wd:Q570116 wd:Q1137365';
    const query = `SELECT DISTINCT ?item WHERE { VALUES ?kind { ${kinds} } ?item wdt:P31/wdt:P279* ?kind ; wdt:P131* wd:Q1186 . }`;
    const found = await request('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query), { headers: { Accept: 'application/sparql-results+json' } });
    const sights = found.results.bindings.map(row => row.item.value.split('/').pop());
    const ids = [...new Set([...linked, ...sights])];
    console.log('linked from map', linked.length, 'found as sights', sights.length, 'together', ids.length);
    const entities = {};
    const kindsSeen = new Set();
    for (let i = 0; i < ids.length; i += 50) {
      const body = await request('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', format: 'json', ids: ids.slice(i, i + 50).join('|'), props: 'labels|descriptions|claims|sitelinks', languages: 'en|ml', sitefilter: 'enwiki' }));
      for (const [id, entity] of Object.entries(body.entities || {})) {
        const values = property => (entity.claims?.[property] || []).filter(claim => claim.rank !== 'deprecated').map(claim => claim.mainsnak?.datavalue?.value).filter(Boolean);
        const kind = values('P31').map(value => value.id);
        kind.forEach(value => kindsSeen.add(value));
        const point = values('P625')[0];
        entities[id] = {
          label: entity.labels?.en?.value, label_ml: entity.labels?.ml?.value, description: entity.descriptions?.en?.value,
          lat: point?.latitude, lon: point?.longitude, image: values('P18')[0], kinds: kind, website: values('P856')[0],
          enwiki: entity.sitelinks?.enwiki?.title,
        };
      }
      await wait(400);
    }
    const kindNames = {};
    const all = [...kindsSeen];
    for (let i = 0; i < all.length; i += 50) {
      const body = await request('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', format: 'json', ids: all.slice(i, i + 50).join('|'), props: 'labels', languages: 'en' }));
      for (const [id, entity] of Object.entries(body.entities || {})) kindNames[id] = entity.labels?.en?.value || '';
      await wait(400);
    }
    save('wikidata-kerala.json', { fetched_at: new Date().toISOString(), source: 'Wikidata (CC0)', sights, kindNames, entities });
  },
  // Short descriptions and reading figures from Wikipedia; photo credits from Wikimedia Commons.
  async wikimedia() {
    const entities = Object.values(read('wikidata-kerala.json').entities);
    const titles = [...new Set(entities.map(entity => entity.enwiki).filter(Boolean))];
    // Wikipedia and Commons slow a busy client down, so progress is kept and a rerun carries on from it.
    const partial = 'parts/wikimedia-partial.json';
    fs.mkdirSync(raw + 'parts', { recursive: true });
    const done = fs.existsSync(raw + partial) ? read(partial) : { pages: {}, images: {}, titles: 0, files: 0 };
    const pages = done.pages;
    const keep = () => fs.writeFileSync(raw + partial, JSON.stringify(done));
    console.log('articles to read', titles.length, 'from', done.titles);
    for (let i = done.titles; i < titles.length; i += 20) {
      let next = {};
      do {
        const body = await request('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: titles.slice(i, i + 20).join('|'), prop: 'extracts|pageviews', exintro: '1', explaintext: '1', exsentences: '2', exlimit: '20', pvipdays: '60', ...next }));
        for (const page of body.query?.pages || []) {
          const entry = pages[page.title] ||= { views: 0 };
          if (page.extract) entry.extract = page.extract;
          if (page.pageviews) entry.views = Object.values(page.pageviews).reduce((sum, value) => sum + (value || 0), 0);
        }
        next = body.continue || null;
        await wait(1200);
      } while (next);
      done.titles = i + 20; keep();
      console.log('articles', Math.min(done.titles, titles.length));
    }
    const files = [...new Set(entities.map(entity => entity.image).filter(Boolean))];
    const images = done.images;
    console.log('photos to look up', files.length, 'from', done.files);
    for (let i = done.files; i < files.length; i += 50) {
      const body = await request('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: files.slice(i, i + 50).map(file => 'File:' + file).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl' }));
      const renamed = Object.fromEntries((body.query?.normalized || []).map(item => [item.to, item.from]));
      for (const page of body.query?.pages || []) {
        const info = page.imageinfo?.[0];
        if (!info) continue;
        const plain = value => (value || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
        images[(renamed[page.title] || page.title).replace(/^File:/, '')] = {
          url: info.thumburl, mime: info.mime, credit: plain(info.extmetadata?.Artist?.value), license: plain(info.extmetadata?.LicenseShortName?.value),
          licenseUrl: info.extmetadata?.LicenseUrl?.value, sourceUrl: info.descriptionurl,
        };
      }
      done.files = i + 50; keep();
      console.log('photos', Math.min(done.files, files.length));
      await wait(1500);
    }
    save('wikimedia-kerala.json', { fetched_at: new Date().toISOString(), source: 'Wikipedia (CC BY-SA 4.0) and Wikimedia Commons (licence per file)', pages, images });
    console.log('articles', Object.keys(pages).length, 'photos', Object.keys(images).length);
  },
};

const wanted = process.argv.slice(2);
for (const name of wanted.length ? wanted : Object.keys(steps)) {
  console.log('== ' + name);
  await steps[name]();
  await wait(3000);
}
