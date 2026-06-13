// src/render/scene.js
import * as THREE from 'three';

// Ortografik izometrik kamera + sürükle-pan + tekerlek-zoom.
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x9ed7f2); // açık gökyüzü
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // Not: ortho kamera hedefe ~1500 birim uzakta; fog mesafeleri buna göre olmalı,
  // yoksa tüm sahne sis rengine boyanır. Küçük ada için fog'a gerek yok.

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -8000, 12000);
  const target = new THREE.Vector3(0, 0, 0);
  let viewSize = 260;
  let maxView = 2000; // fitToRadius ile yarıçapa göre güncellenir
  const isoDir = new THREE.Vector3(1, 1.1, 1).normalize();

  function applyCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    const h = viewSize, w = viewSize * aspect;
    camera.left = -w / 2; camera.right = w / 2;
    camera.top = h / 2; camera.bottom = -h / 2;
    camera.position.copy(target).addScaledVector(isoDir, 4000);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  applyCamera();

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  scene.add(new THREE.HemisphereLight(0xcdeeff, 0x9a8f72, 0.6));
  const sun = new THREE.DirectionalLight(0xfff4e2, 1.05);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(sun.target);

  // Kamera görüş boyutunu ve gölge frustumunu ada yarıçapına oturt.
  function fitToRadius(r) {
    maxView = r * 4;
    sun.position.copy(target).add(new THREE.Vector3(0.45, 1.0, 0.32).multiplyScalar(r * 2.2));
    const ext = r * 1.25;
    sun.shadow.camera.left = -ext; sun.shadow.camera.right = ext;
    sun.shadow.camera.top = ext; sun.shadow.camera.bottom = -ext;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = r * 8;
    sun.shadow.camera.updateProjectionMatrix();
    viewSize = r * 2.6;
    applyCamera();
  }
  fitToRadius(100);

  // Birleşik harita: verilen sınır kutusunu (xz) ekrana sığdır, merkeze odakla.
  function fitBounds(minX, minZ, maxX, maxZ) {
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    target.set(cx, 0, cz); sun.target.position.copy(target);
    const r = Math.max(maxX - minX, maxZ - minZ) / 2 * 1.18;
    maxView = r * 4;
    viewSize = r * 2.2;
    sun.position.copy(target).add(new THREE.Vector3(0.45, 1, 0.32).multiplyScalar(r * 2.2));
    applyCamera();
  }
  function setShadows(on) { renderer.shadowMap.enabled = on; sun.castShadow = on; }

  // Ekran eksenlerinin zemindeki (xz) karşılıkları — "grab" pan için.
  const worldUp = new THREE.Vector3(0, 1, 0);
  const screenRight = new THREE.Vector3().crossVectors(worldUp, isoDir).normalize();
  const screenUp = new THREE.Vector3().crossVectors(isoDir, screenRight).setY(0).normalize();

  let dragging = false, px = 0, py = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; px = e.clientX; py = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - px, dy = e.clientY - py;
    px = e.clientX; py = e.clientY;
    const perPx = viewSize / window.innerHeight;
    target.addScaledVector(screenRight, -dx * perPx);
    target.addScaledVector(screenUp, dy * perPx);
    sun.target.position.copy(target);
    applyCamera();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    viewSize *= e.deltaY > 0 ? 1.1 : 0.9;
    viewSize = Math.max(40, Math.min(maxView, viewSize));
    applyCamera();
  }, { passive: false });

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyCamera();
  });

  // Her-kare güncelleme kancaları (trafik vb.). dt saniye cinsinden.
  const updaters = new Set();
  function onUpdate(cb) { updaters.add(cb); return () => updaters.delete(cb); }

  let running = false, last = 0;
  function frame() {
    const now = performance.now();
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    for (const cb of updaters) cb(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(frame); } }

  return {
    scene, camera, renderer, target, applyCamera, start, fitToRadius, fitBounds, setShadows, onUpdate,
    setView: (v) => { viewSize = v; applyCamera(); },
    focusOn: (x, z) => { target.set(x, 0, z); sun.target.position.copy(target); applyCamera(); },
  };
}
