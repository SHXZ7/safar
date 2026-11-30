// Run from the repository root after reviewing commons-search.json image matches.
import { readFile, writeFile } from 'node:fs/promises';

const search = JSON.parse(await readFile('frontend/assets/destinations/commons-search.json', 'utf8'));
const selected = { osm_node_289607576: 1, osm_node_2013145760: 1 };
const credits = [];
for (const place of search) {
  const image = place.items[selected[place.id] || 0];
  if (!image?.url || !/^(CC BY|Public domain)/.test(image.license || '')) throw new Error('Review missing image license: ' + place.id);
  const response = await fetch(image.url, { headers: { 'User-Agent': 'SafarPrototype/1.0 (local development)' }, signal: AbortSignal.timeout(20000) });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Image download failed for ' + place.id);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > 2_000_000) throw new Error('Image too large: ' + place.id);
  const filename = `${place.id}.jpg`;
  await writeFile('frontend/assets/destinations/' + filename, buffer);
  credits.push({ id: place.id, filename, title: image.title.replace(/^File:/, ''), credit: image.credit,
    license: image.license, licenseUrl: image.licenseUrl || image.source, sourceUrl: image.source });
}
await writeFile('frontend/assets/destinations/credits.json', JSON.stringify(credits, null, 2));
await writeFile('frontend/assets/destinations/ATTRIBUTION.md', '# Destination image credits\n\nImages are bundled unmodified; the interface crops their display.\n\n' + credits.map(image =>
  `- ${image.filename}: ${image.title} — ${image.credit}, ${image.license}. Source: ${image.sourceUrl}. License: ${image.licenseUrl}`
).join('\n') + '\n');
const entries = credits.map(image => `  ${JSON.stringify(image.id)}: { source: require('../../assets/destinations/${image.filename}'), ...${JSON.stringify(image)} },`).join('\n');
await writeFile('frontend/src/constants/destination-images.ts', `import type { ImageSourcePropType } from 'react-native';\n\nexport const DESTINATION_IMAGES: Record<string, { source: ImageSourcePropType; title: string; credit: string; license: string; licenseUrl: string; sourceUrl: string }> = {\n${entries}\n};\n`);
console.log(JSON.stringify({ bundledPhotos: credits.length, credits: 'frontend/assets/destinations/ATTRIBUTION.md' }));
