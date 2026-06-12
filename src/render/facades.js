// src/render/facades.js
// Oyunumsu bina cephe "tileset"i: canvas'ta üretilen, tekrarlanabilir pencere
// dokuları. Her tema canlı bir duvar rengi + çatı rengi + pencere rengi taşır.
// Bina id'sine göre tema seçilir → şehir rengârenk ve "farklı farklı" görünür.
import * as THREE from 'three';

// City-builder paleti: pastel/canlı duvarlar, kontrast çatılar.
export const THEMES = [
  { wall: '#dcecdc', roof: '#e0685b', win: '#48626f' }, // nane / kiremit
  { wall: '#f3bfae', roof: '#5d7fb0', win: '#3a4f5e' }, // mercan / mavi
  { wall: '#f5e2a6', roof: '#c4552d', win: '#3c4b55' }, // tereyağı / turuncu
  { wall: '#bedaee', roof: '#dd8b3c', win: '#324250' }, // gök / amber
  { wall: '#dacdee', roof: '#69a96a', win: '#36414f' }, // lila / yeşil
  { wall: '#f0c5bd', roof: '#4fa090', win: '#33444f' }, // somon / teal
  { wall: '#ead8b6', roof: '#b1503f', win: '#3d4b55' }, // kum / tuğla
  { wall: '#c2e6e0', roof: '#e08a48', win: '#2f4350' }, // su yeşili / turuncu
  { wall: '#e9c7df', roof: '#7a6cc0', win: '#3a3f52' }, // pembe / mor
  { wall: '#cfe0c0', roof: '#d2683f', win: '#3b4a4a' }, // fıstık / kiremit
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Bina → tema indeksi (deterministik, id hash'i).
export function themeIndexFor(b) {
  const id = (b.id >>> 0) || 1;
  return (id * 2654435761) % THEMES.length;
}

const cache = new Map();

// Tema indeksi → tekrarlanabilir cephe dokusu (pencere ızgarası baked-in).
export function makeFacadeTexture(i) {
  if (cache.has(i)) return cache.get(i);
  const t = THEMES[i];
  const S = 256, cols = 4, rows = 4;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');

  // Duvar + hafif dikey gölge bantları (derinlik hissi).
  ctx.fillStyle = t.wall; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let x = 0; x < S; x += S / cols) ctx.fillRect(x, 0, 2, S);

  const rng = mulberry32(1000 + i * 97);
  const cw = S / cols, ch = S / rows, mw = cw * 0.27, mh = ch * 0.24;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw + mw, y = r * ch + mh, w = cw - 2 * mw, h = ch - 2 * mh;
      const lit = rng() < 0.32;
      ctx.fillStyle = lit ? '#ffe39a' : t.win;
      roundRect(ctx, x, y, w, h, 3); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.10)';           // pencere altı denizlik
      ctx.fillRect(x - 1, y + h, w + 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(i, tex);
  return tex;
}
