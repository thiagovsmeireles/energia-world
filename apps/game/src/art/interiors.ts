import { TILE_SIZE } from '@energia/game-core';
import type { InteriorFloor, InteriorProp, InteriorPropKind, InteriorSpec } from '../core/interiors';
import { mix, ramp } from './color';
import { drawText, measureText } from './font';
import { hash2, seedOf } from './noise';
import { disc, dither, hline, rect, rectOutline, shadowEllipse, vline } from './paint';
import { BRAND_COLORS, DETAIL, INK, RAMPS, SHADOW_SOFT, WHITE } from './palette';
import { createRaster, hex, withAlpha, type Color, type MemoryRaster, type Raster } from './raster';

/**
 * Gerador procedural de pixel art para interiores jogáveis.
 * Segue a mesma paleta, contorno (`INK`) e iluminação 3/4 do mundo externo.
 */

export function interiorPropTextureKey(kind: InteriorPropKind, tw: number, th: number, accent: string): string {
  return `iprop_${kind}_${tw}x${th}_${accent.replace('#', '')}`;
}

function drawFloor(r: Raster, spec: InteriorSpec, seed: number) {
  const W = spec.tilesW * TILE_SIZE;
  const H = spec.tilesH * TILE_SIZE;
  const startY = TILE_SIZE * 2;
  const floor: InteriorFloor = spec.floor;

  if (floor === 'wood' || floor === 'parquet') {
    const base = floor === 'parquet' ? RAMPS.wood[3]! : mix(RAMPS.wood[3]!, hex('#b6895b'), 0.35);
    const R = ramp(base);
    rect(r, 0, startY, W, H - startY, R[2]!);
    const plankH = floor === 'parquet' ? 8 : 10;
    const plankW = floor === 'parquet' ? 16 : 32;
    for (let y = startY; y < H; y++) {
      const row = Math.floor((y - startY) / plankH);
      const ly = (y - startY) % plankH;
      const off = (row % 2) * (plankW / 2);
      for (let x = 0; x < W; x++) {
        const col = Math.floor((x + off) / plankW);
        const lx = (x + off) % plankW;
        const n = hash2(col, row, seed);
        let c = n < 0.25 ? R[1]! : n > 0.78 ? R[3]! : R[2]!;
        if (ly === 0) c = mix(c, R[3]!, 0.28);
        else if (ly === plankH - 1 || lx === 0) c = mix(c, R[0]!, 0.42);
        else if (hash2(x, y, seed + 17) > 0.93) c = mix(c, R[1]!, 0.35);
        r.setPixel(x, y, c);
      }
    }
    return;
  }

  if (floor === 'concrete') {
    const g = RAMPS.concrete;
    rect(r, 0, startY, W, H - startY, g[1]!);
    for (let y = startY; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const gx = x % 64 === 0;
        const gy = (y - startY) % 64 === 0;
        const n = hash2(x, y, seed);
        let c = n < 0.08 ? g[0]! : n > 0.92 ? g[2]! : g[1]!;
        if (gx || gy) c = mix(c, g[0]!, 0.45);
        r.setPixel(x, y, c);
      }
    }
    // Faixa de segurança amarela nas bordas internas
    const yTop = startY + 12;
    const yBot = H - TILE_SIZE - 14;
    const xL = 26;
    const xR = W - 28;
    hline(r, xL, xR, yTop, withAlpha(BRAND_COLORS.yellow, 175));
    hline(r, xL, xR, yTop + 1, withAlpha(BRAND_COLORS.yellowDark, 150));
    vline(r, xL, yTop, yBot, withAlpha(BRAND_COLORS.yellow, 175));
    vline(r, xR, yTop, yBot, withAlpha(BRAND_COLORS.yellow, 175));
    return;
  }

  if (floor === 'grid') {
    const s = RAMPS.steel;
    rect(r, 0, startY, W, H - startY, s[1]!);
    for (let y = startY; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const lx = x % 16;
        const ly = (y - startY) % 16;
        const edge = lx === 0 || ly === 0;
        const dot = lx === 4 && ly === 4;
        let c = hash2(x, y, seed) > 0.9 ? s[2]! : s[1]!;
        if (edge) c = s[0]!;
        else if (dot) c = s[2]!;
        r.setPixel(x, y, c);
      }
    }
    return;
  }

  if (floor === 'checker') {
    const a = RAMPS.sidewalk[3]!;
    const b = RAMPS.concrete[2]!;
    for (let y = startY; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const tx = Math.floor(x / 16);
        const ty = Math.floor((y - startY) / 16);
        const base = (tx + ty) % 2 === 0 ? a : b;
        const border = x % 16 === 0 || (y - startY) % 16 === 0;
        r.setPixel(x, y, border ? mix(base, RAMPS.concrete[0]!, 0.45) : base);
      }
    }
    return;
  }

  // 'tile': cerâmica clara e limpa
  const c0 = RAMPS.sidewalk[2]!;
  const c1 = RAMPS.sidewalk[3]!;
  for (let y = startY; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tx = Math.floor(x / 32);
      const ty = Math.floor((y - startY) / 32);
      const n = hash2(tx, ty, seed);
      let c = n > 0.5 ? c1 : c0;
      if (x % 32 === 0 || (y - startY) % 32 === 0) c = RAMPS.concrete[1]!;
      else if (hash2(x, y, seed + 5) > 0.96) c = mix(c, WHITE, 0.22);
      r.setPixel(x, y, c);
    }
  }
}

function drawWallWindow(r: Raster, x: number, y: number, w: number, h: number, floorY: number) {
  rect(r, x - 2, y - 2, w + 4, h + 4, RAMPS.concrete[4]!);
  rect(r, x - 2, y + h, w + 4, 3, RAMPS.concrete[2]!);
  const g = RAMPS.glass;
  rect(r, x, y, w, h, g[3]!);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const diag = (i + j * 2) % 14;
      r.setPixel(x + i, y + j, diag < 3 ? g[4]! : j < h / 2 ? g[3]! : g[2]!);
    }
  }
  vline(r, x + Math.floor(w / 2), y, y + h - 1, RAMPS.concrete[4]!);
  hline(r, x, x + w - 1, y + Math.floor(h / 2), RAMPS.concrete[4]!);
  rectOutline(r, x - 1, y - 1, w + 2, h + 2, INK);
  // Feixe de luz suave no chão abaixo da janela
  dither(r, x - 2, floorY + 2, w + 4, 24, withAlpha(DETAIL.windowLit, 46), 0.45);
}

function drawWalls(r: Raster, spec: InteriorSpec, seed: number) {
  const W = spec.tilesW * TILE_SIZE;
  const H = spec.tilesH * TILE_SIZE;
  const wallH = TILE_SIZE * 2;
  const wallR = ramp(hex(spec.wallColor));
  const accent = hex(spec.accentColor);
  const accentR = ramp(accent);

  // Parede norte (reboco superior + lambri inferior + rodapé)
  rect(r, 0, 0, W, wallH, wallR[2]!);
  for (let y = 8; y < wallH - 22; y++) {
    for (let x = 16; x < W - 16; x++) {
      if (hash2(x, y, seed + 31) > 0.94) r.setPixel(x, y, wallR[1]!);
    }
  }
  // Moldura superior da parede
  rect(r, 0, 0, W, 6, RAMPS.metal[0]!);
  hline(r, 0, W - 1, 6, INK);
  // Faixa corporativa + lambri
  rect(r, 16, wallH - 22, W - 32, 3, accentR[2]!);
  rect(r, 16, wallH - 19, W - 32, 15, mix(wallR[1]!, accentR[1]!, 0.25));
  rect(r, 16, wallH - 4, W - 32, 4, RAMPS.wood[1]!);
  hline(r, 16, W - 17, wallH - 1, INK);

  // Sombra da parede norte sobre o piso
  for (let i = 0; i < 8; i++) {
    hline(r, 16, W - 17, wallH + i, withAlpha(INK, Math.max(10, 88 - i * 11)));
  }

  // Janelas na parede norte (evitando os cantos e placa central)
  drawWallWindow(r, 42, 14, 34, 24, wallH);
  drawWallWindow(r, W - 42 - 34, 14, 34, 24, wallH);

  // Placa de identificação do ambiente no topo da parede norte
  const title = spec.label.toUpperCase();
  const tw = measureText(title);
  const signW = Math.min(W - 140, Math.max(84, tw + 18));
  const signX = Math.floor((W - signW) / 2);
  if (signW >= tw + 12) {
    rect(r, signX, 8, signW, 14, BRAND_COLORS.petrolDark);
    rectOutline(r, signX, 8, signW, 14, INK);
    rect(r, signX + 1, 9, 2, 12, BRAND_COLORS.yellow);
    rect(r, signX + signW - 3, 9, 2, 12, BRAND_COLORS.yellow);
    drawText(r, Math.floor(W / 2 - tw / 2), 12, title, WHITE, INK);
  }

  // Paredes laterais (16 px)
  rect(r, 0, 0, 16, H, RAMPS.metal[1]!);
  rect(r, 12, 6, 4, H - 6, wallR[1]!);
  vline(r, 15, 0, H - 1, INK);

  rect(r, W - 16, 0, 16, H, RAMPS.metal[1]!);
  rect(r, W - 16, 6, 4, H - 6, wallR[1]!);
  vline(r, W - 16, 0, H - 1, INK);

  // Parede sul com abertura de porta
  const doorL = spec.doorTileX * TILE_SIZE;
  const doorR = (spec.doorTileX + 2) * TILE_SIZE;
  const sy = H - TILE_SIZE;
  rect(r, 0, sy, doorL, TILE_SIZE, RAMPS.metal[1]!);
  rect(r, 16, sy + 2, Math.max(0, doorL - 16), 8, wallR[1]!);
  hline(r, 16, doorL, sy, INK);
  vline(r, doorL, sy, H - 1, INK);

  rect(r, doorR, sy, W - doorR, TILE_SIZE, RAMPS.metal[1]!);
  rect(r, doorR, sy + 2, Math.max(0, W - doorR - 16), 8, wallR[1]!);
  hline(r, doorR, W - 17, sy, INK);
  vline(r, doorR, sy, H - 1, INK);

  // Tapete de saída e soleira iluminada
  const matX = doorL + 6;
  const matW = TILE_SIZE * 2 - 12;
  const matY = sy + 2;
  const matH = TILE_SIZE - 8;
  rect(r, doorL + 1, sy, TILE_SIZE * 2 - 2, TILE_SIZE, RAMPS.sidewalk[3]!);
  rect(r, matX, matY, matW, matH, BRAND_COLORS.petrolDark);
  rectOutline(r, matX, matY, matW, matH, BRAND_COLORS.yellow);
  rect(r, matX + 2, matY + 2, matW - 4, matH - 4, BRAND_COLORS.petrol);
  // Seta apontando para baixo (saída)
  const cx = Math.floor(matX + matW / 2);
  const cy = Math.floor(matY + matH / 2);
  for (let row = 0; row < 5; row++) {
    hline(r, cx - (4 - row), cx + (4 - row), cy - 2 + row, BRAND_COLORS.yellow);
  }
  const exitText = 'SAÍDA';
  const ew = measureText(exitText);
  drawText(r, cx - Math.floor(ew / 2), matY - 11, exitText, BRAND_COLORS.yellow, INK);
}

export function generateInteriorRoom(spec: InteriorSpec): MemoryRaster {
  const W = spec.tilesW * TILE_SIZE;
  const H = spec.tilesH * TILE_SIZE;
  const r = createRaster(W, H);
  const seed = seedOf(`${spec.regionId}:${spec.buildingId}`);
  drawFloor(r, spec, seed);
  drawWalls(r, spec, seed);
  return r;
}

function drawBookRow(r: Raster, x: number, y: number, w: number, colors: Color[]) {
  let bx = x;
  let i = 0;
  while (bx + 3 <= x + w) {
    const bw = i % 3 === 0 ? 4 : 3;
    const bh = 6 + (i % 2);
    const c = colors[i % colors.length]!;
    rect(r, bx, y + (8 - bh), bw, bh, c);
    vline(r, bx, y + (8 - bh), y + 7, mix(c, WHITE, 0.25));
    bx += bw + 1;
    i++;
  }
}

export function generateInteriorProp(prop: InteriorProp, accentColor: string): MemoryRaster {
  const W = prop.tw * TILE_SIZE;
  const H = prop.th * TILE_SIZE;
  const r = createRaster(W, H);
  const wood = RAMPS.wood;
  const metal = RAMPS.metal;
  const steel = RAMPS.steel;
  const accent = hex(accentColor);
  const accentR = ramp(accent);

  switch (prop.kind) {
    case 'rug': {
      rect(r, 2, 2, W - 4, H - 4, withAlpha(accentR[1]!, 210));
      rectOutline(r, 2, 2, W - 4, H - 4, accentR[0]!);
      rectOutline(r, 6, 6, W - 12, H - 12, BRAND_COLORS.yellow);
      rect(r, 9, 9, W - 18, H - 18, withAlpha(accentR[2]!, 170));
      return r;
    }

    case 'desk':
    case 'desk_pc':
    case 'table_wide': {
      shadowEllipse(r, W / 2, H - 3, W / 2 - 3, 4, SHADOW_SOFT);
      const topH = Math.max(12, H - 12);
      rect(r, 3, 4, W - 6, topH, wood[3]!);
      rect(r, 3, 4, W - 6, 3, wood[4]!);
      rect(r, 3, 4 + topH, W - 6, 5, wood[1]!);
      rect(r, 5, 4 + topH + 5, 4, 5, wood[0]!);
      rect(r, W - 9, 4 + topH + 5, 4, 5, wood[0]!);
      rectOutline(r, 3, 4, W - 6, topH + 5, INK);
      if (prop.kind === 'desk_pc') {
        const mx = Math.floor(W / 2) - 8;
        rect(r, mx, 1, 16, 11, metal[1]!);
        rectOutline(r, mx, 1, 16, 11, INK);
        rect(r, mx + 2, 3, 12, 7, BRAND_COLORS.petrol);
        hline(r, mx + 3, mx + 11, 5, BRAND_COLORS.green);
        hline(r, mx + 3, mx + 8, 7, BRAND_COLORS.yellow);
        rect(r, mx + 6, 12, 4, 3, metal[0]!);
        rect(r, mx + 2, 16, 12, 4, steel[2]!);
      } else if (prop.kind === 'table_wide') {
        if (prop.action === 'diagrama' || prop.id.includes('desenho') || prop.id.includes('briefing')) {
          rect(r, 12, 9, W - 24, topH - 10, BRAND_COLORS.paper);
          rectOutline(r, 12, 9, W - 24, topH - 10, RAMPS.concrete[1]!);
          hline(r, 16, W - 20, 14, BRAND_COLORS.petrol);
          hline(r, 16, W - 26, 18, BRAND_COLORS.yellowDark);
          vline(r, Math.floor(W / 2), 11, topH - 5, BRAND_COLORS.petrol);
        } else {
          // Mesa residencial com caminho de mesa e caneca
          rect(r, 14, 10, W - 28, topH - 12, BRAND_COLORS.paper);
          rect(r, 16, 12, W - 32, topH - 16, accentR[2]!);
          rect(r, Math.floor(W / 2) - 4, 14, 7, 7, WHITE);
          rectOutline(r, Math.floor(W / 2) - 4, 14, 7, 7, INK);
        }
      } else {
        // Caderno + caneta
        rect(r, 8, 8, 12, 9, BRAND_COLORS.paper);
        hline(r, 10, 17, 11, BRAND_COLORS.petrol);
        hline(r, 10, 16, 14, RAMPS.concrete[1]!);
      }
      return r;
    }

    case 'bookshelf':
    case 'shelf_store': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 2, 2, W - 4, H - 4, wood[1]!);
      rect(r, 4, 4, W - 8, H - 8, wood[0]!);
      const bookCols = prop.kind === 'shelf_store'
        ? [BRAND_COLORS.yellow, BRAND_COLORS.green, BRAND_COLORS.red, BRAND_COLORS.paper]
        : [BRAND_COLORS.petrol, BRAND_COLORS.yellow, BRAND_COLORS.green, BRAND_COLORS.red, RAMPS.concrete[3]!];
      rect(r, 4, 12, W - 8, 2, wood[2]!);
      rect(r, 4, 22, W - 8, 2, wood[2]!);
      drawBookRow(r, 6, 4, W - 12, bookCols);
      drawBookRow(r, 6, 14, W - 12, [...bookCols].reverse());
      rectOutline(r, 2, 2, W - 4, H - 4, INK);
      return r;
    }

    case 'rack_materials': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 2, 2, W - 4, H - 4, steel[1]!);
      rect(r, 4, 4, W - 8, H - 8, metal[0]!);
      rect(r, 4, 13, W - 8, 2, steel[3]!);
      rect(r, 4, 23, W - 8, 2, steel[3]!);
      // Isoladores e bobinas de cobre
      for (let x = 7; x + 10 < W - 4; x += 14) {
        rect(r, x, 6, 8, 7, RAMPS.porcelain[3]!);
        hline(r, x, x + 7, 9, RAMPS.porcelain[1]!);
        disc(r, x + 4, 19, 4, 3, DETAIL.copper);
        disc(r, x + 4, 19, 1, 1, wood[1]!);
      }
      rectOutline(r, 2, 2, W - 4, H - 4, INK);
      return r;
    }

    case 'rack_epi': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 2, 2, W - 4, H - 4, BRAND_COLORS.petrolDark);
      rect(r, 4, 4, W - 8, H - 8, BRAND_COLORS.petrol);
      rect(r, 4, 14, W - 8, 2, steel[3]!);
      // Capacetes amarelo, branco e azul + luvas isolantes
      const helmColors = [BRAND_COLORS.yellow, WHITE, RAMPS.glass[3]!];
      for (let i = 0; i < Math.min(3, Math.floor((W - 12) / 14)); i++) {
        const cx = 12 + i * 16;
        disc(r, cx, 10, 5, 4, helmColors[i % helmColors.length]!);
        hline(r, cx - 6, cx + 6, 12, helmColors[i % helmColors.length]!);
        rect(r, cx - 4, 18, 4, 7, DETAIL.glovesBase);
        rect(r, cx + 1, 18, 4, 7, DETAIL.glovesBase);
      }
      rectOutline(r, 2, 2, W - 4, H - 4, INK);
      return r;
    }

    case 'whiteboard':
    case 'board_missions':
    case 'board_diagram': {
      rect(r, 4, 3, W - 8, H - 6, metal[1]!);
      const bg = prop.kind === 'board_diagram' ? BRAND_COLORS.petrolDark : BRAND_COLORS.paper;
      rect(r, 7, 6, W - 14, H - 12, bg);
      rectOutline(r, 4, 3, W - 8, H - 6, INK);
      if (prop.kind === 'board_diagram') {
        hline(r, 12, W - 13, 12, BRAND_COLORS.yellow);
        for (let x = 18; x < W - 16; x += 18) {
          vline(r, x, 12, H - 10, BRAND_COLORS.green);
          rect(r, x - 2, 16, 5, 4, BRAND_COLORS.red);
        }
      } else if (prop.kind === 'board_missions') {
        for (let i = 0; i < 4; i++) {
          const px = 11 + i * Math.floor((W - 24) / 4);
          rect(r, px, 9, 12, 12, i % 2 === 0 ? BRAND_COLORS.yellow : WHITE);
          hline(r, px + 2, px + 9, 13, INK);
          hline(r, px + 2, px + 8, 16, BRAND_COLORS.petrol);
        }
      } else {
        hline(r, 12, W - 16, 11, BRAND_COLORS.petrol);
        hline(r, 12, W - 26, 15, BRAND_COLORS.green);
        hline(r, 12, W - 20, 19, BRAND_COLORS.red);
      }
      return r;
    }

    case 'panel_scada':
    case 'panel_electric': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 3, 2, W - 6, H - 4, steel[2]!);
      rect(r, 5, 4, W - 10, H - 8, steel[1]!);
      rectOutline(r, 3, 2, W - 6, H - 4, INK);
      if (prop.kind === 'panel_scada') {
        for (let x = 8; x + 18 <= W - 6; x += 22) {
          rect(r, x, 7, 18, 11, BRAND_COLORS.petrolDark);
          rectOutline(r, x, 7, 18, 11, INK);
          hline(r, x + 2, x + 15, 11, BRAND_COLORS.green);
          hline(r, x + 2, x + 12, 14, BRAND_COLORS.yellow);
          rect(r, x + 2, 20, 3, 3, BRAND_COLORS.green);
          rect(r, x + 7, 20, 3, 3, BRAND_COLORS.yellow);
          rect(r, x + 12, 20, 3, 3, BRAND_COLORS.red);
        }
      } else {
        // Símbolo de alta tensão/energia + disjuntores
        rect(r, 7, 7, W - 14, H - 14, steel[3]!);
        rect(r, Math.floor(W / 2) - 4, 9, 8, 8, BRAND_COLORS.yellow);
        rectOutline(r, Math.floor(W / 2) - 4, 9, 8, 8, INK);
        for (let x = 9; x < W - 10; x += 6) {
          rect(r, x, H - 12, 3, 4, INK);
        }
      }
      return r;
    }

    case 'workbench': {
      shadowEllipse(r, W / 2, H - 3, W / 2 - 4, 3, SHADOW_SOFT);
      rect(r, 2, 5, W - 4, 15, wood[2]!);
      rect(r, 2, 5, W - 4, 3, wood[4]!);
      rect(r, 4, 20, 5, 9, metal[1]!);
      rect(r, W - 9, 20, 5, 9, metal[1]!);
      rect(r, 12, 9, 14, 7, steel[3]!); // morsa/ferramentas
      rect(r, W - 26, 9, 14, 6, BRAND_COLORS.red); // caixa de ferramentas
      rectOutline(r, 2, 5, W - 4, 15, INK);
      return r;
    }

    case 'counter': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 2, 5, W - 4, H - 8, wood[2]!);
      rect(r, 2, 5, W - 4, 8, RAMPS.sidewalk[3]!);
      rect(r, 4, 14, W - 8, H - 18, accentR[1]!);
      rectOutline(r, 2, 5, W - 4, H - 8, INK);
      return r;
    }

    case 'locker':
    case 'cabinet': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      const base = prop.kind === 'locker' ? steel : RAMPS.concrete;
      rect(r, 2, 2, W - 4, H - 4, base[2]!);
      rectOutline(r, 2, 2, W - 4, H - 4, INK);
      const doors = Math.max(2, Math.floor((W - 8) / 14));
      const dw = Math.floor((W - 8) / doors);
      for (let i = 0; i < doors; i++) {
        const dx = 4 + i * dw;
        rect(r, dx + 1, 5, dw - 2, H - 10, base[1]!);
        hline(r, dx + 3, dx + dw - 4, 8, base[0]!);
        hline(r, dx + 3, dx + dw - 4, 10, base[0]!);
        rect(r, dx + dw - 5, Math.floor(H / 2), 2, 4, BRAND_COLORS.yellow);
      }
      return r;
    }

    case 'sofa': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      const c = accentR;
      rect(r, 2, 4, W - 4, H - 7, c[1]!); // base/encosto
      rect(r, 4, 5, W - 8, 6, c[3]!); // topo do encosto
      // Almofadas do assento
      const seats = Math.max(2, Math.floor((W - 16) / 22));
      const sw = Math.floor((W - 18) / seats);
      for (let i = 0; i < seats; i++) {
        const sx = 9 + i * sw;
        rect(r, sx + 1, 12, sw - 2, H - 17, c[2]!);
        hline(r, sx + 2, sx + sw - 3, 13, c[3]!);
        vline(r, sx + sw - 1, 12, H - 6, c[0]!);
      }
      // Braços laterais
      rect(r, 2, 7, 7, H - 10, c[2]!);
      rect(r, 3, 8, 5, 3, c[4]!);
      rect(r, W - 9, 7, 7, H - 10, c[2]!);
      rect(r, W - 8, 8, 5, 3, c[4]!);
      rectOutline(r, 2, 4, W - 4, H - 7, INK);
      return r;
    }

    case 'plant': {
      shadowEllipse(r, W / 2, H - 3, 10, 4, SHADOW_SOFT);
      rect(r, 10, 18, 12, 10, hex('#9b5236'));
      rect(r, 9, 16, 14, 4, hex('#b66745'));
      rectOutline(r, 9, 16, 14, 12, INK);
      const lf = RAMPS.leaves;
      disc(r, 16, 11, 9, 8, lf[1]!);
      disc(r, 12, 10, 6, 5, lf[3]!);
      disc(r, 20, 10, 6, 5, lf[2]!);
      disc(r, 16, 7, 6, 5, lf[4]!);
      return r;
    }

    case 'cooler': {
      shadowEllipse(r, W / 2, H - 3, 9, 3, SHADOW_SOFT);
      rect(r, 9, 11, 14, 17, WHITE);
      rectOutline(r, 9, 11, 14, 17, INK);
      rect(r, 11, 3, 10, 9, RAMPS.glass[3]!);
      rectOutline(r, 11, 3, 10, 9, INK);
      rect(r, 13, 16, 6, 3, BRAND_COLORS.petrol);
      return r;
    }

    case 'exam_bed': {
      shadowEllipse(r, W / 2, H - 4, W / 2 - 4, 4, SHADOW_SOFT);
      rect(r, 6, 4, W - 12, H - 8, WHITE);
      rectOutline(r, 6, 4, W - 12, H - 8, INK);
      rect(r, 10, 8, W - 20, 14, RAMPS.glass[3]!);
      rectOutline(r, 10, 8, W - 20, 14, metal[1]!);
      rect(r, 8, 28, W - 16, H - 38, hex('#cfeae2'));
      rect(r, 10, 32, W - 20, 3, BRAND_COLORS.green);
      rect(r, 8, H - 9, 5, 5, metal[1]!);
      rect(r, W - 13, H - 9, 5, 5, metal[1]!);
      return r;
    }

    case 'med_cabinet': {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 3, 2, W - 6, H - 4, WHITE);
      rectOutline(r, 3, 2, W - 6, H - 4, INK);
      rect(r, 6, 5, W - 12, H - 10, hex('#e4f0ed'));
      const mx = Math.floor(W / 2);
      const my = Math.floor(H / 2);
      rect(r, mx - 2, my - 6, 4, 12, BRAND_COLORS.red);
      rect(r, mx - 6, my - 2, 12, 4, BRAND_COLORS.red);
      return r;
    }

    case 'scale_med': {
      shadowEllipse(r, W / 2, H - 3, 10, 3, SHADOW_SOFT);
      rect(r, 8, 17, 16, 11, steel[2]!);
      rectOutline(r, 8, 17, 16, 11, INK);
      rect(r, 14, 5, 4, 13, metal[2]!);
      rect(r, 11, 3, 10, 6, WHITE);
      rectOutline(r, 11, 3, 10, 6, INK);
      hline(r, 13, 18, 5, BRAND_COLORS.green);
      return r;
    }

    case 'board_health': {
      rect(r, 4, 3, W - 8, H - 6, metal[1]!);
      rect(r, 7, 6, W - 14, H - 12, WHITE);
      rectOutline(r, 4, 3, W - 8, H - 6, INK);
      rect(r, 14, 9, 4, 12, BRAND_COLORS.green);
      rect(r, 10, 13, 12, 4, BRAND_COLORS.green);
      hline(r, 28, W - 14, 11, BRAND_COLORS.petrol);
      hline(r, 28, W - 20, 15, BRAND_COLORS.green);
      hline(r, 28, W - 16, 19, BRAND_COLORS.yellowDark);
      return r;
    }

    case 'food_table': {
      shadowEllipse(r, W / 2, H - 4, W / 2 - 4, 4, SHADOW_SOFT);
      const topH = Math.max(20, H - 14);
      rect(r, 3, 4, W - 6, topH, wood[3]!);
      rect(r, 3, 4, W - 6, 3, wood[4]!);
      rect(r, 3, 4 + topH, W - 6, 5, wood[1]!);
      rect(r, 5, 4 + topH + 5, 4, 5, wood[0]!);
      rect(r, W - 9, 4 + topH + 5, 4, 5, wood[0]!);
      rectOutline(r, 3, 4, W - 6, topH + 5, INK);
      // Toalha xadrez quente + bandeja com frutas e garrafa de água
      rect(r, 12, 10, W - 24, topH - 12, BRAND_COLORS.paper);
      rect(r, 14, 12, W - 28, topH - 16, hex('#d76f3b'));
      rect(r, 20, 16, 18, 14, RAMPS.wood[4]!);
      disc(r, 26, 22, 4, 4, BRAND_COLORS.red);
      disc(r, 33, 23, 4, 4, BRAND_COLORS.yellow);
      rect(r, W - 34, 14, 10, 14, RAMPS.glass[3]!);
      rectOutline(r, W - 34, 14, 10, 14, INK);
      return r;
    }

    case 'crate':
    default: {
      shadowEllipse(r, W / 2, H - 2, W / 2 - 3, 3, SHADOW_SOFT);
      rect(r, 3, 4, W - 6, H - 7, wood[2]!);
      rectOutline(r, 3, 4, W - 6, H - 7, INK);
      rectOutline(r, 6, 7, W - 12, H - 13, wood[1]!);
      hline(r, 7, W - 8, Math.floor(H / 2), wood[3]!);
      return r;
    }
  }
}
