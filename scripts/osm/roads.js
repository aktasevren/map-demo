// scripts/osm/roads.js
import { roadDefaults, ROAD_CLASSES, LANE_WIDTH } from './config.js';
import { clipPolylineCircle } from './clip.js';

function pathFromRefs(refs, nodes, project) {
  const pts = [];
  for (const ref of refs) {
    const n = nodes.get(ref);
    if (!n) return null;
    pts.push(project(n.lat, n.lon));
  }
  return pts;
}

function computeWidth(tags, cls) {
  const lanesTag = parseInt(tags.lanes, 10);
  const hasLanes = Number.isFinite(lanesTag) && lanesTag > 0;
  const base = hasLanes ? lanesTag * LANE_WIDTH : roadDefaults(cls).width;
  const w = parseFloat(tags.width);
  // Açık `width` yalnızca şeride göre makulse (≤2×) kullanılır; OSM'de bazı
  // yollarda width tüm koridoru/ROW'u gösterir → binalara taşar. Sınır 30 m.
  if (Number.isFinite(w) && w > 0 && w <= base * 2) return Math.min(w, 30);
  return Math.min(base, 30);
}

function normalizeSidewalk(v) {
  if (v === 'both' || v === 'left' || v === 'right') return v;
  return 'none';
}

export function extractRoads(doc, project, radius) {
  const out = [];
  for (const w of doc.ways) {
    const cls = w.tags.highway;
    if (!cls || !ROAD_CLASSES.has(cls)) continue;
    if (w.refs.length < 2) continue;
    const full = pathFromRefs(w.refs, doc.nodes, project);
    if (!full) continue;

    const lanesTag = parseInt(w.tags.lanes, 10);
    const lanes = Number.isFinite(lanesTag) && lanesTag > 0 ? lanesTag : roadDefaults(cls).lanes;
    const width = computeWidth(w.tags, cls);
    const surface = w.tags.surface || 'asphalt';
    const oneway = w.tags.oneway === 'yes' || w.tags.oneway === 'true' || w.tags.oneway === '1';
    const sidewalk = normalizeSidewalk(w.tags.sidewalk);
    const layer = parseInt(w.tags.layer, 10) || 0;
    const bridge = (w.tags.bridge && w.tags.bridge !== 'no') || layer > 0;
    const tunnel = (w.tags.tunnel && w.tags.tunnel !== 'no') || layer < 0;

    // Daireye kırp → kopuk parçaların her biri ayrı yol kaydı olur.
    for (const path of clipPolylineCircle(full, radius)) {
      if (path.length < 2) continue;
      out.push({ id: w.id, class: cls, lanes, width, surface, oneway, sidewalk, path, layer, bridge: !!bridge, tunnel: !!tunnel });
    }
  }
  return out;
}
