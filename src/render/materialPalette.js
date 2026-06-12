// src/render/materialPalette.js
// Medieval ev modellerinin materyal İSİMLERİNDEN canlı renk eşlemesi
// (glb'lerde renk gri kalmış ama isimler anlamlı: Wood, RoofTiles, WindowYellow,
// DarkPlaster, GreyBricks...). İlk eşleşen kural kazanır — sıra önemli.
import * as THREE from 'three';

const RULES = [
  [/door/i, 0x6f4124],                       // kapı (koyu ahşap)
  [/roof|tile/i, 0xc24a30],                  // çatı kiremidi (kiremit kırmızısı)
  [/window.*(yellow|warm|lit|gold)/i, 0xffd45e], // sıcak ışıklı pencere
  [/window.*blue/i, 0x66b2d8],               // mavi cam
  [/window.*(dark|broken|black|night)/i, 0x39434f], // koyu pencere
  [/window|glass/i, 0x9ec9da],               // genel cam
  [/dark.?plaster/i, 0xc7a878],              // koyu sıva
  [/plaster|stucco|wall/i, 0xeaddc2],        // sıva (krem)
  [/brick/i, 0xb1573e],                      // tuğla (kırmızımsı) — grey'den önce
  [/timber|wood|plank|beam|log/i, 0x8a5a32], // ahşap kahve
  [/stone|rock|marble|cobble/i, 0x9d978c],   // taş
  [/rust/i, 0xa86a3c],                       // pas
  [/metal|iron|steel|tin|copper/i, 0x8893a0],// metal
  [/grey|gray|concrete|cement/i, 0xb0aca3],  // gri/beton
];
const DEFAULT = 0xd8c9ad;

const cache = new Map();

export function colorForName(name = '') {
  if (cache.has(name)) return cache.get(name);
  let hex = DEFAULT;
  for (const [re, c] of RULES) { if (re.test(name)) { hex = c; break; } }
  const col = new THREE.Color(hex);
  cache.set(name, col);
  return col;
}
