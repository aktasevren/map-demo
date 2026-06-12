// src/render/areas.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AREA_COLORS } from './palette.js';
import { loadPBR, repeated, pbrMaterial } from './textures.js';

// ShapeGeometry UV'leri = shape koordinatları (metre) → repeat=1/tile ile dünyada tile'lanır.
const TILE = 8;

// Tür → kullanılacak doku adı (yoksa düz renge düşülür).
const AREA_TEX = {
  park: 'grass', grass: 'grass', forest: 'grass', scrub: 'grass',
  playground: 'grass', pitch: 'grass',
  parking: 'concrete', square: 'concrete',
};

function shapeGeo(outline) {
  const shape = new THREE.Shape();
  shape.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) shape.lineTo(outline[i][0], outline[i][1]);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(Math.PI / 2); // XY → XZ zemin
  return geo;
}

export async function buildAreas(areas) {
  const group = new THREE.Group();
  const byType = new Map();

  for (const a of areas) {
    if (a.outline.length < 3 || AREA_COLORS[a.type] === undefined) continue;
    if (!byType.has(a.type)) byType.set(a.type, []);
    byType.get(a.type).push(shapeGeo(a.outline));
  }

  // Doku setlerini bir kez yükle.
  const texNames = [...new Set(Object.values(AREA_TEX))];
  const sets = Object.fromEntries(await Promise.all(texNames.map(async (n) => [n, await loadPBR(n)])));

  let y = 0.03;
  for (const [type, geos] of byType) {
    const merged = mergeGeometries(geos, false);
    const color = AREA_COLORS[type];
    const texName = AREA_TEX[type];
    const set = texName ? repeated(sets[texName], 1 / TILE, 1 / TILE) : {};
    const mat = pbrMaterial(set, {
      color, roughness: type === 'water' ? 0.4 : 1,
      side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    if (type === 'water') mat.metalness = 0.15;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.position.y = y; y += 0.012;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
