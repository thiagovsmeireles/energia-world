import type { VehicleSpec } from '@energia/game-core';
import type { Direction } from '@energia/shared';
import { ramp } from './color';
import { disc, hline, line, mirrorX, outlineSilhouette, polygon, rect, rectOutline, shadowEllipse, vline } from './paint';
import { BRAND_COLORS, DETAIL, INK, RAMPS, SHADOW, WHITE } from './palette';
import { createRaster, hex, type Color, type MemoryRaster, type Raster } from './raster';

/**
 * Veículos da frota Construtora Energia:
 * - `generateVehicleSheet`: spritesheet 448x112 (4 quadros: down, left, right, up) para assets/vehicles/*.png
 * - `generateVehicleTopDown`: sprite top-down 112x112 (orientado para direita, angle = 0) para rotação 360° realista.
 */
export const VEH_FRAME = 112;
export const VEH_DIRS: readonly Direction[] = ['down', 'left', 'right', 'up'];

type Kind = VehicleSpec['kind'];
export const VEHICLE_LENGTH: Record<Kind, number> = {
  caminhao: 92,
  van: 78,
  caminhonete: 74,
  maquina: 74,
  carro: 62,
  moto: 46,
};
export const VEHICLE_WIDTH: Record<Kind, number> = {
  caminhao: 38,
  van: 34,
  caminhonete: 34,
  maquina: 40,
  carro: 32,
  moto: 22,
};

/** Tamanho do corpo físico (px) conforme a direção (compatível com testes e spritesheet 4 direções). */
export function vehicleBodySize(kind: Kind, dir: Direction): { w: number; h: number } {
  const L = VEHICLE_LENGTH[kind] - 6;
  const W = VEHICLE_WIDTH[kind] - 4;
  return dir === 'left' || dir === 'right' ? { w: L, h: W } : { w: W, h: L };
}

/** Hitbox quadrada centrada para rotação 360° livre sem travar cantos em vias estreitas. */
export function vehicleTopBodySize(kind: Kind): { w: number; h: number } {
  switch (kind) {
    case 'moto': return { w: 22, h: 22 };
    case 'carro': return { w: 34, h: 34 };
    case 'caminhonete':
    case 'van': return { w: 36, h: 36 };
    case 'caminhao':
    case 'maquina': return { w: 42, h: 42 };
  }
}

export function vehicleEffectAnchors(kind: Kind) {
  const L = VEHICLE_LENGTH[kind];
  const W = VEHICLE_WIDTH[kind];
  return {
    frontX: L / 2 - 2,
    rearX: -L / 2 + 2,
    halfW: W / 2 - 5,
    beaconX: kind === 'caminhao' ? L / 2 - 14 : kind === 'moto' ? -L / 2 + 6 : 4,
  };
}

interface Colors { body: Color[]; cab: Color[]; stripe: Color[]; glass: Color[] }

function colorsOf(s: VehicleSpec): Colors {
  return { body: ramp(s.body), cab: ramp(s.cab), stripe: ramp(s.stripe), glass: [...RAMPS.glass] };
}

function bolt(r: Raster, x: number, y: number, c: Color, outline: Color) {
  const pts: [number, number][] = [[3, 0], [0, 5], [2, 5], [1, 9], [5, 3], [3, 3], [4, 0]];
  polygon(r, pts.map(([a, b]) => [x + a, y + b] as [number, number]), outline);
  polygon(r, pts.map(([a, b]) => [x + a + 0.5, y + b + 0.5] as [number, number]), c);
}

function wheel(r: Raster, x: number, y: number, rad = 7) {
  disc(r, x, y, rad, rad - 1, hex('#14171a'));
  disc(r, x, y, rad - 3, rad - 4, hex('#3b4148'));
  disc(r, x, y, 2, 2, hex('#aeb6bd'));
  r.setPixel(x - 1, y - rad + 2, hex('#59616a'));
}

function drawMotoSide(spec: VehicleSpec): MemoryRaster {
  const r = createRaster(VEH_FRAME, VEH_FRAME);
  const C = colorsOf(spec);
  const cx = 56, cy = 62;
  shadowEllipse(r, cx + 1, cy + 14, 22, 5, SHADOW);
  wheel(r, cx - 15, cy + 8, 7);
  wheel(r, cx + 15, cy + 8, 7);
  // Quadro e motor
  rect(r, cx - 12, cy - 2, 24, 9, hex('#23282f'));
  rect(r, cx - 6, cy + 2, 10, 6, RAMPS.steel[2]!);
  // Tanque e assento
  rect(r, cx - 14, cy - 7, 14, 6, hex('#1c2025')); // banco
  rect(r, cx - 2, cy - 9, 13, 8, C.body[2]!); // tanque
  rect(r, cx - 2, cy - 9, 13, 2, C.body[4]!);
  rect(r, cx - 2, cy - 3, 13, 2, C.stripe[2]!);
  // Garfo, guidão e para-lama
  line(r, cx + 8, cy - 12, cx + 15, cy + 6, RAMPS.steel[3]!);
  rect(r, cx + 6, cy - 15, 6, 3, hex('#14171a')); // guidão
  rect(r, cx + 14, cy - 9, 4, 5, DETAIL.lampOn); // farol
  // Bauleto operacional traseiro
  rect(r, cx - 22, cy - 14, 10, 9, C.body[2]!);
  rect(r, cx - 22, cy - 14, 10, 2, C.stripe[2]!);
  rect(r, cx - 20, cy - 4, 3, 3, hex('#c0392b'));
  outlineSilhouette(r, INK);
  return r;
}

function drawMotoEnd(spec: VehicleSpec, back: boolean): MemoryRaster {
  const r = createRaster(VEH_FRAME, VEH_FRAME);
  const C = colorsOf(spec);
  const cx = 56, cy = 58;
  shadowEllipse(r, cx + 1, cy + 20, 12, 5, SHADOW);
  rect(r, cx - 4, cy + 2, 8, 22, hex('#14171a')); // pneu
  rect(r, cx - 7, cy - 14, 14, 22, C.body[2]!);
  rect(r, cx - 7, cy - 14, 14, 3, C.body[4]!);
  rect(r, cx - 12, cy - 18, 24, 4, hex('#1c2025')); // guidão
  if (back) {
    rect(r, cx - 6, cy - 22, 12, 10, C.body[2]!);
    rect(r, cx - 4, cy - 10, 8, 4, hex('#c0392b'));
  } else {
    rect(r, cx - 4, cy - 12, 8, 7, DETAIL.lampOn);
    rect(r, cx - 5, cy - 22, 10, 7, C.glass[2]!); // bolha
  }
  outlineSilhouette(r, INK);
  return r;
}

function drawMachineSide(spec: VehicleSpec): MemoryRaster {
  const r = createRaster(VEH_FRAME, VEH_FRAME);
  const C = colorsOf(spec);
  const cx = 56, cy = 58;
  const x0 = cx - 34, x1 = cx + 34;
  const botY = cy + 10;
  shadowEllipse(r, cx + 2, cy + 22, 38, 6, SHADOW);
  // Chassi e corpo amarelo
  rect(r, x0 + 8, cy - 8, 46, 18, C.body[2]!);
  rect(r, x0 + 8, cy - 8, 46, 3, C.body[4]!);
  rect(r, x0 + 12, cy + 4, 38, 4, C.stripe[2]!);
  // Cabine alta
  rect(r, cx - 14, cy - 28, 24, 22, C.cab[2]!);
  rect(r, cx - 12, cy - 25, 20, 12, C.glass[2]!);
  rect(r, cx - 15, cy - 30, 26, 3, C.body[4]!);
  rect(r, cx - 4, cy - 34, 4, 4, BRAND_COLORS.orange); // giroflex
  // Pá carregadeira frontal (direita)
  line(r, cx + 10, cy - 6, x1 - 4, cy + 2, C.body[1]!);
  line(r, cx + 10, cy - 5, x1 - 4, cy + 3, C.body[3]!);
  polygon(r, [[x1 - 6, cy], [x1 + 7, cy + 6], [x1 + 5, botY + 8], [x1 - 8, botY + 6]], RAMPS.steel[1]!);
  // Braço retroescavador traseiro (esquerda)
  rect(r, x0, cy - 24, 7, 26, hex('#23282f'));
  rect(r, x0 - 4, cy - 28, 12, 6, C.body[2]!);
  rect(r, x0 - 10, cy - 22, 8, 10, RAMPS.steel[2]!);
  // Rodas grandes (traseira maior)
  wheel(r, cx - 16, botY + 3, 10);
  wheel(r, cx + 18, botY + 5, 8);
  outlineSilhouette(r, INK);
  return r;
}

/** Lateral voltada para a direita. */
function drawSide(spec: VehicleSpec): MemoryRaster {
  if (spec.kind === 'moto') return drawMotoSide(spec);
  if (spec.kind === 'maquina') return drawMachineSide(spec);

  const r = createRaster(VEH_FRAME, VEH_FRAME);
  const C = colorsOf(spec);
  const L = VEHICLE_LENGTH[spec.kind], cx = 56, cy = 58;
  const x0 = cx - L / 2, x1 = cx + L / 2;
  const cabL = spec.kind === 'caminhao' ? 28 : spec.kind === 'van' ? 24 : spec.kind === 'caminhonete' ? 30 : 36;
  const hood = spec.kind === 'caminhao' || spec.kind === 'van' ? 4 : 12;
  shadowEllipse(r, cx + 3, cy + 20, L / 2 + 2, 6, SHADOW);
  const topY = cy - 22, wallY = cy - 14, botY = cy + 8;
  // chassi
  rect(r, x0 + 2, botY, L - 4, 6, hex('#1c2025'));
  // carroceria/baú (traseira)
  const bodyX0 = x0, bodyX1 = x1 - cabL - hood;
  const B = C.body;
  if (spec.kind === 'carro') {
    rect(r, x0, wallY + 4, L, botY - wallY - 4, B[2]!);
    rect(r, x0, wallY + 4, L, 2, B[3]!);
  } else {
    if (spec.equipment === 'carroceria' || spec.equipment === 'postes' || spec.equipment === 'escada') {
      rect(r, bodyX0, wallY - 2, bodyX1 - bodyX0, botY - wallY + 2, B[2]!);
      rect(r, bodyX0 + 2, wallY - 8, bodyX1 - bodyX0 - 4, 7, hex('#2a2e33'));
      rect(r, bodyX0 + 2, wallY - 8, bodyX1 - bodyX0 - 4, 1, hex('#454b52'));
      rect(r, bodyX0, wallY - 3, bodyX1 - bodyX0, 2, B[4]!);
    } else {
      rect(r, bodyX0, topY, bodyX1 - bodyX0, botY - topY, B[2]!);
      rect(r, bodyX0, topY, bodyX1 - bodyX0, 8, B[4]!);
      rect(r, bodyX0, topY + 8, bodyX1 - bodyX0, 1, B[1]!);
      rect(r, bodyX0, topY + 9, 2, botY - topY - 9, B[3]!);
    }
    rect(r, bodyX0, botY - 3, bodyX1 - bodyX0, 3, B[1]!);
  }
  // faixa lateral + logotipo
  rect(r, x0, cy - 1, L, 4, C.stripe[2]!);
  rect(r, x0, cy - 1, L, 1, C.stripe[4]!);
  rect(r, x0, cy + 2, L, 1, C.stripe[1]!);
  const logoX = Math.round(bodyX0 + (bodyX1 - bodyX0) / 2 - 3);
  if (spec.kind !== 'carro') bolt(r, logoX, cy - 12, BRAND_COLORS.yellow, INK);
  // cabine (frente)
  const cabX = x1 - cabL - hood;
  const cabTop = spec.kind === 'caminhao' ? topY - 4 : spec.kind === 'van' ? topY : topY + 2;
  rect(r, cabX, cabTop, cabL, botY - cabTop, C.cab[2]!);
  rect(r, cabX, cabTop, cabL, 6, C.cab[4]!);
  rect(r, cabX, cabTop + 6, cabL, 1, C.cab[1]!);
  rect(r, cabX + 1, cabTop + 7, 2, botY - cabTop - 7, C.cab[3]!);
  rect(r, cabX, botY - 3, cabL, 3, C.cab[1]!);
  // janela
  const winX = cabX + 4, winW = cabL - 9;
  rect(r, winX, cabTop + 9, winW, 11, INK);
  rect(r, winX + 1, cabTop + 10, winW - 2, 9, C.glass[2]!);
  for (let i = 0; i < winW - 2; i += 6) line(r, winX + 1 + i, cabTop + 19, winX + 5 + i, cabTop + 10, C.glass[4]!);
  line(r, winX + winW - 7, cabTop + 10, winX + winW - 7, cabTop + 19, INK);
  rect(r, winX + 2, cabTop + 23, 5, 2, C.cab[1]!);
  // capô e frente
  if (hood) {
    const hx = cabX + cabL;
    rect(r, hx, cy - 8, hood, botY - cy + 8, B[2]!);
    rect(r, hx, cy - 8, hood, 3, B[4]!);
    rect(r, hx + hood - 2, cy - 4, 2, 10, B[1]!);
  }
  if (spec.beacon) {
    rect(r, cabX + Math.floor(cabL / 2) - 3, cabTop - 3, 6, 3, BRAND_COLORS.orange);
  }
  rect(r, x1 - 3, botY - 7, 3, 5, DETAIL.lampOn);
  rect(r, x1 - 1, botY - 1, 2, 7, hex('#2a2e33'));
  rect(r, x0 - 1, botY - 1, 2, 7, hex('#2a2e33'));
  rect(r, x0, botY - 7, 2, 4, hex('#c0392b'));
  rect(r, cabX + cabL - 4, cabTop + 12, 3, 3, RAMPS.steel[3]!);
  // equipamentos
  if (spec.equipment === 'cesto') {
    const by = topY - 2;
    rect(r, bodyX0 + 6, by - 4, bodyX1 - bodyX0 - 10, 5, BRAND_COLORS.orange);
    rect(r, bodyX0 + 6, by - 4, bodyX1 - bodyX0 - 10, 1, hex('#ffb07a'));
    rect(r, bodyX0 + 6, by + 1, bodyX1 - bodyX0 - 10, 1, hex('#8a3b12'));
    rect(r, bodyX0 + 2, by - 10, 6, 12, RAMPS.steel[2]!);
    const bx = bodyX1 - 16;
    rect(r, bx, by - 14, 15, 12, WHITE);
    rect(r, bx, by - 14, 15, 2, BRAND_COLORS.orange);
    rect(r, bx, by - 3, 15, 2, RAMPS.steel[1]!);
    rect(r, bx + 1, by - 12, 13, 8, hex('#d9e1e4'));
    rect(r, bx + 12, by - 12, 2, 8, hex('#aab6ba'));
    rect(r, bx + 4, by - 15, 3, 2, BRAND_COLORS.yellow);
  } else if (spec.equipment === 'guindauto') {
    const by = topY - 2;
    rect(r, bodyX0 + 3, by - 16, 7, 18, RAMPS.steel[2]!);
    rect(r, bodyX0 + 3, by - 16, 2, 18, RAMPS.steel[4]!);
    rect(r, bodyX0 + 6, by - 14, bodyX1 - bodyX0 - 8, 5, BRAND_COLORS.yellow);
    rect(r, bodyX0 + 6, by - 14, bodyX1 - bodyX0 - 8, 1, hex('#ffe27a'));
    line(r, bodyX1 - 4, by - 10, bodyX1 - 4, by + 2, INK);
    rect(r, bodyX1 - 6, by + 2, 5, 3, RAMPS.steel[3]!);
    rect(r, bodyX0 + 10, by - 9, 20, 3, RAMPS.steel[1]!);
  } else if (spec.equipment === 'postes') {
    // Postes de concreto na carroceria + munck laranja
    rect(r, bodyX0 - 2, wallY - 12, bodyX1 - bodyX0 + 4, 5, RAMPS.polecrete[2]!);
    rect(r, bodyX0 - 2, wallY - 12, bodyX1 - bodyX0 + 4, 2, RAMPS.polecrete[4]!);
    rect(r, bodyX0 + 4, wallY - 17, 12, 6, BRAND_COLORS.orange);
    rect(r, bodyX1 - 12, wallY - 15, 8, 11, RAMPS.steel[2]!);
  } else if (spec.equipment === 'escada') {
    // Rack superior + escada de fibra amarela
    rect(r, bodyX0 + 4, topY + 2, bodyX1 - bodyX0 + 10, 4, BRAND_COLORS.yellow);
    for (let sx = bodyX0 + 7; sx < bodyX1 + 10; sx += 5) vline(r, sx, topY + 2, topY + 5, INK);
    rect(r, bodyX0 + 6, wallY - 10, 10, 6, hex('#e8641e'));
  } else if (spec.equipment === 'carroceria') {
    rect(r, bodyX0 + 6, wallY - 11, 8, 6, hex('#e8641e'));
    rect(r, bodyX0 + 18, wallY - 12, 14, 7, hex('#5b6770'));
  }
  wheel(r, x1 - 16, botY + 4);
  wheel(r, x0 + 15, botY + 4);
  if (spec.kind === 'caminhao') wheel(r, x0 + 31, botY + 4);
  outlineSilhouette(r, INK);
  return r;
}

/** Vista frontal (down) ou traseira (up). */
function drawEnd(spec: VehicleSpec, back: boolean): MemoryRaster {
  if (spec.kind === 'moto') return drawMotoEnd(spec, back);

  const r = createRaster(VEH_FRAME, VEH_FRAME);
  const C = colorsOf(spec);
  const W = VEHICLE_WIDTH[spec.kind], L = VEHICLE_LENGTH[spec.kind];
  const cx = 56, cy = 56;
  const x0 = cx - W / 2, x1 = cx + W / 2;
  const top = cy - L / 2, bot = cy + L / 2;
  shadowEllipse(r, cx + 3, bot - 2, W / 2 + 4, 6, SHADOW);
  const faceH = spec.kind === 'caminhao' ? 22 : spec.kind === 'van' ? 20 : 18;
  const cabLen = spec.kind === 'caminhao' || spec.kind === 'van' ? 22 : spec.kind === 'caminhonete' ? 22 : 30;
  const hoodLen = spec.kind === 'caminhao' || spec.kind === 'van' ? 2 : 12;
  const cabTop = back ? top + 2 : bot - faceH - hoodLen - cabLen;
  const bodyA = back ? top + 2 + cabLen + 2 : top + 2;
  const bodyB = back ? bot - faceH : bot - faceH - hoodLen - cabLen - 2;
  for (const wx of [x0 - 3, x1 - 1]) {
    for (const wy of [bot - faceH - 14, top + 16 + (back ? cabLen : 0)]) rect(r, wx, wy, 4, 14, hex('#14171a'));
  }
  const B = C.body;
  rect(r, x0, bodyA, W, bodyB - bodyA, B[2]!);
  rect(r, x0, bodyA, 3, bodyB - bodyA, B[3]!);
  rect(r, x1 - 3, bodyA, 3, bodyB - bodyA, B[1]!);
  rect(r, x0, bodyA, W, 2, B[4]!);
  if (spec.equipment === 'carroceria' || spec.equipment === 'escada') {
    rect(r, x0 + 3, bodyA + 3, W - 6, bodyB - bodyA - 6, hex('#2a2e33'));
    rect(r, x0 + 6, bodyA + 8, 10, 6, hex('#e8641e'));
    rect(r, x0 + 20, bodyA + 12, 8, 14, hex('#5b6770'));
  }
  if (spec.equipment === 'postes') {
    rect(r, x0 + 6, bodyA + 4, 8, bodyB - bodyA - 8, RAMPS.polecrete[2]!);
    rect(r, x0 + 18, bodyA + 4, 8, bodyB - bodyA - 8, RAMPS.polecrete[3]!);
  }
  if (spec.equipment === 'cesto') {
    rect(r, x0 + 7, bodyA + 4, W - 14, bodyB - bodyA - 8, BRAND_COLORS.orange);
    rect(r, x0 + 7, bodyA + 4, 2, bodyB - bodyA - 8, hex('#ffb07a'));
    const by = back ? bodyB - 17 : bodyA + 3;
    rect(r, x0 + 4, by, W - 8, 13, WHITE);
    rect(r, x0 + 4, by, W - 8, 2, BRAND_COLORS.orange);
    rect(r, x0 + 6, by + 3, W - 12, 8, hex('#d9e1e4'));
  }
  if (spec.equipment === 'guindauto') {
    rect(r, x0 + 5, bodyA + 4, 9, 9, RAMPS.steel[2]!);
    rect(r, x0 + 5, bodyA + 4, 9, 2, RAMPS.steel[4]!);
    rect(r, x0 + 10, bodyA + 6, 8, bodyB - bodyA - 14, BRAND_COLORS.yellow);
  }
  rect(r, x0, bodyB - 6, W, 3, C.stripe[2]!);
  if (spec.kind !== 'carro' && spec.equipment !== 'cesto') bolt(r, cx - 3, (bodyA + bodyB) / 2 - 4, BRAND_COLORS.yellow, INK);
  rect(r, x0, cabTop, W, cabLen, C.cab[2]!);
  rect(r, x0, cabTop, W, 3, C.cab[4]!);
  rect(r, x0, cabTop, 3, cabLen, C.cab[3]!);
  rect(r, x1 - 3, cabTop, 3, cabLen, C.cab[1]!);
  rect(r, x0, cabTop + cabLen - 2, W, 2, C.cab[1]!);
  if (spec.beacon) rect(r, cx - 5, cabTop + 4, 10, 4, BRAND_COLORS.orange);
  if (back) {
    const fy = bot - faceH;
    rect(r, x0, fy, W, faceH, B[2]!);
    rect(r, x0, fy, W, 2, B[4]!);
    rect(r, x0 + 3, fy + 4, W - 6, faceH - 9, B[1]!);
    rect(r, x0 + 2, fy + faceH - 4, 5, 3, hex('#c0392b'));
    rect(r, x1 - 7, fy + faceH - 4, 5, 3, hex('#c0392b'));
    rect(r, x0 - 1, bot - 4, W + 2, 4, hex('#2a2e33'));
    rect(r, cx - 4, fy + 6, 8, 3, WHITE);
  } else {
    const wy = cabTop + cabLen;
    rect(r, x0 + 3, wy, W - 6, 9, INK);
    rect(r, x0 + 4, wy + 1, W - 8, 7, C.glass[2]!);
    for (let i = 0; i < W - 10; i += 7) line(r, x0 + 5 + i, wy + 7, x0 + 8 + i, wy + 1, C.glass[4]!);
    let fy = wy + 9;
    if (hoodLen) {
      rect(r, x0 + 1, fy, W - 2, hoodLen, B[2]!);
      fy += hoodLen;
    }
    const fh = bot - fy;
    rect(r, x0, fy, W, fh, B[2]!);
    rect(r, x0 + 6, fy + 3, W - 12, Math.max(2, fh - 8), hex('#1c2025'));
    rect(r, x0 + 1, fy + 3, 5, 5, DETAIL.lampOn);
    rect(r, x1 - 6, fy + 3, 5, 5, DETAIL.lampOn);
    rect(r, x0 - 1, bot - 5, W + 2, 5, hex('#2a2e33'));
    rect(r, x0 - 1, fy + 8, W + 2, 3, C.stripe[2]!);
  }
  rect(r, x0 - 4, cabTop + 12, 4, 5, RAMPS.steel[3]!);
  rect(r, x1, cabTop + 12, 4, 5, RAMPS.steel[3]!);
  outlineSilhouette(r, INK);
  return r;
}

/** Spritesheet 448x112 (4 quadros: down, left, right, up) de um veículo. */
export function generateVehicleSheet(spec: VehicleSpec): MemoryRaster {
  const sheet = createRaster(VEH_FRAME * 4, VEH_FRAME);
  const side = drawSide(spec);
  const frames: Record<Direction, Raster> = { down: drawEnd(spec, false), up: drawEnd(spec, true), right: side, left: mirrorX(side) };
  VEH_DIRS.forEach((d, i) => {
    const f = frames[d];
    for (let y = 0; y < VEH_FRAME; y++) for (let x = 0; x < VEH_FRAME; x++) {
      const c = f.getPixel(x, y);
      if ((c & 255) !== 0) sheet.setPixel(i * VEH_FRAME + x, y, c);
    }
  });
  return sheet;
}

/**
 * Sprite top-down 112x112 voltada para a direita (angle = 0) para física 360° realista.
 */
export function generateVehicleTopDown(spec: VehicleSpec): MemoryRaster {
  const r = createRaster(VEH_FRAME, VEH_FRAME);
  const C = colorsOf(spec);
  const L = VEHICLE_LENGTH[spec.kind];
  const W = VEHICLE_WIDTH[spec.kind];
  const cx = 56, cy = 56;
  const x0 = cx - L / 2;
  const x1 = cx + L / 2;
  const y0 = cy - W / 2;
  const y1 = cy + W / 2;

  shadowEllipse(r, cx + 2, cy + 3, L / 2 + 2, W / 2 + 2, SHADOW);

  if (spec.kind === 'moto') {
    // Pneus dianteiro e traseiro
    rect(r, x0, cy - 4, 12, 8, hex('#14171a'));
    rect(r, x1 - 12, cy - 4, 12, 8, hex('#14171a'));
    // Quadro e tanque
    rect(r, x0 + 6, cy - 7, L - 14, 14, C.body[2]!);
    rect(r, x0 + 8, cy - 5, L - 20, 10, C.body[3]!);
    // Assento e bauleto
    rect(r, x0 + 3, cy - 6, 11, 12, C.body[1]!);
    rect(r, x0 + 14, cy - 5, 11, 10, hex('#1c2025'));
    // Guidão e espelhos
    rect(r, x1 - 15, cy - 11, 4, 22, RAMPS.steel[2]!);
    rect(r, x1 - 16, cy - 12, 4, 3, hex('#14171a'));
    rect(r, x1 - 16, cy + 9, 4, 3, hex('#14171a'));
    // Farol e lanterna
    rect(r, x1 - 5, cy - 3, 4, 6, DETAIL.lampOn);
    rect(r, x0 + 2, cy - 3, 2, 6, hex('#c0392b'));
    outlineSilhouette(r, INK);
    return r;
  }

  if (spec.kind === 'maquina') {
    // 4 rodas grandes expostas
    for (const wy of [y0 - 3, y1 - 3]) {
      rect(r, x0 + 10, wy, 14, 6, hex('#14171a'));
      rect(r, x1 - 24, wy, 12, 6, hex('#14171a'));
    }
    // Chassi e corpo
    rect(r, x0 + 10, y0 + 4, L - 22, W - 8, C.body[2]!);
    rect(r, x0 + 12, y0 + 6, L - 26, W - 12, C.body[3]!);
    rect(r, x0 + 12, cy - 2, L - 28, 4, C.stripe[2]!);
    // Cabine central com vidro
    rect(r, cx - 10, y0 + 7, 20, W - 14, C.cab[2]!);
    rect(r, cx - 7, y0 + 10, 14, W - 20, C.glass[2]!);
    rect(r, cx - 2, cy - 3, 5, 6, BRAND_COLORS.orange); // giroflex
    // Pá carregadeira frontal (direita)
    rect(r, x1 - 14, y0 + 5, 8, 4, C.body[1]!);
    rect(r, x1 - 14, y1 - 9, 8, 4, C.body[1]!);
    rect(r, x1 - 7, y0 + 2, 9, W - 4, RAMPS.steel[2]!);
    vline(r, x1 + 1, y0 + 2, y1 - 3, RAMPS.steel[4]!);
    // Braço retroescavador traseiro (esquerda)
    rect(r, x0 - 2, cy - 4, 14, 8, hex('#23282f'));
    rect(r, x0 - 6, cy - 5, 6, 10, RAMPS.steel[1]!);
    outlineSilhouette(r, INK);
    return r;
  }

  // Rodas nas laterais para veículos de 4+ rodas
  for (const wy of [y0 - 2, y1 - 2]) {
    rect(r, x0 + 10, wy, 12, 4, hex('#14171a'));
    rect(r, x1 - 22, wy, 12, 4, hex('#14171a'));
    if (spec.kind === 'caminhao') rect(r, x0 + 24, wy, 12, 4, hex('#14171a'));
  }

  const cabL = spec.kind === 'caminhao' ? 24 : spec.kind === 'van' ? 22 : spec.kind === 'caminhonete' ? 26 : 36;
  const hoodL = spec.kind === 'caminhao' || spec.kind === 'van' ? 3 : 12;
  const cabX = x1 - hoodL - cabL;
  const bodyEnd = cabX - 2;

  // Carroceria / corpo
  if (spec.kind === 'carro') {
    rect(r, x0, y0, L, W, C.body[2]!);
    rect(r, x0 + 2, y0 + 2, L - 4, W - 4, C.body[3]!);
    rect(r, x0, cy - 2, L, 4, C.stripe[2]!);
    // Teto e vidros
    rect(r, x0 + 14, y0 + 4, 28, W - 8, C.cab[2]!);
    rect(r, x0 + 10, y0 + 5, 5, W - 10, C.glass[1]!); // vigia traseiro
    rect(r, x1 - hoodL - 8, y0 + 4, 8, W - 8, C.glass[2]!); // para-brisa
  } else {
    // Parte traseira (carroceria/baú)
    rect(r, x0, y0, bodyEnd - x0, W, C.body[2]!);
    rect(r, x0 + 2, y0 + 2, Math.max(4, bodyEnd - x0 - 4), W - 4, C.body[3]!);
    if (spec.equipment === 'carroceria' || spec.equipment === 'escada') {
      rect(r, x0 + 3, y0 + 3, bodyEnd - x0 - 6, W - 6, hex('#2a2e33'));
      rect(r, x0 + 6, y0 + 6, 8, 6, hex('#e8641e'));
      rect(r, x0 + 16, y1 - 14, 10, 8, hex('#5b6770'));
    } else if (spec.equipment === 'postes') {
      rect(r, x0 + 2, y0 + 5, bodyEnd - x0 - 2, 7, RAMPS.polecrete[2]!);
      rect(r, x0 + 2, y0 + 14, bodyEnd - x0 - 2, 7, RAMPS.polecrete[3]!);
      rect(r, x0 + 2, y0 + 23, bodyEnd - x0 - 2, 7, RAMPS.polecrete[2]!);
      rect(r, bodyEnd - 10, y0 + 3, 8, W - 6, BRAND_COLORS.orange);
    } else if (spec.equipment === 'cesto') {
      rect(r, x0 + 6, cy - 4, bodyEnd - x0 - 12, 8, BRAND_COLORS.orange);
      rect(r, x0 + 4, cy - 7, 10, 14, RAMPS.steel[2]!);
      rect(r, bodyEnd - 16, cy - 9, 13, 18, WHITE);
      rectOutline(r, bodyEnd - 16, cy - 9, 13, 18, BRAND_COLORS.orange);
    } else if (spec.equipment === 'guindauto') {
      rect(r, x0 + 4, y0 + 6, 10, 10, RAMPS.steel[2]!);
      rect(r, x0 + 10, cy - 4, bodyEnd - x0 - 16, 8, BRAND_COLORS.yellow);
      rectOutline(r, x0 + 10, cy - 4, bodyEnd - x0 - 16, 8, INK);
    } else {
      rect(r, x0, cy - 2, bodyEnd - x0, 4, C.stripe[2]!);
      bolt(r, Math.round((x0 + bodyEnd) / 2) - 3, cy - 5, BRAND_COLORS.yellow, INK);
    }

    if (spec.equipment === 'escada') {
      rect(r, x0 + 4, y0 + 6, L - 22, 6, BRAND_COLORS.yellow);
      for (let sx = x0 + 7; sx < x1 - 20; sx += 5) vline(r, sx, y0 + 6, y0 + 11, INK);
    }

    // Cabine
    rect(r, cabX, y0 + 1, cabL, W - 2, C.cab[2]!);
    rect(r, cabX + 2, y0 + 3, cabL - 6, W - 6, C.cab[3]!);
    // Para-brisa e capô
    rect(r, cabX + cabL - 8, y0 + 3, 7, W - 6, C.glass[2]!);
    line(r, cabX + cabL - 6, y0 + 4, cabX + cabL - 3, y0 + 10, C.glass[4]!);
    if (hoodL > 0) {
      rect(r, x1 - hoodL, y0 + 2, hoodL, W - 4, C.body[2]!);
      hline(r, x1 - hoodL, x1 - 2, cy, C.stripe[2]!);
    }
  }

  // Retrovisores
  rect(r, cabX + cabL - 6, y0 - 3, 4, 4, RAMPS.steel[3]!);
  rect(r, cabX + cabL - 6, y1 - 1, 4, 4, RAMPS.steel[3]!);

  // Giroflex âmbar (base)
  if (spec.beacon) {
    rect(r, cabX + 4, cy - 5, 5, 10, BRAND_COLORS.orange);
    rectOutline(r, cabX + 4, cy - 5, 5, 10, INK);
  }

  // Faróis dianteiros e lanternas traseiras
  rect(r, x1 - 3, y0 + 4, 3, 5, DETAIL.lampOn);
  rect(r, x1 - 3, y1 - 9, 3, 5, DETAIL.lampOn);
  rect(r, x0, y0 + 4, 2, 5, hex('#c0392b'));
  rect(r, x0, y1 - 9, 2, 5, hex('#c0392b'));

  outlineSilhouette(r, INK);
  return r;
}
