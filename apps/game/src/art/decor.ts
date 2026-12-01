import { DEFAULT_APPEARANCE } from '@energia/game-core';
import { generateCharacterFrame } from './character/draw';
import { mix } from './color';
import { drawText, measureText } from './font';
import { disc, hline, line, outlineSilhouette, polygon, rect, shadowEllipse, vline } from './paint';
import { generateObstacleIcon } from './obstacles';
import { generatePole } from './objects';
import { BRAND_COLORS, DETAIL, INK, RAMPS, SHADOW, WHITE } from './palette';
import { alpha, createRaster, hex, withAlpha, type MemoryRaster, type Raster } from './raster';

/**
 * Decoração e objetos interativos (nomes de `sprite` usados nos mapas do game-core) e ícones de itens.
 * Cada gerador desenha na largura/altura da área do objeto (tiles*32) + altura extra para cima;
 * a âncora no jogo é o centro da borda inferior da área do objeto.
 */
const S = RAMPS.steel, M = RAMPS.metal, W = RAMPS.wood, P = RAMPS.porcelain, C = RAMPS.concrete;

function blockShaded(r: Raster, x: number, y: number, w: number, h: number, rp: readonly number[]) {
  rect(r, x, y, w, h, rp[2]!); rect(r, x, y, 1, h, rp[3]!); rect(r, x + w - 1, y, 1, h, rp[1]!); rect(r, x, y, w, 1, rp[4]!); rect(r, x, y + h - 1, w, 1, rp[0]!);
}

function rotate(src: Raster, deg: number, px: number, py: number): MemoryRaster {
  const out = createRaster(src.width, src.height);
  const a = (deg * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const dx = x - px, dy = y - py;
    const sx = Math.round(px + dx * cs + dy * sn), sy = Math.round(py - dx * sn + dy * cs);
    const c = src.getPixel(sx, sy);
    if (alpha(c) > 0) out.setPixel(x, y, c);
  }
  return out;
}

function groundShadow(r: Raster, cx: number, y: number, rx: number, ry: number) { shadowEllipse(r, cx, y, rx, ry, SHADOW); }

const gens: Record<string, () => MemoryRaster> = {
  quadro_missoes() {
    const r = createRaster(72, 96);
    groundShadow(r, 38, 90, 30, 4);
    for (const x of [8, 60]) { rect(r, x, 38, 5, 54, W[2]!); rect(r, x, 38, 2, 54, W[3]!); rect(r, x + 3, 38, 2, 54, W[1]!); }
    rect(r, 2, 12, 68, 52, W[1]!); rect(r, 4, 14, 64, 48, hex('#b98a52'));
    for (let y = 14; y < 62; y++) for (let x = 4; x < 68; x++) if ((x * 7 + y * 13) % 17 === 0) r.setPixel(x, y, hex('#a47840'));
    const notes: [number, number, string][] = [[9, 20, '#f4efe6'], [28, 24, '#F2B705'], [47, 19, '#f4efe6'], [14, 40, '#2BB673'], [36, 43, '#f4efe6'], [52, 38, '#F2B705']];
    for (const [x, y, c] of notes) { rect(r, x, y, 15, 14, hex(c)); rect(r, x + 1, y + 1, 13, 12, mix(hex(c), hex('#ffffff'), 0.25)); for (let i = 0; i < 3; i++) hline(r, x + 3, x + 11, y + 4 + i * 3, withAlpha(INK, 110)); rect(r, x + 6, y - 1, 3, 3, hex('#c0392b')); }
    rect(r, 6, 2, 60, 12, BRAND_COLORS.petrolDark); rect(r, 6, 2, 60, 1, BRAND_COLORS.petrol); rect(r, 6, 13, 60, 1, INK); rect(r, 6, 2, 2, 12, BRAND_COLORS.yellow); rect(r, 64, 2, 2, 12, BRAND_COLORS.yellow);
    drawText(r, 36 - measureText('MISSÕES') / 2, 6, 'MISSÕES', WHITE, hex('#0a1620'));
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  placa() {
    const r = createRaster(56, 64);
    groundShadow(r, 30, 60, 16, 3);
    rect(r, 26, 22, 4, 38, W[2]!); rect(r, 26, 22, 2, 38, W[3]!);
    rect(r, 4, 4, 48, 22, BRAND_COLORS.petrolDark); rect(r, 4, 4, 48, 2, BRAND_COLORS.yellow); rect(r, 4, 24, 48, 2, BRAND_COLORS.yellow); rect(r, 4, 4, 2, 22, BRAND_COLORS.yellow); rect(r, 50, 4, 2, 22, BRAND_COLORS.yellow);
    polygon(r, [[14, 8], [10, 17], [14, 17], [12, 23], [20, 14], [16, 14], [19, 8]], BRAND_COLORS.yellow);
    drawText(r, 24, 12, 'INFO', WHITE, hex('#0a1620'));
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  bancada() {
    const r = createRaster(72, 52);
    groundShadow(r, 36, 48, 32, 4);
    blockShaded(r, 2, 14, 68, 10, W);
    rect(r, 2, 24, 68, 20, W[1]!); rect(r, 4, 26, 64, 16, W[2]!); rect(r, 34, 26, 1, 16, W[0]!); rect(r, 16, 32, 6, 2, S[4]!); rect(r, 48, 32, 6, 2, S[4]!);
    rect(r, 4, 44, 5, 4, INK); rect(r, 63, 44, 5, 4, INK);
    // itens sobre a bancada
    rect(r, 8, 8, 14, 7, hex('#e8e2d4')); rect(r, 8, 8, 14, 1, WHITE); hline(r, 10, 19, 11, withAlpha(INK, 130));
    rect(r, 30, 9, 10, 6, hex('#c9a227')); rect(r, 31, 7, 8, 3, S[3]!);
    rect(r, 50, 6, 12, 9, hex('#5b6770')); rect(r, 51, 7, 10, 3, hex('#6aa7c4'));
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  cabo_caido() {
    const r = createRaster(136, 72);
    shadowEllipse(r, 68, 52, 52, 8, withAlpha(hex('#0a1620'), 60));
    // cabo preto serpenteando no chão com isolação desgastada
    let px0 = 6, py0 = 40;
    for (let x = 6; x < 124; x++) {
      const y = 40 + Math.round(Math.sin(x / 12) * 9 + Math.sin(x / 5) * 1.5);
      rect(r, x, y, 1, 3, hex('#16191d')); rect(r, x, y, 1, 1, hex('#4a525b'));
      if (x % 9 === 0) rect(r, x, y - 1, 2, 5, hex('#2b3036'));
      px0 = x; py0 = y;
    }
    // ponta exposta (cobre) com faíscas
    rect(r, px0, py0 - 1, 6, 4, DETAIL.copper); rect(r, px0 + 5, py0, 3, 2, hex('#e8a15c'));
    for (const [dx, dy] of [[4, -8], [9, -5], [8, 2], [2, -12], [13, -9]] as const) { r.setPixel(px0 + dx, py0 + dy, DETAIL.spark); r.setPixel(px0 + dx + 1, py0 + dy, withAlpha(BRAND_COLORS.orange, 220)); }
    // fita de isolamento da área (zebrada) em duas estacas
    for (const x of [14, 100]) { rect(r, x, 22, 3, 30, S[2]!); rect(r, x, 22, 1, 30, S[4]!); }
    for (let x = 15; x < 100; x++) { const y = 28 + Math.round(Math.sin(x / 40) * 2); const stripe = Math.floor(x / 4) % 2 === 0; rect(r, x, y, 1, 3, stripe ? BRAND_COLORS.yellow : INK); }
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  poste_inclinado() {
    const base = generatePole('normal');
    const r = rotate(base, -13, 32, 114);
    // entulho/concreto quebrado na base
    for (const [x, y, w, h] of [[22, 112, 8, 4], [34, 113, 6, 3], [26, 115, 5, 3]] as const) rect(r, x, y, w, h, C[2]!);
    rect(r, 20, 114, 4, 2, C[0]!);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  trabalhador() {
    const f = generateCharacterFrame({ ...DEFAULT_APPEARANCE, uniform: 2, helmet: 4, tool: 'lanterna', hair: 1, skin: 3 }, 'down', 'use', 0);
    return f;
  },
  cone() {
    return generateObstacleIcon('ob_cone');
  },
  painel() {
    const r = createRaster(72, 64);
    groundShadow(r, 36, 60, 30, 3);
    blockShaded(r, 4, 6, 64, 50, M);
    rect(r, 8, 10, 56, 24, hex('#0d1a22')); rect(r, 8, 10, 56, 1, M[3]!);
    for (let i = 0; i < 28; i++) { const h = 4 + ((i * 7) % 12); rect(r, 10 + i * 2, 32 - h, 1, h, i % 5 === 0 ? BRAND_COLORS.yellow : BRAND_COLORS.green); }
    for (let i = 0; i < 6; i++) rect(r, 10 + i * 9, 40, 5, 5, i % 3 === 0 ? BRAND_COLORS.red : i % 3 === 1 ? BRAND_COLORS.green : BRAND_COLORS.yellow);
    for (let i = 0; i < 6; i++) rect(r, 10 + i * 9, 48, 5, 3, S[3]!);
    rect(r, 6, 56, 60, 4, M[0]!);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  quadro() {
    const r = createRaster(72, 64);
    groundShadow(r, 36, 60, 28, 3);
    for (const x of [10, 58]) rect(r, x, 38, 4, 22, S[2]!);
    rect(r, 4, 6, 64, 38, S[1]!); rect(r, 6, 8, 60, 34, hex('#eef0ea'));
    // diagrama unifilar fictício
    const k = hex('#1a2430');
    vline(r, 36, 12, 38, k); hline(r, 16, 56, 22, k); hline(r, 16, 56, 32, k); vline(r, 16, 22, 32, k); vline(r, 56, 22, 32, k);
    disc(r, 36, 17, 3, 3, k); rect(r, 33, 27, 6, 3, BRAND_COLORS.red); rect(r, 14, 26, 5, 4, k); rect(r, 53, 26, 5, 4, k);
    drawText(r, 8, 36, 'DIAGRAMA', k);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  trafo_forca() {
    const r = createRaster(136, 168);
    groundShadow(r, 66, 150, 58, 9);
    // radiadores laterais
    for (let i = 0; i < 9; i++) { blockShaded(r, 8 + i * 5, 74, 4, 62, RAMPS.transformerGrey); }
    for (let i = 0; i < 9; i++) { blockShaded(r, 86 + i * 5, 74, 4, 62, RAMPS.transformerGrey); }
    blockShaded(r, 40, 62, 56, 82, RAMPS.transformerGrey);
    rect(r, 40, 100, 56, 3, RAMPS.transformerGrey[0]!); rect(r, 40, 118, 56, 3, RAMPS.transformerGrey[0]!);
    rect(r, 54, 108, 28, 8, BRAND_COLORS.yellow); rect(r, 54, 114, 28, 2, BRAND_COLORS.yellowDark);
    // conservador de óleo
    blockShaded(r, 30, 38, 76, 14, RAMPS.transformerGrey); disc(r, 30, 45, 4, 7, RAMPS.transformerGrey[3]!); disc(r, 106, 45, 4, 7, RAMPS.transformerGrey[1]!);
    rect(r, 44, 52, 4, 10, S[1]!); rect(r, 88, 52, 4, 10, S[1]!);
    // buchas de alta tensão
    for (const x of [48, 66, 84]) { rect(r, x, 8, 8, 56, P[3]!); rect(r, x, 8, 2, 56, P[4]!); rect(r, x + 6, 8, 2, 56, P[1]!); for (let y = 12; y < 60; y += 6) { rect(r, x - 3, y, 14, 3, P[2]!); rect(r, x - 3, y, 14, 1, P[4]!); } rect(r, x - 1, 4, 10, 6, DETAIL.copper); }
    // ventiladores
    for (const x of [14, 98]) { disc(r, x + 12, 142, 10, 4, INK); disc(r, x + 12, 141, 9, 3, S[2]!); }
    rect(r, 36, 144, 64, 8, hex('#7f7b74')); rect(r, 36, 144, 64, 2, C[4]!);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  disjuntor() {
    const r = createRaster(72, 100);
    groundShadow(r, 36, 94, 30, 4);
    blockShaded(r, 4, 70, 64, 20, M);
    rect(r, 8, 76, 14, 8, hex('#0d1a22')); rect(r, 10, 78, 4, 4, BRAND_COLORS.green); rect(r, 16, 78, 4, 4, BRAND_COLORS.red);
    for (const x of [14, 36, 58]) { rect(r, x - 5, 40, 11, 32, P[3]!); rect(r, x - 5, 40, 3, 32, P[4]!); rect(r, x + 3, 40, 3, 32, P[1]!); for (let y = 42; y < 70; y += 6) rect(r, x - 7, y, 15, 3, P[2]!); rect(r, x - 4, 34, 9, 7, S[3]!); rect(r, x - 4, 34, 9, 2, S[4]!); }
    hline(r, 8, 64, 30, DETAIL.copper); rect(r, 8, 28, 56, 3, DETAIL.copper);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  seccionadora() {
    const r = createRaster(72, 100);
    groundShadow(r, 36, 94, 30, 4);
    rect(r, 4, 84, 64, 8, M[1]!); rect(r, 4, 84, 64, 1, M[3]!);
    for (const x of [14, 36, 58]) {
      for (const dx of [-8, 8]) { rect(r, x + dx - 3, 52, 7, 32, P[3]!); rect(r, x + dx - 3, 52, 2, 32, P[4]!); rect(r, x + dx + 2, 52, 2, 32, P[1]!); for (let y = 55; y < 82; y += 6) rect(r, x + dx - 5, y, 11, 3, P[2]!); }
      line(r, x - 8, 50, x + 9, 38, S[4]!); line(r, x - 8, 51, x + 9, 39, S[1]!); rect(r, x - 10, 47, 5, 5, DETAIL.copper); rect(r, x + 6, 48, 5, 5, DETAIL.copper);
    }
    vline(r, 36, 40, 52, M[1]!);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  barramento() {
    const r = createRaster(552, 60);
    for (let x = 16; x < 540; x += 54) {
      rect(r, x - 3, 28, 7, 24, P[3]!); rect(r, x - 3, 28, 2, 24, P[4]!); rect(r, x + 2, 28, 2, 24, P[1]!);
      for (let y = 31; y < 50; y += 6) rect(r, x - 5, y, 11, 3, P[2]!);
      rect(r, x - 4, 52, 9, 3, M[1]!);
    }
    for (const [y, c] of [[22, S[3]!], [14, S[4]!]] as const) { rect(r, 8, y, 536, 5, c); rect(r, 8, y, 536, 1, WHITE); rect(r, 8, y + 4, 536, 1, S[0]!); }
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  prancha() {
    const r = createRaster(72, 56);
    groundShadow(r, 36, 52, 28, 3);
    for (const x of [8, 60]) { rect(r, x, 30, 4, 22, M[1]!); }
    polygon(r, [[6, 28], [66, 28], [62, 10], [10, 10]], hex('#c8c2b4'));
    polygon(r, [[10, 26], [62, 26], [59, 13], [13, 13]], hex('#2a6aa8'));
    for (let i = 0; i < 6; i++) hline(r, 16 + i, 56 - i, 15 + i * 2, hex('#cfe3f4'));
    vline(r, 36, 13, 26, hex('#cfe3f4')); rect(r, 20, 20, 8, 3, hex('#cfe3f4')); rect(r, 44, 17, 10, 4, hex('#cfe3f4'));
    drawText(r, 14, 22, 'PRJ-DEMO-003', WHITE);
    rect(r, 6, 28, 60, 3, hex('#9b958a'));
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  base_poste() {
    const r = createRaster(40, 48);
    groundShadow(r, 20, 42, 15, 4);
    blockShaded(r, 5, 22, 30, 20, C);
    for (const x of [10, 16, 22, 28]) { vline(r, x, 6, 24, hex('#6b4a38')); r.setPixel(x, 5, hex('#9a6a4c')); }
    rect(r, 4, 18, 32, 3, W[2]!); rect(r, 4, 18, 32, 1, W[3]!);
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
  betoneira() {
    const r = createRaster(72, 84);
    groundShadow(r, 36, 78, 28, 5);
    rect(r, 10, 60, 52, 6, M[1]!); disc(r, 18, 70, 7, 7, INK); disc(r, 18, 70, 3, 3, S[3]!); disc(r, 54, 70, 7, 7, INK); disc(r, 54, 70, 3, 3, S[3]!);
    line(r, 22, 62, 36, 40, S[2]!); line(r, 50, 62, 36, 40, S[1]!);
    // tambor
    const ox = 36, oy = 34;
    for (let y = -22; y <= 22; y++) for (let x = -16; x <= 16; x++) {
      const d = (x * x) / 256 + (y * y) / 484;
      if (d > 1) continue;
      const lit = (-x - y * 0.5) / 20;
      r.setPixel(ox + x, oy + y, lit > 0.4 ? hex('#ffa65c') : lit > 0 ? BRAND_COLORS.orange : lit > -0.4 ? hex('#c4541a') : hex('#8a3b12'));
    }
    for (let y = -18; y < 18; y += 6) hline(r, ox - 14, ox + 14, oy + y, withAlpha(hex('#8a3b12'), 170));
    disc(r, ox, oy - 22, 9, 4, hex('#2a2e33')); disc(r, ox, oy - 22, 6, 2, hex('#0d1014'));
    outlineSilhouette(r, INK, undefined, 200);
    return r;
  },
};

export const DECOR_SPRITES = Object.keys(gens);

export function generateDecor(name: string): MemoryRaster {
  const g = gens[name];
  if (!g) throw new Error(`Decoração desconhecida: ${name}`);
  return g();
}

export function decorTextureKey(name: string) { return `dc_${name}`; }

// ── ícones de itens (32x32) ────────────────────────────────────
const itemGens: Record<string, () => MemoryRaster> = {
  it_prancheta() {
    const r = createRaster(32, 32);
    rect(r, 7, 3, 18, 26, hex('#8a5a34')); rect(r, 9, 6, 14, 21, hex('#eef0e6')); rect(r, 12, 1, 8, 5, S[2]!);
    for (let i = 0; i < 5; i++) hline(r, 11, 20, 10 + i * 3, hex('#8c97a0'));
    rect(r, 11, 24, 5, 1, BRAND_COLORS.green);
    outlineSilhouette(r, INK); return r;
  },
  it_radio() {
    const r = createRaster(32, 32);
    rect(r, 10, 8, 12, 20, hex('#23282e')); rect(r, 10, 8, 2, 20, hex('#3c444d')); rect(r, 12, 11, 8, 6, hex('#6aa7c4')); rect(r, 12, 20, 8, 5, hex('#111418'));
    rect(r, 20, 1, 2, 8, hex('#3a424a')); rect(r, 13, 18, 2, 1, BRAND_COLORS.yellow); rect(r, 12, 4, 5, 4, hex('#c0392b'));
    outlineSilhouette(r, INK); return r;
  },
  it_lanterna() {
    const r = createRaster(32, 32);
    rect(r, 13, 12, 7, 17, hex('#2e3640')); rect(r, 13, 12, 2, 17, hex('#4a5560')); rect(r, 10, 5, 13, 7, hex('#c9a227')); rect(r, 11, 6, 11, 2, DETAIL.spark); rect(r, 15, 20, 3, 3, BRAND_COLORS.red);
    polygon(r, [[8, 4], [24, 4], [30, 0], [2, 0]], withAlpha(DETAIL.spark, 130));
    outlineSilhouette(r, INK); return r;
  },
  it_cracha() {
    const r = createRaster(32, 32);
    rect(r, 7, 5, 18, 24, WHITE); rect(r, 7, 5, 18, 6, BRAND_COLORS.petrol); rect(r, 14, 1, 4, 5, S[2]!);
    rect(r, 9, 14, 8, 8, hex('#c98d63')); rect(r, 19, 15, 4, 1, INK); rect(r, 19, 18, 4, 1, INK); rect(r, 9, 24, 14, 2, BRAND_COLORS.yellow);
    outlineSilhouette(r, INK); return r;
  },
  it_luva() {
    const r = createRaster(32, 32);
    rect(r, 9, 14, 14, 14, DETAIL.glovesBase); rect(r, 9, 24, 14, 4, DETAIL.glovesShadow);
    for (let i = 0; i < 4; i++) rect(r, 9 + i * 3 + (i > 0 ? 0 : 0), 5 + (i === 1 || i === 2 ? -2 : 0), 3, 10, DETAIL.glovesBase);
    rect(r, 21, 14, 5, 8, DETAIL.glovesBase); rect(r, 10, 22, 12, 2, hex('#2a2420'));
    outlineSilhouette(r, INK); return r;
  },
  it_oculos() {
    const r = createRaster(32, 32);
    rect(r, 3, 12, 26, 3, DETAIL.glassesFrame);
    for (const x of [5, 17]) { rect(r, x, 11, 10, 10, DETAIL.glassesFrame); rect(r, x + 1, 12, 8, 8, DETAIL.glassesLens); rect(r, x + 2, 13, 3, 2, WHITE); }
    rect(r, 14, 14, 4, 2, DETAIL.glassesFrame); rect(r, 1, 12, 3, 5, DETAIL.glassesFrame); rect(r, 28, 12, 3, 5, DETAIL.glassesFrame);
    outlineSilhouette(r, INK); return r;
  },
  it_doc() {
    const r = createRaster(32, 32);
    rect(r, 7, 3, 18, 26, hex('#eef0e6')); polygon(r, [[19, 3], [25, 9], [19, 9]], hex('#b9bfb4'));
    for (let i = 0; i < 6; i++) hline(r, 10, 21, 12 + i * 3, hex('#8c97a0'));
    rect(r, 10, 7, 6, 2, BRAND_COLORS.red);
    outlineSilhouette(r, INK); return r;
  },
  it_cone() {
    const r = generateObstacleIcon('ob_cone');
    return r;
  },
};

export const ITEM_ICONS = Object.keys(itemGens);
export function generateItemIcon(key: string): MemoryRaster {
  const g = itemGens[key];
  if (!g) throw new Error(`Ícone desconhecido: ${key}`);
  return g();
}
