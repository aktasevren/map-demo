// src/render/sites.js
import * as THREE from 'three';
import { buildGround, buildOcean } from './ground.js';
import { buildAreas } from './areas.js';
import { buildRoads } from './roads.js';
import { buildBuildings } from './buildings.js';
import { buildProps } from './props.js';
import { buildCenterMarker } from './marker.js';
import { setupPicker } from './picker.js';
import { enrichHouse } from './cards.js';
import { buildHeroHouse } from './houses.js';
import { setupTraffic } from './traffic.js';
import { setupMinimap } from './minimap.js';

// Site'a göre renk.
const MARKER_COLORS = { 1: '#2f8fd6', 2: '#37b87a', 3: '#e8893a' };

// İstemci tarafı eşdik dörtgen projeksiyon (ortak origin'e göre).
const M_LAT = 110540, M_LON = 111320;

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
    ['zemin', () => buildGround(data.meta.radius, { ocean: false })], // okyanus ortak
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

// 3 adayı GERÇEK konumlarına göre tek haritada kurar.
export async function setupSites(ctx, index, setStatus, setInfo) {
  const picker = setupPicker(ctx);
  const sitesBar = document.getElementById('sites');
  if (sitesBar) sitesBar.style.display = 'none'; // 1/2/3 geçişi yok

  setStatus('veriler yükleniyor…');
  const datas = await Promise.all(index.map((s) => fetch(`/data/site-${s.id}.json`).then((r) => r.json())));

  // Ortak origin = merkezlerin ortalaması → projeksiyon ve ofsetler.
  const origin = {
    lat: datas.reduce((a, d) => a + d.meta.center.lat, 0) / datas.length,
    lon: datas.reduce((a, d) => a + d.meta.center.lon, 0) / datas.length,
  };
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  const project = (lat, lon) => [(lon - origin.lon) * M_LON * cosLat, -(lat - origin.lat) * M_LAT];

  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const d of datas) {
    const [ox, oz] = project(d.meta.center.lat, d.meta.center.lon);
    d._off = [ox, oz];
    const r = d.meta.radius;
    minX = Math.min(minX, ox - r); maxX = Math.max(maxX, ox + r);
    minZ = Math.min(minZ, oz - r); maxZ = Math.max(maxZ, oz + r);
  }

  ctx.scene.add(buildOcean(minX, minZ, maxX, maxZ));
  ctx.setShadows(false); // birleşik harita çok geniş → gölge haritası işe yaramaz

  const islands = [], heroes = [];
  for (const data of datas) {
    const [ox, oz] = data._off;
    const owner = data.meta.owner || data.meta.name;
    const color = MARKER_COLORS[data.meta.id] || '#2f8fd6';

    // Sahibin evini önce seç (sıradan ev sürüsünden çıksın).
    const house = ownerHouse(data.buildings);
    if (house) { house._hero = true; enrichHouse(house, owner); }

    const g = await buildWorld(data, setStatus);
    g.position.set(ox, 0, oz); // gerçek konum

    if (house) {
      const heroGroup = await buildHeroHouse(house, owner);
      g.add(heroGroup);
      g.add(houseOutline(house));
      heroes.push({ object: heroGroup, house });
    }
    const marker = buildCenterMarker({ name: owner, color, radius: data.meta.radius });
    g.add(marker.group);
    ctx.onUpdate(marker.update);

    ctx.scene.add(g);
    setupTraffic(ctx, data, [ox, oz]); // her ada kendi konumunda trafik

    islands.push({ name: data.meta.name, owner, color, ox, oz, radius: data.meta.radius });
  }

  picker.setTargets(heroes);
  ctx.fitBounds(minX, minZ, maxX, maxZ);
  setupMinimap(ctx, islands, { minX, minZ, maxX, maxZ });
  setInfo(`<b>İstanbul</b> — ${islands.map((i) => i.owner).join(' · ')}`
    + '<br><small>sürükle: kaydır · tekerlek: yakınlaş · sağ alt: mini harita</small>');
  setStatus('');
}
