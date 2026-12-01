import { TILE, TILE_SIZE, TILESET_COLUMNS, TILESET_COUNT } from '@energia/game-core';
import { mix } from './color';
import { fbm, hash2 } from './noise';
import { BRAND_COLORS, DETAIL, INK, RAMPS } from './palette';
import { createRaster, hex, withAlpha, type Color, type MemoryRaster, type Raster } from './raster';

/**
 * Tileset de 32 px compatível com os IDs de TILE do @energia/game-core (GID 1-based).
 * Texturas de chão são periódicas (sem emenda). Os tiles de obstáculo aqui são ícones
 * para edição no Tiled — no jogo, obstáculos altos são sprites com profundidade (art/obstacles.ts).
 */
const S = TILE_SIZE;
const mod = (v: number, m: number) => ((v % m) + m) % m;

class TileCtx {
  constructor(readonly r: Raster, readonly ox: number, readonly oy: number, readonly seed: number) {}
  set(x: number, y: number, c: Color) { this.r.setPixel(this.ox + mod(x, S), this.oy + mod(y, S), c); }
  blend(x: number, y: number, c: Color) { this.r.blendPixel(this.ox + mod(x, S), this.oy + mod(y, S), c); }
  rect(x: number, y: number, w: number, h: number, c: Color) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.blend(x + i, y + j, c);
  }
  fill(c: Color) { this.rect(0, 0, S, S, c); }
  noise(x: number, y: number, scale: number, oct = 2, salt = 0) { return fbm(x, y, scale, oct, this.seed + salt, S); }
  h(x: number, y: number, salt = 0) { return hash2(mod(x, S), mod(y, S), this.seed + salt); }
}

/** Base de 3 tons por ruído periódico. */
function mottled(t: TileCtx, ramp: readonly Color[], lo = 0.36, hi = 0.64, scale = 8) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = t.noise(x, y, scale, 3);
    t.set(x, y, n < lo ? ramp[1]! : n > hi ? ramp[3]! : ramp[2]!);
  }
}

function grass(t: TileCtx, ramp: readonly Color[], density: number) {
  mottled(t, ramp, 0.38, 0.66, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = t.h(x, y, 7);
    if (v < density) {
      // tufo: pixel claro com base escura (lâmina de grama)
      t.set(x, y, ramp[4]!);
      t.set(x, y + 1, ramp[3]!);
      if (t.h(x, y, 9) < 0.35) t.set(x + 1, y + 1, ramp[1]!);
    } else if (v > 1 - density * 0.45) {
      t.set(x, y, ramp[0]!);
    }
  }
}

function flowers(t: TileCtx) {
  grass(t, RAMPS.grass, 0.05);
  const colors = [hex('#f2d14b'), hex('#eef0e6'), hex('#b9a3d8'), hex('#e98a6b')];
  for (let k = 0; k < 7; k++) {
    const x = Math.floor(t.h(k, 1, 31) * S), y = Math.floor(t.h(k, 2, 37) * S);
    const c = colors[Math.floor(t.h(k, 3, 41) * colors.length)]!;
    t.set(x, y + 1, RAMPS.grass[0]!);
    t.set(x - 1, y, mix(c, INK, 0.25)); t.set(x + 1, y, mix(c, INK, 0.25));
    t.set(x, y - 1, c); t.set(x, y, hex('#f7e27a'));
  }
}

function asphalt(t: TileCtx) {
  const a = RAMPS.asphalt;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = t.noise(x, y, 6, 2, 3);
    let c = n < 0.27 ? a[1]! : n > 0.78 ? a[3]! : a[2]!;
    const v = t.h(x, y, 5);
    if (v < 0.05) c = a[4]!; else if (v > 0.965) c = a[0]!; else if (v > 0.93) c = mix(c, a[3]!, 0.5);
    t.set(x, y, c);
  }
}

function roadLine(t: TileCtx, horizontal: boolean) {
  asphalt(t);
  const paint = hex('#d9a92c'), worn = hex('#a98a3a');
  for (let k = 4; k < 28; k++) for (let w = 30; w < 32; w++) {
    const [x, y] = horizontal ? [k, w] : [w, k];
    t.set(x, y, t.h(x, y, 11) < 0.12 ? worn : paint);
  }
}

function pavers(t: TileCtx, ramp: readonly Color[], bw: number, bh: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const row = Math.floor(y / bh);
    const off = row % 2 === 0 ? 0 : bw / 2;
    const bx = Math.floor((x + off) / bw);
    const lx = mod(x + off, bw), ly = y % bh;
    const tone = t.h(bx, row, 13);
    let c = tone < 0.3 ? ramp[2]! : tone > 0.75 ? ramp[4]! : ramp[3]!;
    if (t.h(x, y, 17) < 0.08) c = mix(c, ramp[1]!, 0.5);
    if (lx === 0 || ly === 0) c = ramp[1]!;
    else if (lx === bw - 1 || ly === bh - 1) c = mix(c, ramp[1]!, 0.35);
    else if (lx === 1 || ly === 1) c = mix(c, ramp[4]!, 0.4);
    t.set(x, y, c);
  }
}

function plaza(t: TileCtx) {
  const p = RAMPS.plaza;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const bx = Math.floor(x / 8), by = Math.floor(y / 8);
    const vertical = (bx + by) % 2 === 0;
    const lx = x % 8, ly = y % 8;
    const sub = vertical ? Math.floor(lx / 4) : Math.floor(ly / 4);
    const tone = t.h(bx * 2 + sub, by, 19);
    let c = tone < 0.33 ? p[2]! : tone > 0.7 ? p[4]! : p[3]!;
    const edge = vertical ? lx % 4 === 0 || ly === 0 : ly % 4 === 0 || lx === 0;
    if (edge) c = p[1]!;
    else if (t.h(x, y, 23) < 0.06) c = mix(c, p[0]!, 0.35);
    t.set(x, y, c);
  }
}

function dirt(t: TileCtx) {
  const d = RAMPS.dirt;
  mottled(t, d, 0.38, 0.62, 10);
  for (let k = 0; k < 10; k++) {
    const x = Math.floor(t.h(k, 0, 29) * S), y = Math.floor(t.h(0, k, 31) * S);
    t.set(x, y, d[4]!); if (t.h(k, k, 33) < 0.5) t.set(x + 1, y, d[3]!);
    t.set(x, y + 1, d[0]!);
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (t.h(x, y, 35) < 0.03) t.set(x, y, d[1]!);
}

function gravel(t: TileCtx) {
  const g = RAMPS.gravel;
  t.fill(g[1]!);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (t.h(x, y, 2) < 0.16) t.set(x, y, g[0]!); else if (t.h(x, y, 3) > 0.9) t.set(x, y, g[2]!);
  for (let k = 0; k < 34; k++) {
    const x = Math.floor(t.h(k, 7, 43) * S), y = Math.floor(t.h(k, 9, 47) * S);
    const big = t.h(k, 3, 53) < 0.4;
    const tone = t.h(k, 4, 59);
    const base = tone < 0.33 ? g[2]! : tone < 0.75 ? g[3]! : mix(g[3]!, hex('#9a8f84'), 0.5);
    t.set(x, y, base); t.set(x + 1, y, base);
    if (big) { t.set(x, y + 1, base); t.set(x + 1, y + 1, mix(base, g[0]!, 0.4)); }
    t.set(x, y - 0, mix(base, g[4]!, 0.5));
    t.set(x + 1, y + (big ? 2 : 1), g[0]!);
  }
}

function water(t: TileCtx) {
  const w = RAMPS.water;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = t.noise(x * 0.6, y * 1.6, 12, 2, 61);
    t.set(x, y, n < 0.42 ? w[1]! : n > 0.62 ? w[3]! : w[2]!);
  }
  for (let k = 0; k < 9; k++) {
    const x = Math.floor(t.h(k, 1, 67) * S), y = Math.floor(t.h(k, 2, 71) * S);
    const len = 2 + Math.floor(t.h(k, 3, 73) * 4);
    for (let i = 0; i < len; i++) t.set(x + i, y, w[4]!);
    t.set(x + 1, y + 1, w[3]!);
  }
}

function concrete(t: TileCtx) {
  const c = RAMPS.concrete;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = t.noise(x, y, 10, 3, 79);
    let col = n < 0.36 ? c[2]! : n > 0.66 ? c[4]! : c[3]!;
    if (t.h(x, y, 83) < 0.05) col = c[1]!;
    if (x === 0 || y === 0) col = c[1]!;
    else if (x === 1 || y === 1) col = mix(col, c[4]!, 0.5);
    t.set(x, y, col);
  }
  // fissura curta
  let cx = 6 + Math.floor(t.h(1, 1, 89) * 18), cy = 6 + Math.floor(t.h(2, 2, 97) * 18);
  for (let i = 0; i < 6; i++) { t.set(cx, cy, c[0]!); cx += t.h(i, 0, 101) < 0.5 ? 1 : 0; cy += 1; }
}

function sand(t: TileCtx) {
  const s = RAMPS.sand;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = t.noise(x, y * 2, 12, 2, 107);
    let c = n < 0.4 ? s[1]! : n > 0.65 ? s[3]! : s[2]!;
    const v = t.h(x, y, 109);
    if (v < 0.08) c = s[4]!; else if (v > 0.94) c = s[0]!;
    t.set(x, y, c);
  }
}

// ── Ícones de obstáculos (apenas para o tileset/Tiled) ──
function shadowBlob(t: TileCtx, cx: number, cy: number, rx: number, ry: number) {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) t.blend(cx + x, cy + y, withAlpha(INK, 70));
  }
}
function blob(t: TileCtx, cx: number, cy: number, r: number, ramp: readonly Color[]) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = (x * x + y * y) / (r * r);
    if (d > 1) continue;
    const light = (-x - y) / (r * 1.4);
    const c = d > 0.8 ? ramp[0]! : light > 0.45 ? ramp[4]! : light > 0.1 ? ramp[3]! : light > -0.35 ? ramp[2]! : ramp[1]!;
    t.set(cx + x, cy + y, c);
  }
}
function iconTree(t: TileCtx, pine: boolean) {
  shadowBlob(t, 18, 20, 12, 9);
  if (pine) {
    const p = RAMPS.pine;
    for (let tier = 0; tier < 3; tier++) {
      const y0 = 4 + tier * 7, half = 5 + tier * 3;
      for (let y = 0; y < 9; y++) for (let x = -half; x <= half; x++) {
        if (Math.abs(x) > (half * (y + 1)) / 9) continue;
        t.set(16 + x, y0 + y, x < -1 ? p[3]! : x > 2 ? p[1]! : p[2]!);
      }
    }
  } else {
    blob(t, 16, 15, 12, RAMPS.leaves);
    blob(t, 11, 12, 6, RAMPS.leaves);
  }
}
function iconFence(t: TileCtx, horizontal: boolean) {
  const m = RAMPS.steel;
  if (horizontal) {
    for (let x = 0; x < S; x++) { t.set(x, 12, m[3]!); t.set(x, 22, m[2]!); }
    for (let x = 0; x < S; x += 4) for (let y = 13; y < 22; y++) if ((x + y) % 4 === 0) t.set(x + ((y - 13) % 4), y, withAlpha(m[1]!, 200));
    for (let y = 8; y < 26; y++) { t.set(1, y, m[1]!); t.set(2, y, m[3]!); }
  } else {
    for (let y = 0; y < S; y++) { t.set(14, y, m[3]!); t.set(17, y, m[1]!); }
    for (let y = 0; y < S; y += 3) { t.set(15, y, m[2]!); t.set(16, y + 1, m[2]!); }
    for (let x = 12; x < 20; x++) { t.set(x, 2, m[2]!); t.set(x, 3, m[1]!); }
  }
}
function iconHedge(t: TileCtx) {
  const g = RAMPS.hedge;
  for (let y = 4; y < 30; y++) for (let x = 2; x < 30; x++) {
    const n = t.h(x, y, 113);
    let c = y < 10 ? g[3]! : g[2]!;
    if (n < 0.15) c = g[4]!; else if (n > 0.85) c = g[1]!;
    if (y > 25 || x < 4 || x > 27) c = g[0]!;
    t.set(x, y, c);
  }
}
function iconRock(t: TileCtx) {
  shadowBlob(t, 18, 22, 11, 6);
  blob(t, 15, 17, 9, RAMPS.rock);
  blob(t, 21, 20, 5, RAMPS.rock);
}
function iconWaterBlock(t: TileCtx) {
  water(t);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x + y) % 8 === 0) t.blend(x, y, withAlpha(hex('#ffffff'), 60));
}
function iconCone(t: TileCtx) {
  shadowBlob(t, 18, 26, 8, 3);
  for (let y = 8; y < 26; y++) {
    const half = 1 + Math.floor((y - 8) / 3);
    for (let x = -half; x <= half; x++) {
      const stripe = y >= 15 && y <= 18;
      t.set(16 + x, y, stripe ? DETAIL.coneStripe : x < 0 ? mix(DETAIL.cone, hex('#ffffff'), 0.2) : DETAIL.cone);
    }
  }
  for (let x = 8; x < 25; x++) { t.set(x, 26, hex('#3a2a20')); t.set(x, 27, hex('#2a1e18')); }
}
function iconBarrier(t: TileCtx) {
  for (let x = 2; x < 30; x++) for (let y = 10; y < 18; y++) {
    const stripe = Math.floor((x + y) / 4) % 2 === 0;
    t.set(x, y, stripe ? BRAND_COLORS.yellow : INK_DARK);
  }
  for (let y = 18; y < 28; y++) { t.set(5, y, RAMPS.steel[1]!); t.set(26, y, RAMPS.steel[1]!); }
}
const INK_DARK = hex('#1d2024');
function iconCrate(t: TileCtx) {
  const w = RAMPS.wood;
  for (let y = 6; y < 28; y++) for (let x = 4; x < 28; x++) {
    let c = y < 12 ? w[3]! : w[2]!;
    if (x === 4 || x === 27 || y === 6 || y === 27 || y === 12) c = w[0]!;
    else if ((y - 12) % 5 === 0 && y > 12) c = w[1]!;
    t.set(x, y, c);
  }
}

type Painter = (t: TileCtx) => void;
const PAINTERS: Partial<Record<number, Painter>> = {
  [TILE.GRASS]: (t) => grass(t, RAMPS.grass, 0.06),
  [TILE.GRASS_DARK]: (t) => grass(t, RAMPS.grassDark, 0.09),
  [TILE.ROAD]: asphalt,
  [TILE.ROAD_LINE_H]: (t) => roadLine(t, true),
  [TILE.ROAD_LINE_V]: (t) => roadLine(t, false),
  [TILE.SIDEWALK]: (t) => pavers(t, RAMPS.sidewalk, 16, 16),
  [TILE.DIRT]: dirt,
  [TILE.GRAVEL]: gravel,
  [TILE.WATER]: water,
  [TILE.CONCRETE]: concrete,
  [TILE.SAND]: sand,
  [TILE.FLOWERS]: flowers,
  [TILE.PLAZA]: plaza,
  [TILE.TREE]: (t) => iconTree(t, false),
  [TILE.PINE]: (t) => iconTree(t, true),
  [TILE.FENCE_H]: (t) => iconFence(t, true),
  [TILE.FENCE_V]: (t) => iconFence(t, false),
  [TILE.HEDGE]: iconHedge,
  [TILE.ROCK]: iconRock,
  [TILE.WATER_BLOCK]: iconWaterBlock,
  [TILE.CONE]: iconCone,
  [TILE.BARRIER]: iconBarrier,
  [TILE.CRATE]: iconCrate,
};

/** GIDs pintados no tileset (os demais slots ficam transparentes/reservados). */
export const PAINTED_GIDS = Object.keys(PAINTERS).map(Number).sort((a, b) => a - b);

/** Posição (px) de um GID no tileset. */
export function tileOrigin(gid: number): { x: number; y: number } {
  const i = gid - 1;
  return { x: (i % TILESET_COLUMNS) * S, y: Math.floor(i / TILESET_COLUMNS) * S };
}

/** Gera o tileset completo (TILESET_COLUMNS x TILESET_COUNT/TILESET_COLUMNS tiles de 32 px). */
export function generateTileset(): MemoryRaster {
  const rows = Math.ceil(TILESET_COUNT / TILESET_COLUMNS);
  const r = createRaster(TILESET_COLUMNS * S, rows * S);
  for (const gid of PAINTED_GIDS) {
    const { x, y } = tileOrigin(gid);
    PAINTERS[gid]!(new TileCtx(r, x, y, gid * 7919));
  }
  return r;
}

/** Cor média de um tile (minimapa). */
export function averageTileColor(tileset: Raster, gid: number): Color {
  const { x, y } = tileOrigin(gid);
  let rs = 0, gs = 0, bs = 0, n = 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const c = tileset.getPixel(x + i, y + j);
    if ((c & 255) < 128) continue;
    rs += (c >>> 24) & 255; gs += (c >>> 16) & 255; bs += (c >>> 8) & 255; n++;
  }
  if (!n) return 0;
  return ((Math.round(rs / n) << 24) | (Math.round(gs / n) << 16) | (Math.round(bs / n) << 8) | 255) >>> 0;
}
