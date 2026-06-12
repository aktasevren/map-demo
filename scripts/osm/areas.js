// scripts/osm/areas.js
// OSM tag → izometrik alan türü eşlemesi.
import { clipPolygonCircle } from './clip.js';

const RULES = [
  (t) => t.leisure === 'park' && 'park',
  (t) => t.leisure === 'playground' && 'playground',
  (t) => t.leisure === 'pitch' && 'pitch',
  (t) => t.leisure === 'garden' && 'grass',
  (t) => t.leisure === 'common' && 'grass',
  (t) => (t.leisure === 'swimming_pool' || t.natural === 'water' || t.water) && 'water',
  (t) => t.landuse === 'grass' && 'grass',
  (t) => t.landuse === 'recreation_ground' && 'grass',
  (t) => t.landuse === 'forest' && 'forest',
  (t) => t.natural === 'scrub' && 'scrub',
  (t) => t.natural === 'wood' && 'forest',
  (t) => t.amenity === 'parking' && 'parking',
  (t) => t.landuse === 'commercial' && 'commercial',
  (t) => t.landuse === 'residential' && 'residential',
  (t) => t.landuse === 'industrial' && 'industrial',
  (t) => t.landuse === 'cemetery' && 'grass',
  (t) => t.place === 'square' && 'square',
  (t) => t.highway === 'pedestrian' && t.area === 'yes' && 'square',
];

function areaType(tags) {
  for (const rule of RULES) {
    const v = rule(tags);
    if (v) return v;
  }
  return null;
}

function ringFromRefs(refs, nodes, project) {
  const pts = [];
  for (const ref of refs) {
    const n = nodes.get(ref);
    if (!n) return null;
    pts.push(project(n.lat, n.lon));
  }
  if (pts.length > 1) {
    const a = pts[0], b = pts[pts.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) pts.pop();
  }
  return pts;
}

export function extractAreas(doc, project, radius) {
  const out = [];
  for (const w of doc.ways) {
    const type = areaType(w.tags);
    if (!type) continue;
    let outline = ringFromRefs(w.refs, doc.nodes, project);
    if (!outline || outline.length < 3) continue;
    outline = clipPolygonCircle(outline, radius);
    if (outline.length < 3) continue;
    out.push({ id: w.id, type, outline });
  }
  return out;
}
