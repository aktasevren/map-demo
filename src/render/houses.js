// src/render/houses.js
// Sahibin evini gerçek 3D model (.glb) ile yerleştirir: modeli bina footprint'ine
// ölçekler, en uzun kenara göre döndürür, merkeze oturtur. Model yoksa basit
// renkli kutuya düşer (uygulama her durumda çalışır).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { colorForName } from './materialPalette.js';

const loader = new GLTFLoader();

// Harita sahibi → ev modeli dosyası.
const MODEL_FOR = {
  'Evren': '/assets/models/houses/evren.glb',
  'Doğancan': '/assets/models/houses/dogancan.glb',
  'Ferhat': '/assets/models/houses/ferhat.glb',
};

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

// Outline'ın en uzun kenarının yön açısı (modeli ona hizalamak için).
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

// Her çağrıda taze yükler (clone/cache yok) → site geçişinde dispose güvenli.
// Modeli XZ'de ortalayıp tabanı y=0'a indiren bir iç düğüm döner; dış ölçekleme
// bu düğüme uygulanınca merkezleme/zemin hizası korunur.
async function loadModel(url) {
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    // Materyal ismine göre canlı renk (glb'de renk gri).
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      m.color = colorForName(m.name);
      m.map = null; m.vertexColors = false; m.metalness = 0; m.roughness = 0.85;
      m.needsUpdate = true;
    }
  });
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  scene.position.set(-center.x, -box.min.y, -center.z);
  const node = new THREE.Group();
  node.add(scene);
  return { node, size };
}

function fallbackBox(house, color = 0xe8c98a) {
  const { w, d } = footprint(house.outline);
  const h = Math.max(4, house.levels * 3);
  const g = new THREE.BoxGeometry(Math.max(3, w * 0.9), h, Math.max(3, d * 0.9));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true }));
  mesh.position.y = h / 2;
  mesh.castShadow = mesh.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(mesh);
  return grp;
}

// Sahibin evini kur (model veya fallback). origin merkezli outline ile.
export async function buildHeroHouse(house, ownerName) {
  const group = new THREE.Group();
  const [cx, cz] = centroid(house.outline);
  group.position.set(cx, 0, cz);
  group.rotation.y = -longestEdgeAngle(house.outline);

  const url = MODEL_FOR[ownerName];
  let placed = null;
  if (url) {
    try {
      const { node, size } = await loadModel(url);
      const { w, d } = footprint(house.outline);
      const modelLong = Math.max(size.x, size.z) || 1;
      const footLong = Math.max(w, d) || 6;
      // Hero ev: footprint'e oturt ama belirgin biçimde büyüt (öne çıksın).
      const base = Math.max(footLong, 12);     // çok küçük footprint'te bile heybetli
      node.scale.setScalar((base / modelLong) * 1.6);
      placed = node;
    } catch {
      placed = null;
    }
  }
  group.add(placed || fallbackBox(house));
  return group;
}
