// src/render/roads.js
// Yollar kot-duyarlı: her vertex'in yüksekliği (r.heights) köprülerde yükselir,
// tünel/alt geçitte alçalır. Şerit/şerit-çizgisi/kaldırım bu kotu izler; köprü
// altına ayaklar konur; tüneller hafif şeffaf.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_SURFACE_COLORS, ROAD_FALLBACK } from './palette.js';
import { loadPBR, repeated, pbrMaterial } from './textures.js';

const BASE_Y = 0.34;
const TILE = 6;            // asfalt dokusu tekrar metresi
const MARK_DASH = 4, MARK_GAP = 4, MARK_HALFW = 0.16;
const MARK_LANE = 0xf2f2f2, MARK_CENTER = 0xf2c84a;

const heightsOf = (r) => r.heights || r.path.map(() => BASE_Y);

// Polyline'ı normaline göre yana kaydır (xz; kot ayrı taşınır).
function offsetPath(path, offset) {
  const out = [];
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i];
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    out.push([x - dz * offset, z + dx * offset]);
  }
  return out;
}

// Yol şeridi + UV; ys = vertex kotları (path ile hizalı).
function ribbon(path, width, ys) {
  if (path.length < 2) return null;
  const hw = width / 2;
  const left = [], right = [];
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i];
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    const nx = -dz, nz = dx;
    left.push([x + nx * hw, z + nz * hw]);
    right.push([x - nx * hw, z - nz * hw]);
  }
  const vlen = [0];
  for (let i = 1; i < path.length; i++) vlen.push(vlen[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));

  const pos = [], uv = [];
  const uMax = width / TILE;
  for (let i = 0; i < path.length - 1; i++) {
    const l0 = left[i], l1 = left[i + 1], r0 = right[i], r1 = right[i + 1];
    const y0 = ys[i], y1 = ys[i + 1];
    const v0 = vlen[i] / TILE, v1 = vlen[i + 1] / TILE;
    pos.push(l0[0], y0, l0[1], r0[0], y0, r0[1], r1[0], y1, r1[1]);
    uv.push(0, v0, uMax, v0, uMax, v1);
    pos.push(l0[0], y0, l0[1], r1[0], y1, r1[1], l1[0], y1, l1[1]);
    uv.push(0, v0, uMax, v1, 0, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Kesik şerit çizgisi; ys = kotlar, segment içinde lineer interpolasyon.
function dashedRibbon(path, halfW, ys) {
  const pos = [];
  let acc = 0, drawing = true;
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen === 0) continue;
    const ux = (x1 - x0) / segLen, uz = (z1 - z0) / segLen;
    const nx = -uz, nz = ux;
    const y0 = ys[i], y1 = ys[i + 1];
    let t = 0;
    while (t < segLen) {
      const need = (drawing ? MARK_DASH : MARK_GAP) - acc;
      const step = Math.min(need, segLen - t);
      if (drawing) {
        const ya = y0 + (y1 - y0) * (t / segLen), yb = y0 + (y1 - y0) * ((t + step) / segLen);
        const ax = x0 + ux * t, az = z0 + uz * t;
        const bx = x0 + ux * (t + step), bz = z0 + uz * (t + step);
        const l0 = [ax + nx * halfW, az + nz * halfW], r0 = [ax - nx * halfW, az - nz * halfW];
        const l1 = [bx + nx * halfW, bz + nz * halfW], r1 = [bx - nx * halfW, bz - nz * halfW];
        pos.push(l0[0], ya, l0[1], r0[0], ya, r0[1], r1[0], yb, r1[1]);
        pos.push(l0[0], ya, l0[1], r1[0], yb, r1[1], l1[0], yb, l1[1]);
      }
      t += step; acc += step;
      if (acc >= (drawing ? MARK_DASH : MARK_GAP) - 1e-6) { acc = 0; drawing = !drawing; }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function collectMarkings(r, markByColor) {
  if (r.lanes < 2 || r.width < 5 || r.tunnel) return;
  const laneW = r.width / r.lanes;
  const ys = heightsOf(r).map((h) => h + 0.05);
  for (let i = 1; i < r.lanes; i++) {
    const offset = -r.width / 2 + i * laneW;
    const isCenter = !r.oneway && Math.abs(offset) < 0.01;
    const color = isCenter ? MARK_CENTER : MARK_LANE;
    const geo = dashedRibbon(offsetPath(r.path, offset), MARK_HALFW, ys);
    if (!geo) continue;
    if (!markByColor.has(color)) markByColor.set(color, []);
    markByColor.get(color).push(geo);
  }
}

// ---- Kaldırım ----
const SW_WIDTH = 1.8, SW_GAP = 0.4, SW_COLOR = 0xcdcabf;
const SW_SKIP = new Set(['footway', 'path', 'steps', 'cycleway', 'pedestrian']);

function sidewalkStrips(r) {
  const geos = [];
  if (r.sidewalk === 'none' || SW_SKIP.has(r.class) || r.tunnel) return geos;
  const off = r.width / 2 + SW_GAP + SW_WIDTH / 2;
  const sides = r.sidewalk === 'both' ? [off, -off] : r.sidewalk === 'left' ? [off] : [-off];
  const ys = heightsOf(r).map((h) => h - 0.02);
  for (const s of sides) {
    const g = ribbon(offsetPath(r.path, s), SW_WIDTH, ys);
    if (g) geos.push(g);
  }
  return geos;
}

// Köprü ayakları: yükselen kesimlerde zeminden deck'e kutu kolonlar.
function addPiers(group, r) {
  const ys = heightsOf(r);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8d8d8d, roughness: 1 });
  for (let i = 0; i < r.path.length; i += 2) {
    const h = ys[i];
    if (h <= BASE_Y + 1.5) continue;
    const [x, z] = r.path[i];
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.3, h, 1.3), mat);
    pier.position.set(x, h / 2, z);
    pier.castShadow = true;
    group.add(pier);
  }
}

export async function buildRoads(roads) {
  const group = new THREE.Group();
  const bySurface = new Map();
  const markByColor = new Map();
  const sidewalkGeos = [];

  // Alt katman önce çizilsin (köprüler üstte). layer'a göre sırala.
  const sorted = [...roads].sort((a, b) => (a.layer || 0) - (b.layer || 0));
  for (const r of sorted) {
    if (r.path.length < 2) continue;
    const surface = ROAD_SURFACE_COLORS[r.surface] !== undefined ? r.surface : 'asphalt';
    const geo = ribbon(r.path, r.width, heightsOf(r));
    if (!geo) continue;
    const key = (r.tunnel ? 'T:' : '') + surface;
    if (!bySurface.has(key)) bySurface.set(key, { surface, tunnel: r.tunnel, geos: [] });
    bySurface.get(key).geos.push(geo);
    collectMarkings(r, markByColor);
    for (const g of sidewalkStrips(r)) sidewalkGeos.push(g);
    if (r.bridge) addPiers(group, r);
  }

  const asphalt = await loadPBR('asphalt');
  const concrete = await loadPBR('concrete');
  for (const { surface, tunnel, geos } of bySurface.values()) {
    const merged = mergeGeometries(geos, false);
    const color = ROAD_SURFACE_COLORS[surface] ?? ROAD_FALLBACK;
    const hard = surface === 'asphalt' || surface === 'paved';
    const set = repeated(hard ? asphalt : concrete, 1, 1);
    const mat = pbrMaterial(set, {
      color, roughness: 0.95, side: THREE.DoubleSide,
      transparent: tunnel, opacity: tunnel ? 0.5 : 1, depthWrite: !tunnel,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = !tunnel;
    group.add(mesh);
  }

  if (sidewalkGeos.length) {
    const mat = new THREE.MeshStandardMaterial({
      color: SW_COLOR, roughness: 1, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(mergeGeometries(sidewalkGeos, false), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  for (const [color, geos] of markByColor) {
    const merged = mergeGeometries(geos, false);
    const mat = new THREE.MeshStandardMaterial({
      color, roughness: 0.8, side: THREE.DoubleSide,
      emissive: color, emissiveIntensity: 0.12,
      polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
    });
    group.add(new THREE.Mesh(merged, mat));
  }
  return group;
}
