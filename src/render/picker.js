// src/render/picker.js
// Sadece sahibin evi (hero 3D model) tıklanabilir. Yalnızca o nesne raycast
// edilir → hızlı ve net. Hover'da kart + altın vurgu, tıkla→sabitle.
import * as THREE from 'three';
import { createCard } from './cards.js';

export function setupPicker(ctx) {
  const dom = ctx.renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const card = createCard();

  // Hover vurgusu (çatı çevresi) — depthTest kapalı → hep görünür.
  const hlGeo = new THREE.BufferGeometry();
  const hl = new THREE.LineLoop(hlGeo, new THREE.LineBasicMaterial({ color: 0xfff27a }));
  hl.material.depthTest = false; hl.renderOrder = 998; hl.visible = false;
  ctx.scene.add(hl);

  let target = null;   // hero ev 3D grubu
  let house = null;    // kart verisi olan bina
  let pinned = false;
  let pending = false;

  function highlight() {
    if (!house) return;
    const pts = [];
    for (const [x, z] of house.outline) pts.push(x, house._card.roofY + 0.4, z);
    hlGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    hlGeo.computeBoundingSphere();
    hl.visible = true;
  }
  function clearHl() { hl.visible = false; }

  // İmleç hero evin üstünde mi? (sadece hero nesnesi raycast edilir)
  function overHero(clientX, clientY) {
    if (!target) return false;
    const rect = dom.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, ctx.camera);
    return ray.intersectObject(target, true).length > 0;
  }

  function onMove(e) {
    if (pinned) return;
    if (e.buttons !== 0) { card.hide(); clearHl(); return; }
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (overHero(e.clientX, e.clientY)) {
        highlight(); card.show(house, e.clientX, e.clientY, false); dom.style.cursor = 'pointer';
      } else { clearHl(); card.hide(); dom.style.cursor = ''; }
    });
  }

  function onClick(e) {
    if (overHero(e.clientX, e.clientY)) {
      pinned = true; highlight(); card.show(house, e.clientX, e.clientY, true);
    } else if (pinned) {
      pinned = false; clearHl(); card.hide();
    }
  }

  dom.addEventListener('pointermove', onMove);
  dom.addEventListener('click', onClick);
  dom.addEventListener('pointerleave', () => { if (!pinned) { card.hide(); clearHl(); } });

  return {
    setScene(heroObject, houseData) {
      target = heroObject; house = houseData;
      pinned = false; card.hide(); clearHl();
    },
  };
}
