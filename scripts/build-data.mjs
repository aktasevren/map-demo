// scripts/build-data.mjs
// Her site .osm dosyasını parse eder, merkezi origin alır, daireye kırpar,
// temizler ve public/data/site-<id>.json + sites.json üretir.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { SITES, RADIUS_M } from './osm/sites.config.js';
import { parseOsm } from './osm/parse.js';
import { makeProjector } from './osm/geo.js';
import { extractBuildings } from './osm/buildings.js';
import { extractRoads } from './osm/roads.js';
import { extractAreas } from './osm/areas.js';
import { extractProps, scatterTrees } from './osm/props.js';
import { attachRoadHeights } from './osm/elevation.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/data');
mkdirSync(outDir, { recursive: true });

const index = [];

for (const site of SITES) {
  const inPath = resolve(root, `data/site-${site.id}.osm`);
  if (!existsSync(inPath)) {
    console.warn(`! ${inPath} yok — önce \`npm run fetch\`. Atlanıyor.`);
    continue;
  }
  const doc = parseOsm(readFileSync(inPath, 'utf8'));
  const project = makeProjector({ lat: site.lat, lon: site.lon }); // merkez = (0,0)

  const buildings = extractBuildings(doc, project, RADIUS_M);
  const roads = extractRoads(doc, project, RADIUS_M);
  attachRoadHeights(roads); // köprü/tünel kotları + rampalar
  const areas = extractAreas(doc, project, RADIUS_M);
  const props = extractProps(doc, project, RADIUS_M).concat(scatterTrees(areas));

  const counts = {
    buildings: buildings.length, roads: roads.length,
    areas: areas.length, props: props.length,
  };

  const out = {
    meta: { id: site.id, name: site.name, owner: site.owner, center: { lat: site.lat, lon: site.lon }, radius: RADIUS_M, counts },
    buildings, roads, areas, props,
  };
  const outPath = resolve(outDir, `site-${site.id}.json`);
  writeFileSync(outPath, JSON.stringify(out));
  console.log(`✓ ${site.name}:`, counts);
  index.push({ id: site.id, name: site.name, center: out.meta.center, radius: RADIUS_M, counts });
}

writeFileSync(resolve(outDir, 'sites.json'), JSON.stringify(index, null, 2));
console.log('İndeks yazıldı: public/data/sites.json');
