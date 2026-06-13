// src/render/minimap.js
// Sağ altta küçük mini harita: 3 adayı gerçek (göreli) konumlarında gösterir,
// kameranın baktığı noktayı işaretler, ada üstüne tıklayınca oraya odaklanır.

const SIZE = 180, PAD = 16;

export function setupMinimap(ctx, islands, bounds) {
  const wrap = document.getElementById('minimap');
  wrap.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  wrap.appendChild(canvas);
  const g = canvas.getContext('2d');

  const w = bounds.maxX - bounds.minX, h = bounds.maxZ - bounds.minZ;
  const sc = (SIZE - 2 * PAD) / Math.max(w, h);
  const ox = PAD + (SIZE - 2 * PAD - w * sc) / 2;
  const oz = PAD + (SIZE - 2 * PAD - h * sc) / 2;
  const toMap = (x, z) => [ox + (x - bounds.minX) * sc, oz + (z - bounds.minZ) * sc ];

  function draw() {
    g.clearRect(0, 0, SIZE, SIZE);
    // okyanus
    g.fillStyle = '#2b6f93'; g.fillRect(0, 0, SIZE, SIZE);
    // adalar
    for (const is of islands) {
      const [mx, my] = toMap(is.ox, is.oz);
      const r = Math.max(6, is.radius * sc);
      g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2);
      g.fillStyle = '#86c25a'; g.fill();
      g.lineWidth = 2; g.strokeStyle = is.color; g.stroke();
      g.fillStyle = is.color;
      g.font = '700 11px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText((is.owner[0] || '?').toUpperCase(), mx, my);
    }
    // kamera bakış noktası
    const [cx, cy] = toMap(ctx.target.x, ctx.target.z);
    g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2);
    g.fillStyle = '#fff'; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#111'; g.stroke();
  }

  // tıkla → en yakın adaya odaklan/yakınlaş
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (SIZE / rect.width);
    const py = (e.clientY - rect.top) * (SIZE / rect.height);
    let best = null, bestD = Infinity;
    for (const is of islands) {
      const [mx, my] = toMap(is.ox, is.oz);
      const d = (mx - px) ** 2 + (my - py) ** 2;
      if (d < bestD) { bestD = d; best = is; }
    }
    if (best) { ctx.focusOn(best.ox, best.oz); ctx.fitToRadius(best.radius); }
  });
  canvas.style.cursor = 'pointer';
  canvas.title = 'Adaya gitmek için tıkla';

  ctx.onUpdate(draw); // kamera noktası canlı güncellensin
  draw();
}
