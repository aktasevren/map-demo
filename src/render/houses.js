// src/render/houses.js
// Sahibin evini gerçek 3D model (.glb) ile yerleştirir: modeli bina footprint'ine
// ölçekler, en uzun kenara göre döndürür, merkeze oturtur. Model yoksa basit
// renkli kutuya düşer (uygulama her durumda çalışır).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { colorForName } from './materialPalette.js';
import { fitTransform } from './footprintFit.js';

const loader = new GLTFLoader();

// Harita sahibi → ev modeli dosyası.
const MODEL_FOR = {
  'Evren': '/assets/models/houses/evren.glb',
  'Doğancan': '/assets/models/houses/dogancan.glb',
  'Ferhat': '/assets/models/houses/ferhat.glb',
};

function footprint(outline) {
  let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity;
  for (const [x, z] of outline) {
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  return { w: maxx - minx, d: maxz - minz };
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
// Hero ev footprint'e hizalı sığar ama daha büyük üst sınır + pay ile öne çıkar.
export async function buildHeroHouse(house, ownerName) {
  const group = new THREE.Group();
  const url = MODEL_FOR[ownerName];
  let placed = null;

  if (url) {
    try {
      const { node, size } = await loadModel(url);
      const t = fitTransform(house.outline, size, { gap: 1.15, max: 24 });
      if (t) {
        group.position.set(t.cx, 0, t.cz);
        group.rotation.y = t.rotY;
        node.scale.setScalar(t.s);
        placed = node;
      }
    } catch {
      placed = null;
    }
  }

  if (!placed) {
    const c = house.outline.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
    group.position.set(c[0] / house.outline.length, 0, c[1] / house.outline.length);
    placed = fallbackBox(house);
  }
  group.add(placed);
  return group;
}
