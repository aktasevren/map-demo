// scripts/assets/fetch-assets.mjs
// Poly Haven'dan (CC0) PBR dokuları indirir → public/assets/textures/.
// Her doku: <name>_diff.jpg (+ _nor.jpg, _rough.jpg). Bir slug başarısız olursa
// uyarıp geçer; render zaten doku yoksa düz renge düşer.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'public/assets/textures');
mkdirSync(outDir, { recursive: true });

// yerel ad → Poly Haven slug (hepsi CC0).
const TEXTURES = {
  grass: 'aerial_grass_rock',
  asphalt: 'asphalt_02',
  concrete: 'concrete_floor_02',
  facade: 'concrete_wall_008',
  roof: 'roof_tiles_14',
};

const RES = '1k';
const credits = ['# Görsel Varlıklar — Kaynaklar (hepsi CC0)\n', 'Dokular: Poly Haven (https://polyhaven.com), CC0.\n'];

async function api(slug) {
  const res = await fetch(`https://api.polyhaven.com/files/${slug}`);
  if (!res.ok) throw new Error(`API ${res.status} (${slug})`);
  return res.json();
}

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`indirme ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  return buf.length;
}

for (const [name, slug] of Object.entries(TEXTURES)) {
  try {
    const files = await api(slug);
    const maps = {
      diff: files.Diffuse?.[RES]?.jpg?.url,
      nor: files.nor_gl?.[RES]?.jpg?.url,
      rough: files.Rough?.[RES]?.jpg?.url,
    };
    if (!maps.diff) throw new Error('diffuse bulunamadı');
    let total = 0;
    for (const [suffix, url] of Object.entries(maps)) {
      if (!url) continue;
      total += await download(url, resolve(outDir, `${name}_${suffix}.jpg`));
    }
    console.log(`✓ ${name} (${slug}) — ${(total / 1024).toFixed(0)} KB`);
    credits.push(`- ${name}: ${slug} — https://polyhaven.com/a/${slug}`);
  } catch (err) {
    console.warn(`! ${name} (${slug}) atlandı: ${err.message} → düz renge düşülecek`);
  }
}

writeFileSync(resolve(root, 'public/assets/CREDITS.md'), credits.join('\n') + '\n');
console.log('Bitti. (Eksik dokular varsa render düz renkle çalışır.)');
