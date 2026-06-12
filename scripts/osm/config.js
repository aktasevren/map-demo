// scripts/osm/config.js
export const FLOOR_HEIGHT = 3;     // metre / kat
export const LANE_WIDTH = 3.5;     // metre / şerit

const BUILDING_DEFAULT = {
  residential: 2, house: 2, detached: 2, terrace: 2,
  apartments: 5,
  commercial: 3, retail: 3, civic: 3, office: 4,
  church: 4, religious: 4, place_of_worship: 4,
  school: 3, college: 3, university: 3, hospital: 5,
  garage: 1, garages: 1, shed: 1, service: 1, roof: 1, container: 1,
  yes: 3,
};

export function buildingLevels(category, levelsTag) {
  const n = Number(levelsTag);
  if (Number.isFinite(n) && n > 0) return n;
  return BUILDING_DEFAULT[category] ?? 3;
}

const ROAD_DEFAULT = {
  trunk: { lanes: 2, width: 2 * LANE_WIDTH },
  primary: { lanes: 2, width: 2 * LANE_WIDTH },
  secondary: { lanes: 2, width: 2 * LANE_WIDTH },
  tertiary: { lanes: 2, width: 2 * LANE_WIDTH },
  tertiary_link: { lanes: 1, width: LANE_WIDTH },
  unclassified: { lanes: 1, width: LANE_WIDTH },
  residential: { lanes: 1, width: LANE_WIDTH },
  living_street: { lanes: 1, width: LANE_WIDTH },
  service: { lanes: 1, width: 3 },
  pedestrian: { lanes: 1, width: 3.5 },
  footway: { lanes: 1, width: 1.6 },
  path: { lanes: 1, width: 1.2 },
  steps: { lanes: 1, width: 1.4 },
  cycleway: { lanes: 1, width: 1.6 },
  track: { lanes: 1, width: 2.5 },
};

export function roadDefaults(cls) {
  return ROAD_DEFAULT[cls] ?? { lanes: 1, width: LANE_WIDTH };
}

// Render edilecek yol sınıfları (kalan highway=* node etiketleri atlanır).
export const ROAD_CLASSES = new Set(Object.keys(ROAD_DEFAULT));
