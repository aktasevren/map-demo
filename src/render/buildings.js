// src/render/buildings.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDING_COLORS, FALLBACK_BUILDING, ROOF_COLOR } from './palette.js';
import { loadPBR, repeated, pbrMaterial } from './textures.js';

const FLOOR_H = 3;

function shapeFromOutline(outline) {
  const shape = new THREE.Shape();
  shape.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) shape.lineTo(outline[i][0], outline[i][1]);
  return shape;
}

// mergeGeometries aynı attribute setini ister: position+normal+uv'ye indirge.
function normalize(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position.clone());
  out.setAttribute('normal', g.attributes.normal.clone());
  if (g.attributes.uv) out.setAttribute('uv', g.attributes.uv.clone());
  else out.setAttribute('uv', new THREE.Float32BufferAttribute(
    new Float32Array((g.attributes.position.count) * 2), 2));
  return out;
}

export async function buildBuildings(buildings) {
  const group = new THREE.Group();
  const byColor = new Map();
  const roofGeos = [];

  for (const b of buildings) {
    if (b.outline.length < 3) continue;
    const color = BUILDING_COLORS[b.category] ?? FALLBACK_BUILDING;
    const height = Math.max(3, b.levels * FLOOR_H);
    const shape = shapeFromOutline(b.outline);

    // Duvarlar (cephe).
    const wall = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    wall.rotateX(Math.PI / 2);
    wall.translate(0, height, 0);
    if (!byColor.has(color)) byColor.set(color, []);
    byColor.get(color).push(normalize(wall));

    // Düz çatı kapağı.
    const roof = new THREE.ShapeGeometry(shape);
    roof.rotateX(Math.PI / 2);
    roof.translate(0, height + 0.05, 0);
    roofGeos.push(normalize(roof));
  }

  const facade = await loadPBR('facade');
  for (const [color, geos] of byColor) {
    const merged = mergeGeometries(geos, false);
    const set = repeated(facade, 1 / 4, 1 / FLOOR_H); // 4m yatay, kat başına 1 dikey tekrar
    const mat = pbrMaterial(set, { color, roughness: 0.85 });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
  }

  if (roofGeos.length) {
    const roofTex = await loadPBR('roof');
    const set = repeated(roofTex, 1 / 6, 1 / 6);
    const mat = pbrMaterial(set, { color: ROOF_COLOR, roughness: 0.9, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(mergeGeometries(roofGeos, false), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
