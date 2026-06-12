# mağ — İzometrik 3-Bölge Mini Harita (Tasarım)

**Tarih:** 2026-06-13
**Durum:** Onaylandı (brainstorming sonu)
**Referans proje:** `../dgncn` (dgncn-iso-map) — kanıtlanmış OSM→three.js izometrik boru hattı; bu projede sadeleştirilip yeniden yazılacak.

## Amaç

GTA mini-harita hissi veren, izometrik (ortho) bir 3B harita. İstanbul Anadolu yakasından 3 koordinatın her birinin etrafında **100m yarıçaplı dairesel bir "ada"** oluşturulur. Veri OpenStreetMap'ten otomatik çekilir, mümkün olduğunca temizlenir, ücretsiz (CC0) PBR doku ve glTF prop'larla güzelce render edilir. Kullanıcı haritada 3 ada arasında geçiş yapabilir.

## Koordinatlar

| # | Lat | Lon |
|---|-----|-----|
| 1 | 40.966312358819515 | 29.102778314712577 |
| 2 | 40.98697809406698  | 29.125905497949095 |
| 3 | 40.99480592807157  | 29.030325092753703 |

3 nokta birbirinden ~2–5 km uzakta. Her biri **ayrı, bağımsız bir mini dünya** (~200m çap) olarak işlenir; tek koordinat sisteminde birleştirilmez.

## Kararlar (brainstorming çıktısı)

1. **Harita yapısı:** 3 ayrı küçük dünya; haritada 1/2/3 seçici ile geçiş.
2. **Veri çekme:** Overpass API otomatik (`around:100,lat,lon`). Elle export yok.
3. **Kod tabanı:** `mağ/` içine sıfırdan, `dgncn`'i referans alarak; sadeleştirilmiş/iyileştirilmiş yeniden yazım.
4. **Daire kenarı:** Sert dairesel clip — geometri 100m sınırında tam kesilir; temiz yuvarlak ada kenarı.
5. **Görsel stil:** Gerçekçi PBR doku (ambientCG / Poly Haven CC0) — asfalt + cephe + çatı + kaldırım + çim; net şerit çizgileri; curb kenarı. Prop'lar Kenney / Quaternius CC0 glTF.

## Mimari — 3 Aşama

### Aşama 1 — Veri çekme: `scripts/fetch-osm.mjs`

Her koordinat için Overpass'a XML sorgusu:

```
[out:xml][timeout:60];
( nwr(around:100, LAT, LON); );
(._;>;);
out body qt;
```

- `around:100` → tam 100m yarıçap içindeki node/way/relation.
- `(._;>;)` → seçilen yolların tüm node'larını da getirir (geometri eksiksiz olsun; 100m dışına taşan kısımlar dahil, Aşama 2'de kırpılır).
- Çıktı: `data/site-1.osm`, `data/site-2.osm`, `data/site-3.osm`.
- Overpass'a nazik davran: istekler arası kısa bekleme, hata/timeout'ta tekrar deneme, ayna (mirror) endpoint seçeneği.
- Site merkezleri ve isimleri tek yerde tanımlı (`scripts/osm/sites.config.js`), tüm aşamalar buradan okur.

### Aşama 2 — Derleme + temizleme: `scripts/build-data.mjs`

Her site için:

1. `parse.js` ile OSM XML → {nodes, ways, relations}.
2. **origin = site merkez koordinatı** (bbox merkezi değil) → daire (0,0)'da ortalanır. `geo.js` equirectangular projeksiyon.
3. Özellik çıkarımı (dgncn'den port + sadeleştirme): `buildings.js`, `roads.js`, `areas.js`, `props.js`.
4. **Sert dairesel clip — `osm/clip.js` (yeni):**
   - Yollar (polyline): her segment 100m yarıçaplı çemberle kesişir; daire içindeki parçalar tutulur, sınırda tam kesilir.
   - Alan/bina (polygon): 100m disk'e karşı Sutherland–Hodgman kırpma (çember ~64-gen ile yaklaşıklanır). Tamamen dışarıdakiler atılır; sınırı kesenler kırpılır.
   - Prop'lar (nokta): merkeze uzaklık > 100m ise atılır.
5. **Temizleme:** sıfır/negatif alanlı poligon, eksik node'lu yol, çok kısa/dejenere geometri atılır; sadece gerekli alanlar JSON'a yazılır (gereksiz tag düşürülür); render edilmeyen yol sınıfları filtrelenir (`config.js` ROAD_CLASSES); node dedup.
6. Çıktı:
   - `public/data/site-1.json`, `site-2.json`, `site-3.json` — her biri `{ meta, buildings, roads, areas, props }`.
   - `public/data/sites.json` — indeks: her site için `{ id, name, center:{lat,lon}, counts }`.

### Aşama 3 — Render: `src/`

three.js izometrik ortho sahne (dgncn render yaklaşımı port + sadeleştirme):

- `render/scene.js` — izometrik ortho kamera, ışık, pan/zoom (grab-style), resize.
- `render/ground.js` — dairesel disk zemin (r=100m, çim/asfalt dokusu); disk dışı su/koyu kenar → ada görünümü.
- `render/roads.js` — yol yüzeyleri: asfalt PBR doku + net şerit çizgileri (beyaz ayraç, sarı orta), curb/kaldırım kenarı, düzgün kavşaklar; z-fighting'e karşı polygonOffset katmanlama.
- `render/buildings.js` — OSM footprint extrude (kat sayısına göre yükseklik) + kategoriye göre cephe/çatı dokusu.
- `render/areas.js` — park/çim/su/meydan poligonları, uygun dokular.
- `render/props.js` — instanced glTF prop'lar (ağaç, araba, lamba); CC0 modeller.
- `render/textures.js` — CC0 PBR doku/model yükleyici + atlas/önbellek.
- `render/sites.js` — 1/2/3 ada seçici UI; seçili site json'unu yükleyip sahneyi yeniden kurar.
- `src/main.js` — bootstrap: sites.json oku, varsayılan ada 1, seçiciyi bağla.

## Görsel varlıklar (CC0)

- **PBR doku:** ambientCG / Poly Haven (CC0). En az: `asphalt`, `concrete/curb`, `grass`, `building_facade`, `roof`. `public/assets/textures/` altında; indirme not'u/scripti `scripts/assets/`.
- **glTF prop:** Kenney City Kit / Quaternius (CC0): ağaç, araba, sokak lambası, bank. `public/assets/models/`.
- Tüm varlıklar CC0 → lisans derdi yok; kaynak ve sürüm `public/assets/CREDITS.md`'de.

## Kapsam dışı (YAGNI, v1)

- Araç navigasyonu / tıkla-git (dgncn'de var; v1'de yok).
- Trafik sinyalleri, oneway okları, yaya geçidi işaretleri.
- Bina iç mekânı, gündüz/gece döngüsü.

Bunlar gelecekte eklenebilir; mimari (graph üretimi vb.) bunları engellemeyecek şekilde temiz bırakılır ama v1'de üretilmez.

## Teknoloji / yapı

- Vite + three.js (dgncn ile aynı), `type: module`.
- Test: Vitest — saf mantık (clip, geo, parse, road/area çıkarımı) birim testli.
- Komutlar: `npm run fetch` (Overpass), `npm run build:data` (derleme), `npm run dev` (render), `npm test`.

## Modül sınırları (tek sorumluluk, bağımsız test)

| Modül | Ne yapar | Bağımlılık |
|---|---|---|
| `osm/sites.config.js` | 3 site merkez+isim | — |
| `osm/parse.js` | OSM XML → veri yapısı | fast-xml-parser |
| `osm/geo.js` | lat/lon → yerel metre, winding | — |
| `osm/clip.js` | daireye kırpma (polyline+polygon+nokta) | geo |
| `osm/buildings.js` `roads.js` `areas.js` `props.js` | özellik çıkarımı | parse, geo, config |
| `osm/config.js` | yol/bina varsayılanları, sınıf filtreleri | — |
| `render/*` | sahne, zemin, yol, bina, alan, prop, doku, site seçici | three.js |

## Başarı ölçütü

- `npm run fetch && npm run build:data && npm run dev` → 3 adadan biri ekranda, izometrik, dairesel temiz kenar, asfalt yollar net şeritlerle, dokulu binalar.
- 1/2/3 seçici adalar arası geçiş yapıyor.
- Birim testler (clip/geo/parse vb.) geçiyor.
