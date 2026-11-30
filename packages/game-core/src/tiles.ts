/** IDs de tiles (GID Tiled, 1-based; 0 = vazio). O tileset é gerado pelo cliente ou substituído por PNG. */
export const TILE = {
  // chão
  GRASS: 1,
  GRASS_DARK: 2,
  ROAD: 3,
  ROAD_LINE_H: 4,
  SIDEWALK: 5,
  DIRT: 6,
  GRAVEL: 7,
  WATER: 8,
  CONCRETE: 9,
  SAND: 10,
  ROAD_LINE_V: 11,
  FLOWERS: 12,
  PLAZA: 13,
  // obstáculos
  TREE: 17,
  PINE: 18,
  FENCE_H: 19,
  FENCE_V: 20,
  HEDGE: 21,
  ROCK: 22,
  WATER_BLOCK: 23,
  CONE: 24,
  BARRIER: 25,
  CRATE: 26,
} as const;

export const TILE_SIZE = 32;
export const TILESET_COLUMNS = 8;
export const TILESET_COUNT = 32;
