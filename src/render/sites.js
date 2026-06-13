// src/render/sites.js
import * as THREE from 'three';
import { buildGround } from './ground.js';
import { buildAreas } from './areas.js';
import { buildRoads } from './roads.js';
import { buildBuildings } from './buildings.js';
import { buildProps } from './props.js';
import { buildCenterMarker } from './marker.js';
import { setupPicker } from './picker.js';
import { enrichHouse } from './cards.js';
import { buildHeroHouse } from './houses.js';
import { setupTraffic } from './traffic.js';

// Site'a göre pin rengi.
const MARKER_COLORS = { 1: '#2f8fd6', 2: '#37b87a', 3: '#e8893a' };

function centroid(outline) {
  let x = 0, z = 0;
  for (const p of outline) { x += p[0]; z += p[1]; }
  return [x / outline.length, z / outline.length];
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Merkeze (0,0 = verilen koordinat) en yakın bina = sahibin evi.
// Önce origin'i İÇİNDE bulunduran bina, yoksa merkezi en yakın olan.
function ownerHouse(buildings) {
  let best = null, bestD = Infinity;
  for (const b of buildings) {
    if (b.outline.length < 3) continue;
    if (pointInPoly(0, 0, b.outline)) return b;
    const [cx, cz] = centroid(b.outline);
    const d = cx * cx + cz * cz;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

// Sahibin evini altın çerçeveyle kalıcı işaretle (bulması kolay olsun).
function houseOutline(b) {
  const y = Math.max(3, b.levels * 3) + 0.25;
  const pts = [];
  for (const [x, z] of b.outline) pts.push(x, y, z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const loop = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0xffd24a }));
  loop.material.depthTest = false; loop.renderOrder = 997;
  return loop;
}

// Tek bir adanın tüm geometrisini bir Group içinde kurar (hero ev hariç).
async function buildWorld(data, setStatus) {
  const root = new THREE.Group();
  const stages = [
    ['zemin', () => buildGround(data.meta.radius)],
    ['alanlar', () => buildAreas(data.areas)],
    ['yollar', () => buildRoads(data.roads)],
    ['binalar', () => buildBuildings(data.buildings)],
    ['aksesuar', () => buildProps(data.props)],
  ];
  for (const [name, fn] of stages) {
    setStatus(`${data.meta.name}: ${name} oluşturuluyor…`);
    root.add(await fn());
  }
  return root;
}

// Belleği boşalt (geometry/material dispose).
function disposeGroup(group) {
  group.traverse((o) => {
    if (o.userData && o.userData.shared) return; // paylaşılan instanced varlıkları koru
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose?.();
        m.dispose();
      }
    }
  });
}

// Ada seçici: butonları kur, geçişte eski dünyayı söküp yenisini yükle.
export function setupSites(ctx, index, setStatus, setInfo) {
  const bar = document.getElementById('sites');
  const picker = setupPicker(ctx);
  let current = null;
  let traffic = null;
  let markerUnsub = null;
  let loading = false;

  async function select(site, btn) {
    if (loading) return;
    loading = true;
    [...bar.children].forEach((b) => b.classList.toggle('active', b === btn));
    const data = await fetch(`/data/site-${site.id}.json`).then((r) => r.json());
    if (traffic) { traffic.dispose(); traffic = null; }
    if (markerUnsub) { markerUnsub(); markerUnsub = null; }
    if (current) { ctx.scene.remove(current); disposeGroup(current); }

    // Sahibin TEK evini önce seç: sıradan ev sürüsünden çıkar (_hero).
    const house = ownerHouse(data.buildings);
    if (house) { house._hero = true; enrichHouse(house, data.meta.owner); }

    current = await buildWorld(data, setStatus);

    // Hero evi ayrı, daha büyük 3D modelle ekle (referansı picker'a ver).
    let heroGroup = null;
    if (house) {
      heroGroup = await buildHeroHouse(house, data.meta.owner);
      current.add(heroGroup);
      current.add(houseOutline(house));   // altın kalıcı çerçeve
    }

    // Sahibin adını taşıyan, süzülen isim levhası (evin üstünde).
    const marker = buildCenterMarker({
      name: data.meta.owner || data.meta.name,
      color: MARKER_COLORS[data.meta.id] || '#2f8fd6',
      radius: data.meta.radius,
    });
    current.add(marker.group);
    markerUnsub = ctx.onUpdate(marker.update);

    ctx.scene.add(current);

    // Sadece sahibin evi tıklanabilir/kartlı (sadece hero modeli raycast'lenir).
    picker.setScene(heroGroup, house || null);

    traffic = setupTraffic(ctx, data); // yollarda rastgele trafik
    ctx.focusOn(0, 0);
    ctx.fitToRadius(data.meta.radius);
    const c = data.meta.counts;
    setInfo(`<b>${data.meta.name}</b> · bina:${c.buildings} yol:${c.roads} alan:${c.areas} aksesuar:${c.props}`
      + `<br><small>sürükle: kaydır · tekerlek: yakınlaş</small>`);
    setStatus('');
    loading = false;
  }

  index.forEach((site, i) => {
    const btn = document.createElement('button');
    btn.textContent = site.id;
    btn.title = site.name;
    btn.addEventListener('click', () => select(site, btn));
    bar.appendChild(btn);
    if (i === 0) select(site, btn);
  });
}
