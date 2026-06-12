// scripts/osm/buildings.js
import { buildingLevels } from './config.js';
import { clipPolygonCircle } from './clip.js';

// Way ref listesini projekteli [x,z] noktalarına çevirir, kapanış düğümünü atar.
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

function distinctCount(pts) {
  const seen = new Set(pts.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`));
  return seen.size;
}

export function extractBuildings(doc, project, radius) {
  const out = [];
  for (const w of doc.ways) {
    const cat = w.tags.building;
    if (!cat || cat === 'no') continue;
    let outline = ringFromRefs(w.refs, doc.nodes, project);
    if (!outline || distinctCount(outline) < 3) continue;
    outline = clipPolygonCircle(outline, radius); // daireye kırp
    if (outline.length < 3) continue;
    out.push({
      id: w.id,
      category: cat,
      levels: buildingLevels(cat, w.tags['building:levels']),
      outline,
    });
  }
  return out;
}
