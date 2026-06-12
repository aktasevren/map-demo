// scripts/osm/sites.config.js
// 3 mini dünya: İstanbul Anadolu yakasından merkez koordinatlar.
// Tüm aşamalar (fetch, build) buradan okur — tek doğruluk kaynağı.

export const RADIUS_M = 1000; // her adanın yarıçapı (metre)

export const SITES = [
  { id: 1, name: 'Evren Haritası',    owner: 'Evren',    lat: 40.966312358819515, lon: 29.102778314712577 },
  { id: 2, name: 'Doğancan Haritası', owner: 'Doğancan', lat: 40.98697809406698,  lon: 29.125905497949095 },
  { id: 3, name: 'Ferhat Haritası',   owner: 'Ferhat',   lat: 40.99480592807157,  lon: 29.030325092753703 },
];
