// src/render/textures.js
// CC0 PBR doku yükleyici. /assets/textures/<name>_diff.jpg (+ opsiyonel _nor, _rough).
// Doku yoksa (404) sessizce null döner → çağıran düz renge düşer. Böylece
// asset indirilmemiş olsa bile uygulama her zaman çalışır.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();

function load(url, srgb) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 8;
        resolve(tex);
      },
      undefined,
      () => resolve(null),
    );
  });
}

// name → { map, normalMap, roughnessMap } (bulunmayanlar undefined).
export async function loadPBR(name) {
  if (cache.has(name)) return cache.get(name);
  const base = `/assets/textures/${name}`;
  const [map, normalMap, roughnessMap] = await Promise.all([
    load(`${base}_diff.jpg`, true),
    load(`${base}_nor.jpg`, false),
    load(`${base}_rough.jpg`, false),
  ]);
  const set = {};
  if (map) set.map = map;
  if (normalMap) set.normalMap = normalMap;
  if (roughnessMap) set.roughnessMap = roughnessMap;
  cache.set(name, set);
  return set;
}

// Tekrarı her doku örneği için ayarlamak gerekir (paylaşılan dokuyu klonla).
export function repeated(set, rx, ry) {
  const out = {};
  for (const key of Object.keys(set)) {
    const t = set[key].clone();
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
    out[key] = t;
  }
  return out;
}

// PBR set + taban renk → MeshStandardMaterial parametreleri.
export function pbrMaterial(set, { color, roughness = 0.95, ...rest } = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness: 0, ...set, ...rest,
  });
}
