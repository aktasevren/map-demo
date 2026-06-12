// src/render/houseModels.js
// 12 medieval ev modelini yükler ve her birini TEK geometriye indirger (alt
// mesh'lerin materyal renkleri vertex rengine "baked" edilir). Böylece
// InstancedMesh ile binlerce kez ucuza çizilebilir. Sonuç bir kez cache'lenir.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colorForName } from './materialPalette.js';

const loader = new GLTFLoader();
const N = 12;
const URLS = Array.from({ length: N }, (_, i) => `/assets/models/town/h${String(i + 1).padStart(2, '0')}.glb`);

let variantsPromise = null;

// Model sahnesini → { geo (position+normal+color, XZ ortalı, zemine oturmuş), size }
function bake(scene) {
  scene.updateMatrixWorld(true);
  const geos = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();

    // Renk materyal İSMİNDEN (glb'de renk gri; isimler anlamlı).
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const col = colorForName(m && m.name);

    const n = g.attributes.position.count;
    const carr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { carr[i * 3] = col.r; carr[i * 3 + 1] = col.g; carr[i * 3 + 2] = col.b; }

    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position.clone());
    out.setAttribute('normal', g.attributes.normal.clone());
    out.setAttribute('color', new THREE.BufferAttribute(carr, 3));
    geos.push(out);
  });

  const merged = mergeGeometries(geos, false);
  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  const size = new THREE.Vector3(); bb.getSize(size);
  merged.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  merged.computeBoundingSphere();
  return { geo: merged, size };
}

// Tüm varyantları yükle+bake et (bir kez). Dizi döner: [{geo,size}, ...]
export function loadTownVariants() {
  if (!variantsPromise) {
    variantsPromise = Promise.all(URLS.map(async (u) => bake((await loader.loadAsync(u)).scene)));
  }
  return variantsPromise;
}
