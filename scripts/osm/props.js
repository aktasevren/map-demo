// scripts/osm/props.js
import { insideCircle } from './clip.js';

// Nokta aksesuarlar: sokak lambası, otobüs durağı, ağaç (point), bank, çöp kutusu.
export function extractProps(doc, project, radius) {
  const out = [];
  for (const n of doc.nodes.values()) {
    const t = n.tags;
    if (!t || Object.keys(t).length === 0) continue;
    const pos = project(n.lat, n.lon);
    if (!insideCircle(pos, radius)) continue;
    if (t.highway === 'street_lamp') out.push({ type: 'lamp', pos });
    else if (t.highway === 'bus_stop' || t.public_transport === 'platform') out.push({ type: 'bus_stop', pos });
    else if (t.natural === 'tree') out.push({ type: 'tree', pos, scale: 1 });
    else if (t.amenity === 'bench') out.push({ type: 'bench', pos });
  }
  return out;
}

// Deterministik mulberry32 PRNG — build tekrar üretilebilir olsun.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bbox(outline) {
  let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity;
  for (const [x, z] of outline) {
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  return { minx, minz, maxx, maxz };
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const TREE_AREAS = new Set(['forest', 'park', 'scrub', 'grass']);
const DENSITY = { forest: 1 / 120, park: 1 / 300, scrub: 1 / 220, grass: 1 / 500 }; // ağaç / m²

// Yeşil alanlara deterministik ağaç serpiştir (alanlar zaten daireye kırpılmış).
export function scatterTrees(areas) {
  const rng = mulberry32(1337);
  const out = [];
  for (const a of areas) {
    if (!TREE_AREAS.has(a.type)) continue;
    const { minx, minz, maxx, maxz } = bbox(a.outline);
    const areaM2 = (maxx - minx) * (maxz - minz);
    const target = Math.min(200, Math.floor(areaM2 * (DENSITY[a.type] || 0)));
    let placed = 0, attempts = 0;
    while (placed < target && attempts < target * 8) {
      attempts++;
      const x = minx + rng() * (maxx - minx);
      const z = minz + rng() * (maxz - minz);
      if (pointInPoly(x, z, a.outline)) {
        out.push({ type: 'tree', pos: [x, z], scale: 0.8 + rng() * 0.5 });
        placed++;
      }
    }
  }
  return out;
}
