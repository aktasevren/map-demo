// src/render/buildings.js
// Tüm binalar medieval ev modellerinden çizilir (çeşit çeşit). Her bina id'sine
// göre bir varyant alır; aynı varyanttakiler tek InstancedMesh'te toplanır →
// binlerce ev az çizim çağrısıyla performanslı. Hero (sahip) evi ayrı çizilir.
import * as THREE from 'three';
import { loadTownVariants } from './houseModels.js';

// Paylaşılan materyal (vertex renkli). disposeGroup userData.shared'ı atlar.
const TOWN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

function hash(n) {
  let h = (n >>> 0) || 1;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function centroid(outline) {
  let x = 0, z = 0;
  for (const p of outline) { x += p[0]; z += p[1]; }
  return [x / outline.length, z / outline.length];
}

function footprint(outline) {
  let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity;
  for (const [x, z] of outline) {
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  return { w: maxx - minx, d: maxz - minz };
}

function longestEdgeAngle(outline) {
  let best = 0, bestLen = -1;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = dx * dx + dz * dz;
    if (len > bestLen) { bestLen = len; best = Math.atan2(dz, dx); }
  }
  return best;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export async function buildBuildings(buildings) {
  const group = new THREE.Group();
  const variants = await loadTownVariants();
  const V = variants.length;
  const lists = Array.from({ length: V }, () => []);

  const q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  for (const b of buildings) {
    if (b.outline.length < 3 || b._hero) continue; // hero ev ayrı 3D modelle çizilir
    const vi = hash(b.id) % V;
    const variant = variants[vi];
    const { w, d } = footprint(b.outline);
    // Ev ölçeği footprint'e bağlı ama "ev boyutunda" kalsın (6–18 m).
    const footLong = clamp(Math.max(w, d), 6, 18);
    const modelLong = Math.max(variant.size.x, variant.size.z) || 1;
    const s = (footLong / modelLong) * 0.95;
    const [cx, cz] = centroid(b.outline);
    e.set(0, -longestEdgeAngle(b.outline), 0); q.setFromEuler(e);
    const m = new THREE.Matrix4().compose(pos.set(cx, 0, cz), q, scl.set(s, s, s));
    lists[vi].push(m);
  }

  for (let vi = 0; vi < V; vi++) {
    const mats = lists[vi];
    if (!mats.length) continue;
    const inst = new THREE.InstancedMesh(variants[vi].geo, TOWN_MAT, mats.length);
    for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;      // yoğun haritada perf; sun shading form veriyor
    inst.receiveShadow = true;
    inst.frustumCulled = false;   // geometri bbox'ı küçük, kümeyi yanlışlıkla eleme
    inst.userData.shared = true;  // dispose koruması (paylaşılan geo/mat)
    group.add(inst);
  }
  return group;
}
