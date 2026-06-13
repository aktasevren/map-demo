// src/render/picker.js
// Sahip evleri (hero 3D modeller) tıklanabilir. İmleç bir hero evin üstündeyken
// oyun-kartı (mülkiyet) gösterilir; tıkla→sabitle, boşluğa tıkla→bırak.
// Birden çok ev desteklenir (birleşik harita).
import * as THREE from 'three';
import { createCard } from './cards.js';

export function setupPicker(ctx) {
  const dom = ctx.renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const card = createCard();

  let targets = [];   // [{ object, house }]
  let pinned = null;
  let pending = false;

  // İmlecin altındaki hero ev (varsa) → {object,house}
  function pick(clientX, clientY) {
    if (!targets.length) return null;
    const rect = dom.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, ctx.camera);
    let best = null, bestDist = Infinity;
    for (const t of targets) {
      const hit = ray.intersectObject(t.object, true);
      if (hit.length && hit[0].distance < bestDist) { bestDist = hit[0].distance; best = t; }
    }
    return best;
  }

  function onMove(e) {
    if (pinned) return;
    if (e.buttons !== 0) { card.hide(); return; }
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const t = pick(e.clientX, e.clientY);
      if (t) { card.show(t.house, e.clientX, e.clientY, false); dom.style.cursor = 'pointer'; }
      else { card.hide(); dom.style.cursor = ''; }
    });
  }

  function onClick(e) {
    const t = pick(e.clientX, e.clientY);
    if (t) { pinned = t; card.show(t.house, e.clientX, e.clientY, true); }
    else if (pinned) { pinned = null; card.hide(); }
  }

  dom.addEventListener('pointermove', onMove);
  dom.addEventListener('click', onClick);
  dom.addEventListener('pointerleave', () => { if (!pinned) card.hide(); });

  return {
    setTargets(list) { targets = list || []; pinned = null; card.hide(); },
  };
}
