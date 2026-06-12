// scripts/osm/parse.js
import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  isArray: (name) => name === 'node' || name === 'way' || name === 'relation' ||
                     name === 'nd' || name === 'tag' || name === 'member',
});

function tagsOf(el) {
  const out = {};
  for (const t of el.tag || []) out[t.k] = t.v;
  return out;
}

// OSM XML → { nodes:Map<id,{lat,lon,tags}>, ways:[{id,refs,tags}], relations:[...] }
export function parseOsm(xml) {
  const root = parser.parse(xml).osm;

  const nodes = new Map();
  for (const n of root.node || []) {
    nodes.set(Number(n.id), {
      id: Number(n.id),
      lat: parseFloat(n.lat),
      lon: parseFloat(n.lon),
      tags: tagsOf(n),
    });
  }

  const ways = (root.way || []).map((w) => ({
    id: Number(w.id),
    refs: (w.nd || []).map((nd) => Number(nd.ref)),
    tags: tagsOf(w),
  }));

  const relations = (root.relation || []).map((r) => ({
    id: Number(r.id),
    members: (r.member || []).map((m) => ({
      type: m.type, ref: Number(m.ref), role: m.role || '',
    })),
    tags: tagsOf(r),
  }));

  return { nodes, ways, relations };
}
