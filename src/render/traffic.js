// src/render/traffic.js
// Yollarda rastgele trafik: farklı renkte arabalar daire SINIRINDAKİ giriş/çıkış
// noktalarından spawn olur, yol ağında (graf) dolaşır, sınıra varınca çıkar.
import * as THREE from 'three';

// Araç geçen yol sınıfları (yaya/patika hariç).
const VEHICLE = new Set([
  'trunk', 'primary', 'secondary', 'tertiary', 'tertiary_link',
  'unclassified', 'residential', 'living_street', 'service',
]);

const ROAD_Y = 0.34;       // yol yüzeyi
const CAR_COLORS = [
  0xe23b3b, 0x2f7fe0, 0xf2b134, 0x37b86a, 0xe8731f, 0x8e44d8,
  0x16b5c4, 0xe24f8b, 0xffffff, 0x2c3138, 0x9bd133, 0xc0392b,
];

// --- Paylaşılan araba geometrileri/materyalleri (bir kez) ---
const bodyGeo = new THREE.BoxGeometry(1.8, 0.7, 3.8);
const cabinGeo = new THREE.BoxGeometry(1.5, 0.6, 1.8);
const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10).rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.8 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x223044, roughness: 0.3, metalness: 0.2 });
const bodyMats = CAR_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.25 }));

function makeCar() {
  const g = new THREE.Group();
  const mat = bodyMats[(Math.random() * bodyMats.length) | 0];
  const body = new THREE.Mesh(bodyGeo, mat); body.position.y = 0.75;
  const cabin = new THREE.Mesh(cabinGeo, glassMat); cabin.position.set(0, 1.25, -0.2);
  g.add(body, cabin);
  const wy = 0.4;
  for (const [wx, wz] of [[0.95, 1.2], [-0.95, 1.2], [0.95, -1.2], [-0.95, -1.2]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat); w.position.set(wx, wy, wz); g.add(w);
  }
  return g;
}

const key = (p) => `${Math.round(p[0])}_${Math.round(p[1])}`; // 1m ızgaraya yapıştır
function pathLen(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

// Polyline boyunca `dist` mesafedeki konum + yön (birim).
function sampleLine(line, dist) {
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    if (acc + segLen >= dist) {
      const t = (dist - acc) / segLen;
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
        dx: (b[0] - a[0]) / segLen, dz: (b[1] - a[1]) / segLen };
    }
    acc += segLen;
  }
  const a = line[line.length - 2], b = line[line.length - 1];
  const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: b[0], z: b[1], dx: (b[0] - a[0]) / segLen, dz: (b[1] - a[1]) / segLen };
}

export function setupTraffic(ctx, data) {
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
    const e = { a, b, fwd: r.path, rev: r.path.slice().reverse(), len: pathLen(r.path) };
    edges.push(e);
    a.adj.push({ e, dir: 1 });               // a→b
    if (!r.oneway) b.adj.push({ e, dir: -1 }); // b→a (tek yön değilse)
  }

  const radius = data.meta.radius;
  const onBoundary = (v) => Math.abs(Math.hypot(v.pos[0], v.pos[1]) - radius) < 4;
  const entries = [...verts.values()].filter((v) => v.adj.length && onBoundary(v));

  const group = new THREE.Group();
  ctx.scene.add(group);
  const cars = [];
  const MAX = Math.min(70, Math.max(12, Math.round(edges.length / 22)));

  function setEdge(car, choice) {
    const { e, dir } = choice;
    car.edge = e; car.line = dir === 1 ? e.fwd : e.rev; car.len = e.len;
    car.from = dir === 1 ? e.a : e.b; car.to = dir === 1 ? e.b : e.a;
    car.prog = 0;
  }

  function chooseNext(v, cameEdge) {
    const opts = v.adj.filter((o) => o.e !== cameEdge);
    const pool = opts.length ? opts : v.adj; // çıkmaz → U dönüşüne izin ver
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  }

  function spawn() {
    if (!entries.length || cars.length >= MAX) return;
    const v = entries[(Math.random() * entries.length) | 0];
    const start = v.adj[(Math.random() * v.adj.length) | 0];
    const mesh = makeCar();
    group.add(mesh);
    const car = { mesh, speed: 6 + Math.random() * 7, hops: 0 };
    setEdge(car, start);
    cars.push(car);
  }

  function despawn(car) {
    group.remove(car.mesh);
    const i = cars.indexOf(car);
    if (i >= 0) cars.splice(i, 1);
  }

  let timer = 0, interval = 0.5;
  function update(dt) {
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
      const s = sampleLine(car.line, car.prog);
      car.mesh.position.set(s.x, ROAD_Y, s.z);
      car.mesh.rotation.y = Math.atan2(s.dx, s.dz);
    }
  }

  const unsub = ctx.onUpdate(update);
  // Başlangıçta birkaç araba serpiştir (boş yol durmasın).
  for (let i = 0; i < Math.min(MAX, 10); i++) spawn();

  return {
    dispose() {
      unsub();
      for (const c of [...cars]) despawn(c);
      ctx.scene.remove(group);
    },
  };
}
