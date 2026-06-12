// src/render/marker.js
// Ada merkezindeki (o koordinattaki) evin üstüne konum pini: ev (home) ikonu +
// profil rozeti. Kameraya hep dönük (Sprite), binaların arkasında kalmaması için
// depthTest kapalı. İkonlar canvas'a vektörel çizilir → her yerde net.
import * as THREE from 'three';

const W = 240, H = 300;

function roundedCircleTail(ctx, cx, cy, r, tipX, tipY) {
  // Damla (teardrop) pin gövdesi: üst daire + alta inen sivri kuyruk.
  const a = Math.asin(Math.min(1, (r * 0.72) / r)); // kuyruk genişlik açısı
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI - a + Math.PI / 2, a - Math.PI / 2 + Math.PI * 2, false);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();
}

function drawHouse(ctx, cx, cy, s) {
  // Ev: çatı üçgeni + gövde + kapı (beyaz).
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = 'round';
  ctx.beginPath(); // çatı
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s, cy - s * 0.05);
  ctx.lineTo(cx - s, cy - s * 0.05);
  ctx.closePath();
  ctx.fill();
  const bw = s * 1.4, bh = s * 1.05;            // gövde
  ctx.fillRect(cx - bw / 2, cy - s * 0.05, bw, bh);
  ctx.clearRect(cx - s * 0.22, cy + s * 0.25, s * 0.44, s * 0.75); // kapı boşluğu
}

function drawProfileBadge(ctx, cx, cy, r, ringColor) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = r * 0.16; ctx.strokeStyle = ringColor; ctx.stroke();
  // silüet (kafa + omuz) — rozet halkasının rengiyle.
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = ringColor;
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.22, r * 0.34, 0, Math.PI * 2); ctx.fill(); // kafa
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.62, r * 0.62, Math.PI, 0); ctx.fill();     // omuz
  ctx.restore();
}

function makePinTexture(color = '#2f8fd6') {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const cx = W / 2, cy = 108, r = 92, tipX = W / 2, tipY = H - 6;

  // gölge
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  roundedCircleTail(ctx, cx, cy, r, tipX, tipY);
  ctx.fillStyle = color; ctx.fill();
  ctx.restore();

  // beyaz kenar
  roundedCircleTail(ctx, cx, cy, r, tipX, tipY);
  ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke();

  drawHouse(ctx, cx, cy, 44);
  drawProfileBadge(ctx, cx + r * 0.62, cy - r * 0.62, 34, color);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Ada merkezine (origin) yerleştirilen pin. radius ile boyutlanır.
export function buildCenterMarker(radius, color) {
  const group = new THREE.Group();
  const tex = makePinTexture(color);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);

  const worldH = Math.max(12, radius * 0.12); // pin yüksekliği (dünya birimi)
  sprite.scale.set(worldH * (W / H), worldH, 1);
  sprite.center.set(0.5, 0);                   // kuyruk ucu = konum noktası
  const anchorY = Math.max(6, radius * 0.02);  // zeminden biraz yukarıda dursun
  sprite.position.set(0, anchorY, 0);
  sprite.renderOrder = 999;                     // her zaman üstte
  group.add(sprite);

  return group;
}
