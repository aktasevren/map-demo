// scripts/osm/elevation.js
// Yol kotları: köprü düğümleri yükseğe, tünel düğümleri alçağa sabitlenir; bağlı
// yol vertex'leri graf mesafesine göre EĞİMLE inip rampa oluşturur. Köprünün
// altından geçen yol topolojik olarak bağlı olmadığından (paylaşılan vertex yok)
// alçak kalır → köprü/alt geçit. dgncn yaklaşımının path-vertex'e uyarlanmışı.

export const BASE_Y = 0.34;   // zemin yol kotu (render ROAD_Y ile aynı)
const STEP = 6;               // metre / layer (köprü deck yüksekliği)
const TUNNEL_DEPTH = -2.4;    // tünel taban kotu
const SLOPE = 0.22;           // rampa eğimi (m yükseklik / m yatay)

const key = (p) => `${Math.round(p[0] / 0.5)}_${Math.round(p[1] / 0.5)}`;

// Her yola path ile hizalı r.heights dizisi ekler.
export function attachRoadHeights(roads) {
  const up = new Map(), down = new Map();
  const keysOf = new Map(); // r → [key,...]
  for (const r of roads) {
    const ks = r.path.map(key);
    keysOf.set(r, ks);
    for (const k of ks) if (!up.has(k)) { up.set(k, BASE_Y); down.set(k, BASE_Y); }
  }
  // Kaynaklar
  for (const r of roads) {
    const ks = keysOf.get(r);
    if (r.bridge) {
      const h = BASE_Y + Math.max(1, r.layer || 1) * STEP;
      for (const k of ks) up.set(k, Math.max(up.get(k), h));
    }
    if (r.tunnel) {
      for (const k of ks) down.set(k, Math.min(down.get(k), TUNNEL_DEPTH));
    }
  }
  // Kenarlar
  const edges = [];
  for (const r of roads) {
    const ks = keysOf.get(r);
    for (let i = 0; i < r.path.length - 1; i++) {
      const len = Math.hypot(r.path[i + 1][0] - r.path[i][0], r.path[i + 1][1] - r.path[i][1]);
      edges.push([ks[i], ks[i + 1], len]);
    }
  }
  // Gevşetme (Bellman-Ford): kot kaynaklardan uzaklaştıkça eğimle azalır.
  for (let it = 0; it < 80; it++) {
    let ch = false;
    for (const [u, v, len] of edges) {
      const drop = SLOPE * len;
      if (up.get(v) < up.get(u) - drop) { up.set(v, up.get(u) - drop); ch = true; }
      if (up.get(u) < up.get(v) - drop) { up.set(u, up.get(v) - drop); ch = true; }
      if (down.get(v) > down.get(u) + drop) { down.set(v, down.get(u) + drop); ch = true; }
      if (down.get(u) > down.get(v) + drop) { down.set(u, down.get(v) + drop); ch = true; }
    }
    if (!ch) break;
  }
  for (const r of roads) {
    r.heights = keysOf.get(r).map((k) => {
      const u = up.get(k), d = down.get(k);
      return u > BASE_Y ? u : (d < BASE_Y ? d : BASE_Y);
    });
  }
}
