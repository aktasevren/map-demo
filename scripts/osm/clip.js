// scripts/osm/clip.js
// 100m yarıçaplı daireye SERT kırpma. Origin (0,0) merkezli daire varsayılır.
//  - nokta  : merkeze uzaklık > R ise atılır
//  - polyline (yol): daire içindeki parçalara bölünür, sınırda tam kesilir
//  - polygon (bina/alan): dairenin ~64-gen yaklaşımına Sutherland–Hodgman ile kırpılır
// Sonuç: tertemiz yuvarlak ada kenarı (GTA mini-harita hissi).

export function insideCircle([x, z], R) {
  return x * x + z * z <= R * R;
}

// a→b doğru parçasının daireyle kesişim t değerleri (0..1 arası), artan sırada.
function segCircleParams(a, b, R) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const A = dx * dx + dz * dz;
  if (A === 0) return [];
  const B = 2 * (a[0] * dx + a[1] * dz);
  const C = a[0] * a[0] + a[1] * a[1] - R * R;
  const disc = B * B - 4 * A * C;
  if (disc <= 0) return []; // teğet veya kesişmiyor → kenar parçası sayma
  const s = Math.sqrt(disc);
  const t0 = (-B - s) / (2 * A);
  const t1 = (-B + s) / (2 * A);
  const out = [];
  if (t0 > 1e-9 && t0 < 1 - 1e-9) out.push(t0);
  if (t1 > 1e-9 && t1 < 1 - 1e-9) out.push(t1);
  return out;
}

function lerp(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Polyline'ı daireye kırp → daire içinde kalan kopuk parçaların listesi.
export function clipPolylineCircle(path, R) {
  const runs = [];
  let cur = [];
  const flush = () => { if (cur.length >= 2) runs.push(cur); cur = []; };

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const ai = insideCircle(a, R), bi = insideCircle(b, R);

    if (ai && bi) {
      if (!cur.length) cur.push(a);
      cur.push(b);
    } else if (ai && !bi) {
      const ts = segCircleParams(a, b, R);
      const t = ts[ts.length - 1] ?? 1; // çıkış noktası
      if (!cur.length) cur.push(a);
      cur.push(lerp(a, b, t));
      flush();
    } else if (!ai && bi) {
      const ts = segCircleParams(a, b, R);
      const t = ts[0] ?? 0; // giriş noktası
      flush();
      cur.push(lerp(a, b, t), b);
    } else {
      // İki uç da dışarıda: parça daireyi bir kiriş gibi kesiyor olabilir.
      const ts = segCircleParams(a, b, R);
      flush();
      if (ts.length === 2) runs.push([lerp(a, b, ts[0]), lerp(a, b, ts[1])]);
    }
  }
  flush();
  return runs;
}

// Daireyi yaklaşıklayan dışbükey çokgen (CCW). SH kırpma için kullanılır.
function circlePolygon(R, segments) {
  const v = [];
  for (let i = 0; i < segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    v.push([Math.cos(a) * R, Math.sin(a) * R]);
  }
  return v;
}

// Yönlü kenar e1→e2'nin SOL tarafı (CCW dışbükey çokgende iç taraf).
function inside(p, e1, e2) {
  return (e2[0] - e1[0]) * (p[1] - e1[1]) - (e2[1] - e1[1]) * (p[0] - e1[0]) >= 0;
}

function intersect(p1, p2, e1, e2) {
  const A1 = p2[1] - p1[1], B1 = p1[0] - p2[0], C1 = A1 * p1[0] + B1 * p1[1];
  const A2 = e2[1] - e1[1], B2 = e1[0] - e2[0], C2 = A2 * e1[0] + B2 * e1[1];
  const det = A1 * B2 - A2 * B1;
  if (det === 0) return p2.slice();
  return [(B2 * C1 - B1 * C2) / det, (A1 * C2 - A2 * C1) / det];
}

// Sutherland–Hodgman: çokgeni daireye (çokgen yaklaşımına) kırp.
export function clipPolygonCircle(poly, R, segments = 64) {
  if (poly.length < 3) return [];
  const clip = circlePolygon(R, segments);
  let output = poly.slice();
  for (let i = 0; i < clip.length; i++) {
    const e1 = clip[i], e2 = clip[(i + 1) % clip.length];
    const input = output;
    output = [];
    for (let j = 0; j < input.length; j++) {
      const cur = input[j], prev = input[(j + input.length - 1) % input.length];
      const curIn = inside(cur, e1, e2), prevIn = inside(prev, e1, e2);
      if (curIn) {
        if (!prevIn) output.push(intersect(prev, cur, e1, e2));
        output.push(cur);
      } else if (prevIn) {
        output.push(intersect(prev, cur, e1, e2));
      }
    }
    if (output.length < 3) return []; // tamamen dışarıda
  }
  return output;
}
