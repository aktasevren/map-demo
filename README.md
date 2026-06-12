# mağ — İzometrik 3-Bölge Mini Harita

GTA mini-harita tarzı izometrik 3B harita. İstanbul Anadolu yakasından 3 koordinatın
her birinin etrafında **100m yarıçaplı dairesel bir ada** oluşturulur. Veri
OpenStreetMap'ten otomatik çekilir, daireye sert kırpılır, ücretsiz (CC0) PBR
dokularla render edilir. Üstteki 1/2/3 ile adalar arasında geçilir.

## Akış

```
npm install
npm run fetch          # Overpass API → data/site-{1,2,3}.osm  (internet gerekir)
npm run fetch:assets   # Poly Haven CC0 dokular → public/assets/textures/  (internet gerekir)
npm run build:data     # parse + daireye kırp + temizle → public/data/site-{n}.json + sites.json
npm run dev            # tarayıcıda izometrik harita
npm test               # clip/geo birim testleri
```

`fetch` ve `fetch:assets` bir kez çalışır; sonrası tamamen yerel. Dokular eksikse
render düz renkle yine çalışır.

## Yapı

| Katman | Dosya |
|---|---|
| Site merkezleri | `scripts/osm/sites.config.js` |
| Veri çekme | `scripts/fetch-osm.mjs` (Overpass `around:100`) |
| Dairesel kırpma | `scripts/osm/clip.js` (polyline + polygon + nokta) |
| Özellik çıkarımı | `scripts/osm/{parse,geo,buildings,roads,areas,props}.js` |
| Derleme | `scripts/build-data.mjs` |
| Doku indirme | `scripts/assets/fetch-assets.mjs` |
| Render | `src/render/{scene,ground,roads,buildings,areas,props,textures,sites}.js` |

## Koordinatlar

1. `40.966312, 29.102778`
2. `40.986978, 29.125905`
3. `40.994806, 29.030325`

`sites.config.js` düzenlenip `fetch` + `build:data` tekrar çalıştırılarak değiştirilebilir.

Tasarım notları: `docs/superpowers/specs/2026-06-13-mag-izometrik-harita-design.md`
