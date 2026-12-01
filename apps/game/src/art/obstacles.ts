import { TILE, TILE_SIZE } from '@energia/game-core';
import { hash2, prng } from './noise';
import { outlineSilhouette, polygon, rect, shadowEllipse } from './paint';
import { RAMPS, SHADOW } from './palette';
import { createRaster, type Color, type MemoryRaster, type Raster } from './raster';
import { generateTileset, tileOrigin } from './tiles';

/**
 * Obstáculos "altos" com profundidade: árvores e pinheiros têm sprites maiores que o tile
 * (copa sobrepõe o tile acima) ancorados na base do tile. Os demais obstáculos (cerca, sebe,
 * rocha, cone, barreira, caixa, bloco d'água) reutilizam o ícone do tileset (32x32).
 */

export const TREE_VARIANTS = 3;
export const PINE_VARIANTS = 2;
export const TREE_W = 56;
export const TREE_H = 72;

function leafBlob(r: Raster, cx: number, cy: number, rad: number, leaves: readonly Color[], seed: number) {
  const rnd = prng(seed);
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
    const d = (x * x + y * y) / (rad * rad);
    if (d > 1) continue;
    const light = (-x * 0.8 - y) / (rad * 1.5);
    let t = light > 0.5 ? 5 : light > 0.28 ? 4 : light > 0.02 ? 3 : light > -0.3 ? 2 : light > -0.6 ? 1 : 0;
    if (d > 0.82) t = Math.max(0, t - 1);
    const jitter = rnd();
    if (jitter < 0.1) t = Math.min(5, t + 1); else if (jitter > 0.92) t = Math.max(0, t - 1);
    r.setPixel(cx + x, cy + y, leaves[t]!);
  }
}

/** Árvore de copa arredondada (variantes por semente). Base do tronco em (TREE_W/2, TREE_H-6). */
export function generateTree(variant: number): MemoryRaster {
  const r = createRaster(TREE_W, TREE_H);
  const cx = TREE_W / 2, base = TREE_H - 6;
  shadowEllipse(r, cx + 4, base, 15, 5, SHADOW);
  // tronco
  const w = RAMPS.wood;
  rect(r, cx - 3, base - 16, 7, 16, w[2]!);
  rect(r, cx - 3, base - 16, 2, 16, w[3]!);
  rect(r, cx + 2, base - 16, 2, 16, w[1]!);
  rect(r, cx - 5, base - 3, 11, 3, w[1]!);
  rect(r, cx - 4, base - 3, 3, 2, w[2]!);
  const cfg = [
    [[0, -34, 17], [-12, -26, 11], [12, -27, 11], [0, -48, 11]],
    [[0, -33, 16], [-13, -24, 10], [11, -29, 12], [-4, -46, 10], [10, -19, 8]],
    [[0, -31, 18], [-11, -33, 11], [12, -25, 11], [3, -47, 10]],
  ][variant % TREE_VARIANTS]!;
  const L = RAMPS.leaves;
  // volume escuro atrás, claro à frente
  cfg.forEach(([dx, dy, rad], i) => leafBlob(r, cx + dx!, base + dy!, rad!, L, 100 + variant * 17 + i));
  // cachos de folhas claras (textura)
  const rnd = prng(variant * 977 + 13);
  for (let k = 0; k < 26; k++) {
    const x = cx - 18 + Math.floor(rnd() * 36), y = base - 56 + Math.floor(rnd() * 34);
    const c = r.getPixel(x, y);
    if ((c & 255) === 0) continue;
    r.setPixel(x, y, L[4]!); r.setPixel(x + 1, y, L[3]!); r.setPixel(x - 1, y + 1, L[1]!);
  }
  outlineSilhouette(r, L[0]!);
  return r;
}

export function generatePine(variant: number): MemoryRaster {
  const r = createRaster(TREE_W, TREE_H);
  const cx = TREE_W / 2, base = TREE_H - 6;
  shadowEllipse(r, cx + 4, base, 12, 4, SHADOW);
  const w = RAMPS.wood;
  rect(r, cx - 2, base - 12, 5, 12, w[1]!); rect(r, cx - 2, base - 12, 2, 12, w[2]!);
  const P = RAMPS.pine;
  const tiers = variant === 0 ? 4 : 5;
  for (let t = 0; t < tiers; t++) {
    const yBottom = base - 8 - t * (variant === 0 ? 10 : 8);
    const half = (variant === 0 ? 17 : 15) - t * 3;
    const hgt = variant === 0 ? 15 : 13;
    for (let y = 0; y < hgt; y++) {
      const hw = Math.round((half * (y + 1)) / hgt);
      for (let x = -hw; x <= hw; x++) {
        const n = hash2(x + t * 9, y, 77 + variant);
        const light = (-x / Math.max(1, hw)) * 0.6 - (y / hgt) * 0.3 + 0.35;
        let tone = light > 0.62 ? 4 : light > 0.38 ? 3 : light > 0.12 ? 2 : 1;
        if (y > hgt - 3) tone = Math.max(0, tone - 1);
        if (n < 0.1) tone = Math.min(4, tone + 1);
        r.setPixel(cx + x, yBottom - hgt + y, P[tone]!);
      }
    }
  }
  polygon(r, [[cx, base - 8 - tiers * 9 - 14], [cx - 3, base - 8 - tiers * 9 - 2], [cx + 3, base - 8 - tiers * 9 - 2]], P[3]!);
  outlineSilhouette(r, P[0]!);
  return r;
}

/** Recorte de um ícone do tileset (32x32) usado como sprite de obstáculo. */
function tileIcon(gid: number): MemoryRaster {
  const ts = generateTileset();
  const { x, y } = tileOrigin(gid);
  const out = createRaster(TILE_SIZE, TILE_SIZE);
  for (let j = 0; j < TILE_SIZE; j++) for (let i = 0; i < TILE_SIZE; i++) out.setPixel(i, j, ts.getPixel(x + i, y + j));
  return out;
}

export const OBSTACLE_TILE_ICONS: Record<string, number> = {
  ob_fence_h: TILE.FENCE_H,
  ob_fence_v: TILE.FENCE_V,
  ob_hedge: TILE.HEDGE,
  ob_rock: TILE.ROCK,
  ob_water_block: TILE.WATER_BLOCK,
  ob_cone: TILE.CONE,
  ob_barrier: TILE.BARRIER,
  ob_crate: TILE.CRATE,
};

export function generateObstacleIcon(key: string): MemoryRaster {
  const gid = OBSTACLE_TILE_ICONS[key];
  if (gid === undefined) throw new Error(`Obstáculo desconhecido: ${key}`);
  const r = tileIcon(gid);
  if (key === 'ob_water_block') {
    // borda de pedra ao redor da água (chafariz)
    const stone = RAMPS.concrete;
    for (let i = 0; i < TILE_SIZE; i++) for (const [x, y] of [[i, 0], [i, 1], [i, TILE_SIZE - 1], [0, i], [1, i], [TILE_SIZE - 1, i]] as const) r.setPixel(x, y, i % 8 < 1 ? stone[1]! : stone[3]!);
  }
  return r;
}

/** Chave de textura de um GID de obstáculo (variante estável por posição). */
export function obstacleTextureKey(gid: number, tx: number, ty: number): string | null {
  const v = hash2(tx, ty, 4242);
  switch (gid) {
    case TILE.TREE: return `ob_tree_${Math.floor(v * TREE_VARIANTS)}`;
    case TILE.PINE: return `ob_pine_${Math.floor(v * PINE_VARIANTS)}`;
    case TILE.FENCE_H: return 'ob_fence_h';
    case TILE.FENCE_V: return 'ob_fence_v';
    case TILE.HEDGE: return 'ob_hedge';
    case TILE.ROCK: return 'ob_rock';
    case TILE.WATER_BLOCK: return 'ob_water_block';
    case TILE.CONE: return 'ob_cone';
    case TILE.BARRIER: return 'ob_barrier';
    case TILE.CRATE: return 'ob_crate';
    default: return null;
  }
}
