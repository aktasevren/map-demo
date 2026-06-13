// src/render/marker.js
// Sahibin evinin üstünde süzülen isim levhası: avatar baş harfi + isim + ev
// rozeti, eve uyumlu renk. Kameraya hep dönük (Sprite); yukarı-aşağı süzülür
// ve hafif nabız atar. buildCenterMarker → { group, update(dt) }.
import * as THREE from 'three';

const W = 512, H = 220;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function homeGlyph(ctx, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();                       // çatı
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s, cy);
  ctx.lineTo(cx - s, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(cx - s * 0.62, cy, s * 1.24, s * 0.9); // gövde
}

function makeTexture(name, color) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  const bx = 18, by = 14, bw = W - 36, bh = 150, br = 34;
  // gölge + banner
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 7;
  const grad = ctx.createLinearGradient(0, by, 0, by + bh);
  grad.addColorStop(0, color); grad.addColorStop(1, shade(color, -0.18));
  ctx.fillStyle = grad;
  roundRect(ctx, bx, by, bw, bh, br); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff';
  roundRect(ctx, bx, by, bw, bh, br); ctx.stroke();

  // alt işaret üçgeni
  ctx.fillStyle = shade(color, -0.18);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 28, by + bh - 2);
  ctx.lineTo(W / 2 + 28, by + bh - 2);
  ctx.lineTo(W / 2, by + bh + 46);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.stroke();

  // avatar dairesi + baş harf
  const ax = bx + 80, ay = by + bh / 2, ar = 54;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = shade(color, -0.1); ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = '700 64px system-ui, "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText((name[0] || '?').toUpperCase(), ax, ay + 3);

  // isim
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 56px system-ui, "Segoe UI", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(name, ax + ar + 26, ay + 2);

  // küçük ev rozeti (sağ üst)
  homeGlyph(ctx, W - 62, by + 44, 18, '#ffffff');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// hex rengi koyulaştır/aydınlat (-1..1)
function shade(hex, amt) {
  const col = new THREE.Color(hex);
  const f = amt < 0 ? 1 + amt : 1;
  const add = amt > 0 ? amt : 0;
  col.r = Math.min(1, col.r * f + add);
  col.g = Math.min(1, col.g * f + add);
  col.b = Math.min(1, col.b * f + add);
  return `#${col.getHexString()}`;
}

// opts: { name, color, radius }
export function buildCenterMarker({ name = '?', color = '#2f8fd6', radius = 100 }) {
  const group = new THREE.Group();
  const tex = makeTexture(name, color);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0);              // alt uç = işaret noktası
  sprite.renderOrder = 999;

  const worldH = Math.min(60, Math.max(16, radius * 0.045));
  const worldW = worldH * (W / H);
  const anchorY = Math.max(26, radius * 0.03); // evin üstünde
  const bob = worldH * 0.14;
  group.add(sprite);

  let t = 0;
  function update(dt) {
    t += dt;
    const pulse = 1 + Math.sin(t * 3) * 0.04;
    sprite.scale.set(worldW * pulse, worldH * pulse, 1);
    sprite.position.set(0, anchorY + Math.sin(t * 2) * bob, 0);
  }
  update(0);
  return { group, update };
}
