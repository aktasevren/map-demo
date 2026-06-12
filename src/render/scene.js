// src/render/scene.js
import * as THREE from 'three';

// Ortografik izometrik kamera + sürükle-pan + tekerlek-zoom.
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x16384f); // deniz/koyu su zemini
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // Not: ortho kamera hedefe ~1500 birim uzakta; fog mesafeleri buna göre olmalı,
  // yoksa tüm sahne sis rengine boyanır. Küçük ada için fog'a gerek yok.

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 4000);
  const target = new THREE.Vector3(0, 0, 0);
  let viewSize = 260;
  const isoDir = new THREE.Vector3(1, 1.1, 1).normalize();

  function applyCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    const h = viewSize, w = viewSize * aspect;
    camera.left = -w / 2; camera.right = w / 2;
    camera.top = h / 2; camera.bottom = -h / 2;
    camera.position.copy(target).addScaledVector(isoDir, 1500);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  applyCamera();

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x5a5040, 0.45));
  const sun = new THREE.DirectionalLight(0xfff1dd, 1.0);
  sun.position.set(220, 480, 160);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = 220;
  sun.shadow.camera.left = -s; sun.shadow.camera.right = s;
  sun.shadow.camera.top = s; sun.shadow.camera.bottom = -s;
  sun.shadow.camera.far = 2000;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(sun.target);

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
    viewSize = Math.max(40, Math.min(700, viewSize));
    applyCamera();
  }, { passive: false });

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyCamera();
  });

  let running = false;
  function frame() {
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(frame); } }

  return {
    scene, camera, renderer, target, applyCamera, start,
    setView: (v) => { viewSize = v; applyCamera(); },
    focusOn: (x, z) => { target.set(x, 0, z); sun.target.position.copy(target); applyCamera(); },
  };
}
