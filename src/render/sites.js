// src/render/sites.js
import * as THREE from 'three';
import { buildGround } from './ground.js';
import { buildAreas } from './areas.js';
import { buildRoads } from './roads.js';
import { buildBuildings } from './buildings.js';
import { buildProps } from './props.js';
import { buildCenterMarker } from './marker.js';
import { setupPicker } from './picker.js';
import { enrich } from './cards.js';

// Site'a göre pin rengi.
const MARKER_COLORS = { 1: '#2f8fd6', 2: '#37b87a', 3: '#e8893a' };

// Tek bir adanın tüm geometrisini bir Group içinde kurar.
async function buildWorld(data, setStatus) {
  const root = new THREE.Group();
  const stages = [
    ['zemin', () => buildGround(data.meta.radius)],
    ['alanlar', () => buildAreas(data.areas)],
    ['yollar', () => buildRoads(data.roads)],
    ['binalar', () => buildBuildings(data.buildings)],
    ['aksesuar', () => buildProps(data.props)],
    ['işaret', () => buildCenterMarker(data.meta.radius, MARKER_COLORS[data.meta.id] || '#2f8fd6')],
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
  let loading = false;

  async function select(site, btn) {
    if (loading) return;
    loading = true;
    [...bar.children].forEach((b) => b.classList.toggle('active', b === btn));
    const data = await fetch(`/data/site-${site.id}.json`).then((r) => r.json());
    if (current) { ctx.scene.remove(current); disposeGroup(current); }
    current = await buildWorld(data, setStatus);
    ctx.scene.add(current);
    enrich(data.buildings);                       // mülkiyet/kart alanları
    picker.setScene(current, data.buildings);     // hover/tıkla seçim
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
