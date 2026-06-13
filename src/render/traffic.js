// src/render/traffic.js
// Yollarda rastgele trafik: farklı renkte arabalar daire SINIRINDAKİ giriş/çıkış
// noktalarından spawn olur, yol ağında (graf) dolaşır, sınıra varınca çıkar.
import * as THREE from 'three';

// Araç geçen yol sınıfları → trafik ağırlığı. Anayollarda (trunk/primary/
// secondary) çok daha fazla araba: spawn ve kavşak seçimleri buna göre.
const WEIGHT = {
  trunk: 8, primary: 7, secondary: 5, tertiary: 2.6, tertiary_link: 2,
  unclassified: 1.4, residential: 1, living_street: 0.9, service: 0.7,
};
const VEHICLE = new Set(Object.keys(WEIGHT));

const ROAD_Y = 0.34;       // yol yüzeyi
const CAR_COLORS = [
  0xe23b3b, 0x2f7fe0, 0xf2b134, 0x37b86a, 0xe8731f, 0x8e44d8,
  0x16b5c4, 0xe24f8b, 0xffffff, 0x2c3138, 0x9bd133, 0xc0392b,
  0xff5ba0, 0x00c2a8, 0xffd21e, 0x6a5cff, 0xff8a3d, 0x1abc4b,
  0x3db8ff, 0xb5179e,
];

// --- Paylaşılan araba geometrileri/materyalleri (bir kez) ---
const bodyGeo = new THREE.BoxGeometry(1.8, 0.7, 3.8);
const cabinGeo = new THREE.BoxGeometry(1.5, 0.6, 1.8);
const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10).rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.8 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x223044, roughness: 0.3, metalness: 0.2 });
const bodyMats = CAR_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.25 }));

// Polis: beyaz gövde + tepe lambası (kırmızı/mavi yanıp söner). Işık materyalleri
// PAYLAŞILIR → her karede ikisini güncelleyerek tüm polisler senkron flaşlar.
const policeBodyMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.4, metalness: 0.2 });
const barBaseMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6 });
const redLightMat = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff0000, emissiveIntensity: 1.6 });
const blueLightMat = new THREE.MeshStandardMaterial({ color: 0x3060ff, emissive: 0x1530ff, emissiveIntensity: 0.12 });
const barBaseGeo = new THREE.BoxGeometry(1.4, 0.18, 0.55);
const lightGeo = new THREE.BoxGeometry(0.55, 0.24, 0.55);

const CAR_SCALE = 2.2; // üstten/uzaktan görünür olsun (stilize)

function makeCar(police) {
  const g = new THREE.Group();
  const mat = police ? policeBodyMat : bodyMats[(Math.random() * bodyMats.length) | 0];
  const body = new THREE.Mesh(bodyGeo, mat); body.position.y = 0.75;
  const cabin = new THREE.Mesh(cabinGeo, glassMat); cabin.position.set(0, 1.25, -0.2);
  g.add(body, cabin);
  const wy = 0.4;
  for (const [wx, wz] of [[0.95, 1.2], [-0.95, 1.2], [0.95, -1.2], [-0.95, -1.2]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat); w.position.set(wx, wy, wz); g.add(w);
  }
  if (police) {
    g.add(new THREE.Mesh(barBaseGeo, barBaseMat).translateY(1.62));
    const red = new THREE.Mesh(lightGeo, redLightMat); red.position.set(-0.4, 1.74, 0);
    const blue = new THREE.Mesh(lightGeo, blueLightMat); blue.position.set(0.4, 1.74, 0);
    g.add(red, blue);
  }
  g.scale.setScalar(CAR_SCALE);
  return g;
}

const key = (p) => `${Math.round(p[0])}_${Math.round(p[1])}`; // 1m ızgaraya yapıştır
function pathLen(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

// Polyline boyunca `dist` mesafedeki konum + yön (birim) + kot (y).
function sampleLine(line, hgt, dist) {
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    if (acc + segLen >= dist) {
      const t = (dist - acc) / segLen;
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
        y: hgt[i - 1] + (hgt[i] - hgt[i - 1]) * t,
        dx: (b[0] - a[0]) / segLen, dz: (b[1] - a[1]) / segLen };
    }
    acc += segLen;
  }
  const n = line.length - 1, a = line[n - 1], b = line[n];
  const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: b[0], z: b[1], y: hgt[n], dx: (b[0] - a[0]) / segLen, dz: (b[1] - a[1]) / segLen };
}

export function setupTraffic(ctx, data, offset = [0, 0]) {
  // --- Graf kur: düğümler (kavşak) + kenarlar (yol) ---
  const verts = new Map();
  const getV = (p) => {
    const k = key(p);
    let v = verts.get(k);
    if (!v) { v = { pos: p, adj: [] }; verts.set(k, v); }
    return v;
  };
  const edges = [];
  for (const r of data.roads) {
    if (!VEHICLE.has(r.class) || r.path.length < 2) continue;
    const a = getV(r.path[0]), b = getV(r.path[r.path.length - 1]);
    if (a === b) continue;
    const w = WEIGHT[r.class] || 1;
    const hs = r.heights && r.heights.length === r.path.length ? r.heights : r.path.map(() => ROAD_Y);
    const e = { a, b, fwd: r.path, rev: r.path.slice().reverse(), fh: hs, rh: hs.slice().reverse(), len: pathLen(r.path), cls: r.class, w };
    edges.push(e);
    a.adj.push({ e, dir: 1 });               // a→b
    if (!r.oneway) b.adj.push({ e, dir: -1 }); // b→a (tek yön değilse)
  }

  const radius = data.meta.radius;
  const onBoundary = (v) => Math.abs(Math.hypot(v.pos[0], v.pos[1]) - radius) < 4;
  const withAdj = [...verts.values()].filter((v) => v.adj.length);

  // Tüm geçerli başlangıçlar {v,e,dir} — anayol ağırlığına göre seçilir.
  const allChoices = [];
  for (const v of withAdj) for (const c of v.adj) allChoices.push({ v, e: c.e, dir: c.dir });
  const boundaryChoices = allChoices.filter((c) => onBoundary(c.v));

  const group = new THREE.Group();
  group.position.set(offset[0], 0, offset[1]); // ada gerçek konumuna kaydır
  ctx.scene.add(group);
  const cars = [];
  const MAX = Math.min(150, Math.max(30, Math.round(edges.length / 11)));

  // Ağırlıklı rastgele seçim (anayollarda çok daha fazla araba).
  function weightedPick(items, wfn) {
    let total = 0;
    for (const it of items) total += wfn(it);
    if (total <= 0) return items[(Math.random() * items.length) | 0];
    let r = Math.random() * total;
    for (const it of items) { r -= wfn(it); if (r <= 0) return it; }
    return items[items.length - 1];
  }

  function setEdge(car, choice) {
    const { e, dir } = choice;
    car.edge = e; car.line = dir === 1 ? e.fwd : e.rev; car.hgt = dir === 1 ? e.fh : e.rh; car.len = e.len;
    car.from = dir === 1 ? e.a : e.b; car.to = dir === 1 ? e.b : e.a;
    car.prog = 0;
  }

  function chooseNext(v, cameEdge) {
    const opts = v.adj.filter((o) => o.e !== cameEdge);
    const pool = opts.length ? opts : v.adj; // çıkmaz → U dönüşüne izin ver
    if (!pool.length) return null;
    return weightedPick(pool, (o) => o.e.w); // kavşakta anayolu tercih et
  }

  function spawnChoice(choice, randomProgress) {
    if (cars.length >= MAX) return;
    const police = Math.random() < 0.12;              // ~%12 polis
    const mesh = makeCar(police);
    group.add(mesh);
    const speed = (6 + Math.random() * 7) * (police ? 1.7 : 1); // polis daha hızlı
    const car = { mesh, speed, hops: 0 };
    setEdge(car, choice);
    if (randomProgress) car.prog = Math.random() * car.len; // ağa dağıt
    cars.push(car);
  }
  // Sürekli akış: sınırdan, anayol ağırlıklı (w² → anayolda çok daha yoğun).
  const spawn = () => boundaryChoices.length && spawnChoice(weightedPick(boundaryChoices, (c) => c.e.w * c.e.w), false);

  function despawn(car) {
    group.remove(car.mesh);
    const i = cars.indexOf(car);
    if (i >= 0) cars.splice(i, 1);
  }

  let timer = 0, interval = 0.5, blink = 0;
  function update(dt) {
    // Polis tepe lambası flaşı (paylaşılan materyaller → tüm polisler senkron).
    blink += dt;
    const on = (blink % 0.52) < 0.26;
    redLightMat.emissiveIntensity = on ? 1.7 : 0.12;
    blueLightMat.emissiveIntensity = on ? 0.12 : 1.7;

    timer += dt;
    while (timer >= interval) {
      timer -= interval;
      interval = 0.35 + Math.random() * 0.9;
      spawn();
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i];
      car.prog += car.speed * dt;
      let dead = false;
      while (car.prog >= car.len) {
        const v = car.to;
        if (onBoundary(v) || car.hops > 60) { dead = true; break; } // çıkış / ömür sonu
        const next = chooseNext(v, car.edge);
        if (!next) { dead = true; break; }
        const carry = car.prog - car.len;
        setEdge(car, next);
        car.prog = carry; car.hops++;
      }
      if (dead) { despawn(car); continue; }
      const s = sampleLine(car.line, car.hgt, car.prog);
      car.mesh.position.set(s.x, s.y, s.z); // yol kotunu izle (köprü/alt geçit)
      car.mesh.rotation.y = Math.atan2(s.dx, s.dz);
    }
  }

  const unsub = ctx.onUpdate(update);
  // Başlangıçta ağa dağıt (anayol ağırlıklı) → anında her yerde, ana yollarda yoğun.
  for (let i = 0; i < MAX; i++) {
    if (!allChoices.length) break;
    spawnChoice(weightedPick(allChoices, (c) => c.e.w * c.e.w), true);
  }

  return {
    dispose() {
      unsub();
      for (const c of [...cars]) despawn(c);
      ctx.scene.remove(group);
    },
  };
}
