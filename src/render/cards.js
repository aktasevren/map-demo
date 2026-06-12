// src/render/cards.js
// Bina "mülkiyet" verisini deterministik üretir (sahip, tür, alan, kat, değer)
// ve oyun-kartı tarzı bir HTML kart olarak gösterir.

export const OWNERS = [
  { name: 'Evren', color: '#2f8fd6' },
  { name: 'Doğancan', color: '#37b87a' },
  { name: 'Ferhat', color: '#e8893a' },
];

const TYPE = {
  apartments: 'Apartman', residential: 'Konut', house: 'Müstakil Ev',
  detached: 'Müstakil Ev', terrace: 'Sıra Ev',
  commercial: 'İş Yeri', retail: 'Dükkan', office: 'Ofis', civic: 'Resmi Bina',
  school: 'Okul', college: 'Kolej', university: 'Üniversite', hospital: 'Hastane',
  church: 'İbadethane', religious: 'İbadethane', place_of_worship: 'İbadethane',
  hotel: 'Otel', garage: 'Garaj', garages: 'Garaj', shed: 'Depo',
  service: 'Servis', roof: 'Sundurma', container: 'Konteyner', yes: 'Bina',
};

function hash(n) {
  let h = (n >>> 0) || 1;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function polyArea(outline) {
  let a = 0;
  for (let i = 0; i < outline.length; i++) {
    const [x1, z1] = outline[i], [x2, z2] = outline[(i + 1) % outline.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a / 2);
}

function bbox(outline) {
  let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity;
  for (const [x, z] of outline) {
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  return { minx, minz, maxx, maxz };
}

// Binalara mülkiyet/kart alanları ekler (idempotent — bir kez hesaplar).
export function enrich(buildings) {
  for (const b of buildings) {
    if (b._card) continue;
    const h = hash(b.id);
    const area = Math.max(8, Math.round(polyArea(b.outline)));
    const perM2 = 8000 + (h % 13) * 1000;     // 8k–20k ₺/m²
    const value = area * b.levels * perM2;
    b._card = {
      owner: OWNERS[h % OWNERS.length],
      type: TYPE[b.category] || 'Bina',
      area, levels: b.levels, value,
      roofY: Math.max(3, b.levels * 3),
    };
    b._bbox = bbox(b.outline);
  }
}

// Kart DOM'unu oluşturur ve göster/gizle/konumlandır arayüzü döner.
export function createCard() {
  const el = document.createElement('div');
  el.id = 'card';
  el.style.display = 'none';
  document.body.appendChild(el);

  function show(b, clientX, clientY, pinned) {
    const c = b._card;
    const val = c.value.toLocaleString('tr-TR');
    el.innerHTML = `
      <div class="card-hd" style="background:linear-gradient(135deg, ${c.owner.color}, ${c.owner.color}cc)">
        <span class="card-type">${c.type}</span>
        <span class="card-val">₺ ${val}</span>
      </div>
      <div class="card-bd">
        <div class="card-owner"><span class="dot" style="background:${c.owner.color}"></span>Sahibi: <b>${c.owner.name}</b></div>
        <div class="card-stats">
          <div><span>Kat</span><b>${c.levels}</b></div>
          <div><span>Taban</span><b>${c.area} m²</b></div>
          <div><span>No</span><b>#${b.id % 10000}</b></div>
        </div>
        ${pinned ? '<div class="card-pin">📌 sabitlendi — boşluğa tıkla</div>' : ''}
      </div>`;
    el.classList.toggle('pinned', !!pinned);
    el.style.display = 'block';
    // İmleç yakınına, ekran dışına taşmadan yerleştir.
    const w = 230, gap = 16;
    let x = clientX + gap, y = clientY + gap;
    if (x + w > window.innerWidth) x = clientX - w - gap;
    if (y + 150 > window.innerHeight) y = window.innerHeight - 160;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  }
  function hide() { el.style.display = 'none'; }
  return { show, hide };
}
