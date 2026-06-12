// src/render/picker.js
// Fare ile bina seçimi: ışın izleme (raycast) ile zemindeki/binadaki temas
// noktasını bulur, hangi bina footprint'inin içine düştüğünü test eder, kartı
// gösterir ve seçili binanın çatı çevresini parlak çizgiyle vurgular.
import * as THREE from 'three';
import { createCard } from './cards.js';

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function setupPicker(ctx) {
  const dom = ctx.renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const card = createCard();

  // Vurgulama çizgisi (çatı çevresi) — depthTest kapalı → hep görünür.
  const hlGeo = new THREE.BufferGeometry();
  const hl = new THREE.LineLoop(hlGeo, new THREE.LineBasicMaterial({ color: 0xffe24a }));
  hl.material.depthTest = false; hl.renderOrder = 998; hl.visible = false;
  ctx.scene.add(hl);

  let buildings = [], root = null;
  let pinned = null;          // sabitlenmiş bina
  let pending = null;         // rAF kuyruğu

  function highlight(b) {
    const pts = [];
    for (const [x, z] of b.outline) pts.push(x, b._card.roofY + 0.3, z);
    hlGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    hlGeo.computeBoundingSphere();
    hl.visible = true;
  }
  function clearHighlight() { hl.visible = false; }

  // Ekran noktasından bina bul (raycast → footprint testi).
  function pick(clientX, clientY) {
    if (!root) return null;
    const rect = dom.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, ctx.camera);
    const hits = ray.intersectObject(root, true);
    let p = null;
    for (const h of hits) {
      if (h.object.type === 'Sprite' || h.object === hl) continue;
      p = h.point; break;
    }
    if (!p) return null;
    // Temas noktasını içeren binayı bul (bbox ön eleme).
    for (const b of buildings) {
      const bb = b._bbox;
      if (p.x < bb.minx || p.x > bb.maxx || p.z < bb.minz || p.z > bb.maxz) continue;
      if (pointInPoly(p.x, p.z, b.outline)) return b;
    }
    return null;
  }

  function onMove(e) {
    if (pinned) return;                 // sabitliyken hover değişmesin
    if (e.buttons !== 0) { card.hide(); clearHighlight(); return; } // pan sırasında gizle
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = null;
      const b = pick(e.clientX, e.clientY);
      if (b) { highlight(b); card.show(b, e.clientX, e.clientY, false); dom.style.cursor = 'pointer'; }
      else { clearHighlight(); card.hide(); dom.style.cursor = ''; }
    });
  }

  function onClick(e) {
    const b = pick(e.clientX, e.clientY);
    if (b) { pinned = b; highlight(b); card.show(b, e.clientX, e.clientY, true); }
    else if (pinned) { pinned = null; clearHighlight(); card.hide(); } // boşluğa tıkla → bırak
  }

  dom.addEventListener('pointermove', onMove);
  dom.addEventListener('click', onClick);
  dom.addEventListener('pointerleave', () => { if (!pinned) { card.hide(); clearHighlight(); } });

  // Site değişince yeni bina kümesi + kök grup.
  return {
    setScene(newRoot, newBuildings) {
      root = newRoot; buildings = newBuildings;
      pinned = null; card.hide(); clearHighlight();
    },
  };
}
