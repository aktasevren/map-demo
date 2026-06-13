// src/render/ground.js
import * as THREE from 'three';
import { loadPBR, repeated, pbrMaterial } from './textures.js';

// Tüm adaların altına serilen tek büyük okyanus düzlemi (birleşik harita için).
export function buildOcean(minX, minZ, maxX, maxZ) {
  const w = maxX - minX, h = maxZ - minZ;
  const m = Math.max(w, h) * 0.3 + 500; // kenar payı
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 2 * m, h + 2 * m),
    new THREE.MeshStandardMaterial({ color: 0x3fb3da, roughness: 0.3, metalness: 0.15 }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set((minX + maxX) / 2, -0.7, (minZ + maxZ) / 2);
  plane.receiveShadow = true;
  return plane;
}

// Dairesel ada zemini (r=radius). ocean:true ise ada çevresine su diski de ekler.
export async function buildGround(radius, { ocean = true } = {}) {
  const group = new THREE.Group();

  if (ocean) {
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 3.2, 64),
      new THREE.MeshStandardMaterial({ color: 0x46b9dd, roughness: 0.28, metalness: 0.15 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.6;
    water.receiveShadow = true;
    group.add(water);
  }

  // Ada diski — çim dokusu (yoksa düz yeşil).
  const grass = await loadPBR('grass');
  const tiles = (radius * 2) / 8; // ~8m'de bir tekrar
  const disk = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 96),
    pbrMaterial(repeated(grass, tiles, tiles), { color: 0x8fd070, roughness: 1 }),
  );
  disk.rotation.x = -Math.PI / 2;
  disk.position.y = 0;
  disk.receiveShadow = true;
  group.add(disk);

  // İnce kıyı kenarı (kum hissi).
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 1.5, radius + 1.5, 96),
    new THREE.MeshStandardMaterial({ color: 0xd9c79a, roughness: 1 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  return group;
}
