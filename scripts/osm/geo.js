// scripts/osm/geo.js
// Eşdik dörtgen (equirectangular) projeksiyon: 100m'lik bir bölge için fazlasıyla yeterli.
// x = doğu (+), z = güney (+). Three.js'te z güneye baktığı için kuzey -z olur.
// origin = site MERKEZİ → merkez koordinat (0,0)'a düşer, daire orada ortalanır.

const M_PER_DEG_LAT = 110540;
const M_PER_DEG_LON_EQ = 111320;

export function makeProjector(origin) {
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  return function project(lat, lon) {
    const x = (lon - origin.lon) * M_PER_DEG_LON_EQ * cosLat;
    const z = -(lat - origin.lat) * M_PER_DEG_LAT;
    return [x, z];
  };
}

export function dist([x1, z1], [x2, z2]) {
  return Math.hypot(x1 - x2, z1 - z2);
}

export function signedArea(points) {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[(i + 1) % points.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function ensureWinding(points, dir) {
  const area = signedArea(points);
  const isCCW = area > 0;
  const wantCCW = dir === 'ccw';
  return isCCW === wantCCW ? points.slice() : points.slice().reverse();
}
