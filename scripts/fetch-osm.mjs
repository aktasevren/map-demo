// scripts/fetch-osm.mjs
// Her site merkezinin etrafında RADIUS_M yarıçapındaki OSM verisini Overpass'tan
// çeker ve data/site-<id>.osm olarak yazar. around:R daireyi tam yakalar.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { SITES, RADIUS_M } from './osm/sites.config.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'data');
mkdirSync(outDir, { recursive: true });

// Birden çok ayna; biri rate-limit/timeout verirse sıradakine geç.
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

function queryFor(site) {
  return `[out:xml][timeout:180];
( nwr(around:${RADIUS_M},${site.lat},${site.lon}); );
(._;>;);
out body qt;`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchOverpass(query) {
  let lastErr;
  for (const url of ENDPOINTS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        // Overpass `data=` form-encoding ister (ham gövde bazı sunucularda 406 verir).
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} @ ${url}`);
        const xml = await res.text();
        if (!xml.includes('<osm')) throw new Error(`geçersiz yanıt @ ${url}`);
        return xml;
      } catch (err) {
        lastErr = err;
        console.warn(`  ! ${err.message} (deneme ${attempt})`);
        await sleep(2000 * attempt);
      }
    }
  }
  throw lastErr;
}

for (const site of SITES) {
  console.log(`Çekiliyor: ${site.name} (${site.lat}, ${site.lon}) r=${RADIUS_M}m`);
  const xml = await fetchOverpass(queryFor(site));
  const out = resolve(outDir, `site-${site.id}.osm`);
  writeFileSync(out, xml);
  console.log(`  → ${out} (${(xml.length / 1024).toFixed(0)} KB)`);
  await sleep(1500); // Overpass'a nazik ol
}
console.log('Tüm siteler indirildi.');
