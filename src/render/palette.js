// src/render/palette.js
// Doku yoksa veya tint için kullanılan renkler.
export const AREA_COLORS = {
  park: 0x88d97e, playground: 0xa6e596, pitch: 0x66bf63,
  grass: 0x9bdd84, forest: 0x5cb469, scrub: 0x9ccf80,
  water: 0x53bcde, parking: 0xc3c0b4, square: 0xd6c9a8,
  commercial: 0xe2d6c0, residential: 0xd5ddc6, industrial: 0xd0c8b8,
};

export const BUILDING_COLORS = {
  residential: 0xe8c9a0, house: 0xe8c9a0, detached: 0xe8c9a0, terrace: 0xe3bfa0,
  apartments: 0xd8c4a4, commercial: 0xb8c8d4, retail: 0xb8c8d4, civic: 0xc2b6da,
  office: 0xaebfce, hospital: 0xe6dede,
  church: 0xd8cfc0, religious: 0xd8cfc0, place_of_worship: 0xd8cfc0,
  school: 0xf0c98a, college: 0xf0c98a, university: 0xf0c98a,
  garage: 0xc4bdb2, garages: 0xc4bdb2, shed: 0xbfb6a8, service: 0xc4bdb2,
  roof: 0xc4bdb2, container: 0xc4bdb2, yes: 0xd5c7b0,
};
export const ROOF_COLOR = 0xa85a44;
export const FALLBACK_BUILDING = 0xd5c7b0;

export const ROAD_SURFACE_COLORS = {
  asphalt: 0x595961, concrete: 0xc0c0c0, paved: 0xb2b2b2,
  paving_stones: 0x9a8d7a, sett: 0x8a7d6a, cobblestone: 0x8a7d6a,
  unpaved: 0x9c7b52, ground: 0x9c7b52, dirt: 0x9c7b52, gravel: 0xb09a78,
  grass: 0x88b87a,
};
export const ROAD_FALLBACK = 0x46464b;
