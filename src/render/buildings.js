// src/render/buildings.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES, themeIndexFor, makeFacadeTexture } from './facades.js';

const FLOOR_H = 3;
const TILE = 6; // cephe dokusu tekrar metresi (pencere ölçeği)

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
  else out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return out;
}

export async function buildBuildings(buildings) {
  const group = new THREE.Group();
  const wallsByTheme = new Map();
  const roofsByTheme = new Map();

  for (const b of buildings) {
    if (b.outline.length < 3 || b._hero) continue; // hero ev ayrı 3D modelle çizilir
    const ti = themeIndexFor(b);
    const height = Math.max(3, b.levels * FLOOR_H);
    const shape = shapeFromOutline(b.outline);

    const wall = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    wall.rotateX(Math.PI / 2);
    wall.translate(0, height, 0);
    if (!wallsByTheme.has(ti)) wallsByTheme.set(ti, []);
    wallsByTheme.get(ti).push(normalize(wall));

    const roof = new THREE.ShapeGeometry(shape);
    roof.rotateX(Math.PI / 2);
    roof.translate(0, height + 0.05, 0);
    if (!roofsByTheme.has(ti)) roofsByTheme.set(ti, []);
    roofsByTheme.get(ti).push(normalize(roof));
  }

  // Duvarlar — tema başına renkli pencere dokusu (cache'i korumak için klonla).
  for (const [ti, geos] of wallsByTheme) {
    const tex = makeFacadeTexture(ti).clone();
    tex.needsUpdate = true;
    tex.repeat.set(1 / TILE, 1 / TILE);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0 });
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Çatılar — tema başına canlı düz renk.
  for (const [ti, geos] of roofsByTheme) {
    const mat = new THREE.MeshStandardMaterial({
      color: THEMES[ti].roof, roughness: 0.72, side: THREE.DoubleSide, flatShading: true,
    });
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
