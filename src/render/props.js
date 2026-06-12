// src/render/props.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

// glb varsa yükle; yoksa null (prosedürele düş).
async function tryLoad(url) {
  try {
    const gltf = await loader.loadAsync(url);
    let geo = null, mat = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !geo) { geo = o.geometry; mat = o.material; } });
    return geo ? { geo, mat } : null;
  } catch { return null; }
}

function instanced(geo, mat, items, scaleBase = 1) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  items.forEach((it, i) => {
    const s = (it.scale || 1) * scaleBase;
    m.makeScale(s, s, s);
    m.setPosition(it.pos[0], 0, it.pos[1]);
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export async function buildProps(props) {
  const group = new THREE.Group();
  const trees = props.filter((p) => p.type === 'tree');
  const lamps = props.filter((p) => p.type === 'lamp');
  const busStops = props.filter((p) => p.type === 'bus_stop');
  const benches = props.filter((p) => p.type === 'bench');

  // Ağaçlar — glb varsa onu, yoksa gövde + yaprak konisi.
  const treeAsset = await tryLoad('/assets/models/tree.glb');
  if (treeAsset && trees.length) {
    group.add(instanced(treeAsset.geo, treeAsset.mat, trees, 2));
  } else if (trees.length) {
    const trunk = new THREE.CylinderGeometry(0.3, 0.42, 2, 6); trunk.translate(0, 1, 0);
    const leaves = new THREE.IcosahedronGeometry(1.9, 0); leaves.translate(0, 3.4, 0);
    group.add(instanced(trunk, new THREE.MeshStandardMaterial({ color: 0x7a5230, flatShading: true }), trees));
    group.add(instanced(leaves, new THREE.MeshStandardMaterial({ color: 0x4f9d5d, flatShading: true }), trees));
  }

  if (lamps.length) {
    const pole = new THREE.CylinderGeometry(0.13, 0.13, 5, 6); pole.translate(0, 2.5, 0);
    group.add(instanced(pole, new THREE.MeshStandardMaterial({ color: 0x3c3c3c }), lamps));
    const bulb = new THREE.SphereGeometry(0.35, 8, 8); bulb.translate(0, 5, 0);
    group.add(instanced(bulb, new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd060, emissiveIntensity: 0.7 }), lamps));
  }

  if (busStops.length) {
    const pole = new THREE.CylinderGeometry(0.1, 0.1, 3, 6); pole.translate(0, 1.5, 0);
    group.add(instanced(pole, new THREE.MeshStandardMaterial({ color: 0x555555 }), busStops));
    const sign = new THREE.BoxGeometry(0.9, 0.5, 0.12); sign.translate(0, 3, 0);
    group.add(instanced(sign, new THREE.MeshStandardMaterial({ color: 0x2a6fb0, emissive: 0x12304d, emissiveIntensity: 0.3 }), busStops));
  }

  if (benches.length) {
    const seat = new THREE.BoxGeometry(1.6, 0.15, 0.5); seat.translate(0, 0.5, 0);
    group.add(instanced(seat, new THREE.MeshStandardMaterial({ color: 0x9c6b3f }), benches));
  }
  return group;
}
