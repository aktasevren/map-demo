// src/render/buildings.js
// Tüm binalar medieval ev modellerinden çizilir (çeşit çeşit). Her bina id'sine
// göre bir varyant alır; aynı varyanttakiler tek InstancedMesh'te toplanır →
// binlerce ev az çizim çağrısıyla performanslı. Hero (sahip) evi ayrı çizilir.
import * as THREE from 'three';
import { loadTownVariants } from './houseModels.js';
import { fitTransform } from './footprintFit.js';

// Paylaşılan materyal (vertex renkli). disposeGroup userData.shared'ı atlar.
const TOWN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

function hash(n) {
  let h = (n >>> 0) || 1;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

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
    // Footprint'e sığdır (iki eksen, üst sınır 16m) → komşu çatılarıyla çakışmaz.
    const t = fitTransform(b.outline, variant.size, { gap: 0.9, max: 16 });
    if (!t) continue; // çok küçük footprint → atla
    const flip = (hash(b.id) & 1) ? Math.PI : 0; // çeşitlilik (180°)
    e.set(0, t.rotY + flip, 0); q.setFromEuler(e);
    const m = new THREE.Matrix4().compose(pos.set(t.cx, 0, t.cz), q, scl.set(t.s, t.s, t.s));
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
