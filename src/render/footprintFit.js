// src/render/footprintFit.js
// Bir ev modelini, bina footprint'inin YÖNLÜ sınır kutusuna iki eksende birden
// sığacak şekilde konumlandırma/ölçek/dönüş hesaplar. Böylece model kendi
// footprint'ini aşmaz → komşu evlerle çatı/duvar çakışması olmaz.

// Outline'ın en uzun kenarının açısı (yön hizası için).
export function longestEdgeAngle(outline) {
  let best = 0, bestLen = -1;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = dx * dx + dz * dz;
    if (len > bestLen) { bestLen = len; best = Math.atan2(dz, dx); }
  }
  return best;
}

// Footprint'i en uzun kenara göre döndürüp yönlü genişlik/derinlik + merkez verir.
function orientedFootprint(outline) {
  const angle = longestEdgeAngle(outline);
  const ca = Math.cos(angle), sa = Math.sin(angle);
  let minu = Infinity, maxu = -Infinity, minv = Infinity, maxv = -Infinity;
  let cx = 0, cz = 0;
  for (const [x, z] of outline) {
    const u = x * ca + z * sa;     // kenar yönü
    const v = -x * sa + z * ca;    // dik yön
    if (u < minu) minu = u; if (u > maxu) maxu = u;
    if (v < minv) minv = v; if (v > maxv) maxv = v;
    cx += x; cz += z;
  }
  return {
    along: maxu - minu, across: maxv - minv, angle,
    cx: cx / outline.length, cz: cz / outline.length,
  };
}

// size = model bbox (THREE.Vector3). opts: gap (sığma payı), max (mutlak en büyük en).
// Döner: { cx, cz, s, rotY, along, across } veya çok küçükse null.
export function fitTransform(outline, size, { gap = 0.9, max = 16 } = {}) {
  if (outline.length < 3) return null;
  const f = orientedFootprint(outline);
  if (f.along < 2 || f.across < 1.5) return null;          // çok küçük → atla
  const modelLong = Math.max(size.x, size.z) || 1;
  const modelShort = Math.min(size.x, size.z) || 1;
  let s = Math.min(f.along / modelLong, f.across / modelShort) * gap;
  s = Math.min(s, max / modelLong);                         // mutlak üst sınır
  if (!(s > 0)) return null;
  const modelLongIsX = size.x >= size.z;
  const rotY = -f.angle + (modelLongIsX ? 0 : Math.PI / 2); // uzun ekseni kenara hizala
  return { cx: f.cx, cz: f.cz, s, rotY, along: f.along, across: f.across };
}
