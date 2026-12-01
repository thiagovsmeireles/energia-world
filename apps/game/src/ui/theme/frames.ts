import { hash2 } from '../../art/noise';
import { createRaster, hex, type Color, type MemoryRaster } from '../../art/raster';

/**
 * Peças de pixel art da interface (molduras 9-slice, botões, campos, cartões, texturas).
 * Tudo é desenhado por código a partir da interface Raster do projeto: nenhum arquivo externo.
 * A moldura combina madeira escura com cantoneiras de latão e rebites — identidade própria da
 * Construtora Energia (sala de máquinas / quadro de comando), sem copiar nenhum jogo.
 *
 * Cada função devolve o raster em escala de 1 pixel de arte; o CSS amplia por inteiro (--ew-px).
 */

const C = (s: string): Color => hex(s);
const CLEAR: Color = 0;

export const INK = C('#2a160b');

export interface Slice { top: number; right: number; bottom: number; left: number }

export interface NineSlice {
  raster: MemoryRaster;
  slice: Slice;
}

// ── madeira ──────────────────────────────────────────────────────────────────
/** Camadas da borda de madeira, de fora (0) para dentro, para o lado iluminado (cima/esquerda) e o sombreado. */
const WOOD_LIT = ['#2a160b', '#d9a366', '#bc7d43', '#a56730', '#8f5629', '#7a4821', '#5e3519', '#3a1f0e'].map(C);
const WOOD_DARK = ['#2a160b', '#a86a38', '#8f5629', '#7a4821', '#69401c', '#58341a', '#46280f', '#3a1f0e'].map(C);
const WOOD_LIT_THIN = ['#2a160b', '#c98e55', '#a56730', '#7a4821', '#3a1f0e'].map(C);
const WOOD_DARK_THIN = ['#2a160b', '#8f5629', '#69401c', '#58341a', '#3a1f0e'].map(C);

const BRASS = { hi: C('#fff0b0'), base: C('#e4b44c'), shade: C('#b3822a'), deep: C('#7b5314'), rivetHi: C('#fff6cf'), rivet: C('#8a5f18') };

function plate(r: MemoryRaster, x0: number, y0: number, w: number, h: number, rivet: boolean) {
  r.fillRect(x0, y0, w, h, INK);
  r.fillRect(x0 + 1, y0 + 1, w - 2, h - 2, BRASS.base);
  r.fillRect(x0 + 1, y0 + 1, w - 2, 1, BRASS.hi);
  r.fillRect(x0 + 1, y0 + 1, 1, h - 2, BRASS.hi);
  r.fillRect(x0 + 1, y0 + h - 2, w - 2, 1, BRASS.shade);
  r.fillRect(x0 + w - 2, y0 + 1, 1, h - 2, BRASS.shade);
  if (rivet) {
    const cx = x0 + Math.floor(w / 2) - 1, cy = y0 + Math.floor(h / 2) - 1;
    r.fillRect(cx, cy, 2, 2, BRASS.rivet);
    r.setPixel(cx, cy, BRASS.rivetHi);
  }
}

/** Moldura de painel: madeira com cantoneiras de latão. `b` = espessura em pixels de arte. */
export function panelFrame(b: number, thin = false): NineSlice {
  const size = b * 2 + Math.max(4, b);
  const r = createRaster(size, size);
  const lit = thin ? WOOD_LIT_THIN : WOOD_LIT;
  const dark = thin ? WOOD_DARK_THIN : WOOD_DARK;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dTop = y, dLeft = x, dBottom = size - 1 - y, dRight = size - 1 - x;
    const d = Math.min(dTop, dLeft, dBottom, dRight);
    if (d >= b) continue; // centro (transparente: o fundo vem do CSS)
    let c: Color;
    if (d === dTop && dTop <= dLeft) c = lit[d]!;
    else if (d === dLeft) c = lit[d]!;
    else c = dark[d]!;
    r.setPixel(x, y, c);
  }
  // cantoneiras
  plate(r, 0, 0, b, b, !thin);
  plate(r, size - b, 0, b, b, !thin);
  plate(r, 0, size - b, b, b, !thin);
  plate(r, size - b, size - b, b, b, !thin);
  // cantos arredondados em 1 pixel
  for (const [x, y] of [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]] as const) r.setPixel(x, y, CLEAR);
  return { raster: r, slice: { top: b, right: b, bottom: b, left: b } };
}

// ── botões ───────────────────────────────────────────────────────────────────
export type ButtonVariant = 'parchment' | 'gold' | 'green' | 'danger' | 'wood';
export type ButtonState = 'normal' | 'hover' | 'pressed';

interface ButtonPalette { face: string; hi: string; shade: string; deep: string; hover: string; pressed: string }

export const BUTTON_PALETTES: Record<ButtonVariant, ButtonPalette> = {
  parchment: { face: '#f1dfb0', hi: '#fff8e2', shade: '#d3b273', deep: '#a98448', hover: '#fbeecb', pressed: '#dcc189' },
  gold: { face: '#f4bd2f', hi: '#ffe99a', shade: '#d28f12', deep: '#9c6008', hover: '#ffcf50', pressed: '#dba11d' },
  green: { face: '#4cae6a', hi: '#9be6b1', shade: '#2f8049', deep: '#1c5030', hover: '#62c581', pressed: '#3d9059' },
  danger: { face: '#d8534b', hi: '#ffa59b', shade: '#a53531', deep: '#6e1d1b', hover: '#e8675f', pressed: '#bd423d' },
  wood: { face: '#7a4a28', hi: '#b8814b', shade: '#5a331a', deep: '#3a1f0e', hover: '#8c5830', pressed: '#693e20' },
};

/** Botão em 9-slice 16x16 (bordas 4/4/5/4): contorno, brilho, corpo e degrau de profundidade embaixo. */
export function buttonFrame(variant: ButtonVariant, state: ButtonState): NineSlice {
  const p = BUTTON_PALETTES[variant];
  const W = 16, H = 16;
  const r = createRaster(W, H);
  const face = C(state === 'hover' ? p.hover : state === 'pressed' ? p.pressed : p.face);
  const hi = C(p.hi), shade = C(p.shade), deep = C(p.deep);
  r.fillRect(0, 0, W, H, INK);
  r.fillRect(1, 1, W - 2, H - 2, face);
  if (state !== 'pressed') {
    r.fillRect(1, 1, W - 2, 1, hi); // brilho superior
    r.fillRect(1, 1, 1, H - 2, hi); // brilho esquerdo
    r.fillRect(W - 3, 2, 2, H - 4, shade); // sombra direita
    r.fillRect(1, H - 4, W - 2, 2, shade); // sombra inferior
    r.fillRect(1, H - 3, W - 2, 2, deep); // degrau de profundidade
    r.fillRect(W - 2, 2, 1, H - 4, deep);
  } else {
    r.fillRect(1, 1, W - 2, 2, shade); // pressionado: luz invertida
    r.fillRect(1, 1, 2, H - 2, shade);
    r.fillRect(2, H - 2, W - 4, 1, C(p.pressed));
  }
  r.fillRect(1, H - 2, W - 2, 1, state === 'pressed' ? C(p.pressed) : INK);
  for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]] as const) r.setPixel(x, y, CLEAR);
  for (const [x, y] of [[1, 1], [W - 2, 1]] as const) r.setPixel(x, y, state === 'pressed' ? shade : hi);
  return { raster: r, slice: { top: 4, right: 4, bottom: 5, left: 4 } };
}

// ── campo de texto, cartões, plaqueta ────────────────────────────────────────
/** Campo "afundado" (entrada de texto / ranhura). */
export function inputFrame(focus: boolean): NineSlice {
  const S = 12;
  const r = createRaster(S, S);
  const ink = C(focus ? '#2a160b' : '#5d3a1d');
  r.fillRect(0, 0, S, S, ink);
  r.fillRect(1, 1, S - 2, S - 2, C('#c9a46a'));
  r.fillRect(2, 2, S - 3, S - 3, C('#ead3a0'));
  r.fillRect(3, 3, S - 5, S - 5, C(focus ? '#fffdf2' : '#fff8e4'));
  r.fillRect(S - 3, 2, 1, S - 4, C('#fffdf4'));
  r.fillRect(2, S - 3, S - 4, 1, C('#fffdf4'));
  if (focus) { r.fillRect(1, 1, S - 2, 1, C('#f2b705')); r.fillRect(1, S - 2, S - 2, 1, C('#f2b705')); r.fillRect(1, 1, 1, S - 2, C('#f2b705')); r.fillRect(S - 2, 1, 1, S - 2, C('#f2b705')); }
  for (const [x, y] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]] as const) r.setPixel(x, y, CLEAR);
  return { raster: r, slice: { top: 3, right: 3, bottom: 3, left: 3 } };
}

export type CardState = 'normal' | 'hover' | 'selected';

/** Cartão de papel (lista, setor, item de loja). */
export function cardFrame(state: CardState): NineSlice {
  const S = 12;
  const r = createRaster(S, S);
  const outer = state === 'selected' ? INK : C('#6b3b18');
  r.fillRect(0, 0, S, S, outer);
  if (state === 'selected') {
    r.fillRect(1, 1, S - 2, S - 2, C('#f2b705'));
    r.fillRect(1, 1, S - 2, 1, C('#ffe58a'));
    r.fillRect(1, 1, 1, S - 2, C('#ffe58a'));
    r.fillRect(2, 2, S - 4, S - 4, INK);
    r.fillRect(3, 3, S - 6, S - 6, C('#fff0b8'));
  } else {
    r.fillRect(1, 1, S - 2, S - 2, C(state === 'hover' ? '#fffdf0' : '#fff6dc'));
    r.fillRect(1, S - 2, S - 2, 1, C('#d9bd85'));
    r.fillRect(S - 2, 1, 1, S - 2, C('#d9bd85'));
    if (state === 'hover') { r.fillRect(0, 0, S, S, INK); r.fillRect(1, 1, S - 2, S - 2, C('#fffdf0')); r.fillRect(1, S - 2, S - 2, 1, C('#e8c35a')); }
  }
  for (const [x, y] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]] as const) r.setPixel(x, y, CLEAR);
  return { raster: r, slice: { top: 3, right: 3, bottom: 3, left: 3 } };
}

/** Plaqueta de latão (nome do interlocutor, selos). */
export function plaqueFrame(): NineSlice {
  const S = 12;
  const r = createRaster(S, S);
  r.fillRect(0, 0, S, S, INK);
  r.fillRect(1, 1, S - 2, S - 2, BRASS.base);
  r.fillRect(1, 1, S - 2, 1, BRASS.hi);
  r.fillRect(1, 1, 1, S - 2, BRASS.hi);
  r.fillRect(S - 2, 2, 1, S - 3, BRASS.shade);
  r.fillRect(2, S - 2, S - 3, 1, BRASS.shade);
  r.fillRect(1, S - 2, S - 2, 1, BRASS.deep);
  for (const [x, y] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]] as const) r.setPixel(x, y, CLEAR);
  return { raster: r, slice: { top: 3, right: 3, bottom: 3, left: 3 } };
}

/** Moldura simples de retrato (madeira fina + vão interno). */
export function portraitFrame(): NineSlice {
  const S = 14;
  const b = 4;
  const r = createRaster(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.min(y, x, S - 1 - y, S - 1 - x);
    if (d >= b) continue;
    r.setPixel(x, y, (d === y || d === x) ? WOOD_LIT_THIN[d]! : WOOD_DARK_THIN[d]!);
  }
  for (const [x, y] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]] as const) r.setPixel(x, y, CLEAR);
  return { raster: r, slice: { top: b, right: b, bottom: b, left: b } };
}

// ── texturas repetíveis ──────────────────────────────────────────────────────
/** Pergaminho: base clara com fibras discretas. 16x16, repetível. */
export function parchmentTile(seed = 7): MemoryRaster {
  const r = createRaster(16, 16);
  const base = C('#f3e3b9'), dark = C('#ead3a1'), darker = C('#e0c78f'), light = C('#f9edcc');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const h = hash2(x, y, seed);
    r.setPixel(x, y, h > 0.93 ? darker : h > 0.8 ? dark : h < 0.05 ? light : base);
  }
  return r;
}

/** Tábuas de madeira (barra de título/rodapé). 32x16, repetível; `tone` 0 = média, 1 = escura. */
export function woodPlankTile(tone: 0 | 1 = 0): MemoryRaster {
  const r = createRaster(32, 16);
  const ramp = tone === 0 ? ['#936034', '#7d4c27', '#6f4122', '#5f361c', '#4a2a14'] : ['#6f4122', '#5d3619', '#4f2d15', '#412510', '#2f1a0b'];
  const [hi, a, b, c, seam] = ramp.map(C) as [Color, Color, Color, Color, Color];
  for (let plank = 0; plank < 2; plank++) {
    const y0 = plank * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) {
      const h = hash2(x >> 1, y + plank * 8, 31 + tone);
      const streak = hash2(x >> 3, plank * 3, 5) > 0.5;
      let col = y === 0 ? hi : y === 7 ? seam : y === 6 ? c : h > 0.82 ? c : h < 0.18 ? hi : streak ? a : b;
      if (y === 0 && h > 0.6) col = a;
      r.setPixel(x, y0 + y, col);
    }
    // pregos de latão
    const nx = plank === 0 ? 4 : 20;
    r.setPixel(nx, y0 + 3, BRASS.hi);
    r.setPixel(nx + 1, y0 + 3, BRASS.shade);
    r.setPixel(nx, y0 + 4, BRASS.shade);
    r.setPixel(nx + 1, y0 + 4, BRASS.deep);
  }
  return r;
}

/** Corda/cordão decorativo para divisórias (16x4, repetível). */
export function ropeTile(): MemoryRaster {
  const r = createRaster(8, 4);
  const cols = ['#5b3317', '#9d6a38', '#c99356', '#9d6a38'].map(C);
  for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) r.setPixel(x, y, cols[(y + (x >> 1)) & 3]!);
  return r;
}

/** Pano de fundo da pré-visualização do personagem: sala técnica com quadro de comando e janela (72x68). */
export function stageBackdrop(): MemoryRaster {
  const W = 72, H = 68;
  const r = createRaster(W, H);
  const wall = ['#34535f', '#3d5f6d', '#466b7a'].map(C);
  const floorA = C('#7b5a3a'), floorB = C('#6c4e32'), floorLine = C('#4d3722');
  const horizon = 40;
  for (let y = 0; y < horizon; y++) for (let x = 0; x < W; x++) {
    const band = y < 12 ? 0 : y < 26 ? 1 : 2;
    const h = hash2(x, y, 3);
    r.setPixel(x, y, h > 0.96 ? wall[(band + 1) % 3]! : wall[band]!);
  }
  // quadro de comando ao fundo
  r.fillRect(4, 6, 24, 22, INK);
  r.fillRect(5, 7, 22, 20, C('#2c3d49'));
  for (let i = 0; i < 4; i++) r.fillRect(7 + i * 5, 10, 3, 3, C(i === 1 ? '#f2b705' : i === 3 ? '#2bb673' : '#5b7684'));
  r.fillRect(7, 17, 18, 2, C('#1f2c35'));
  r.fillRect(7, 21, 10, 2, C('#1f2c35'));
  // janela com céu de entardecer
  r.fillRect(44, 5, 24, 24, INK);
  r.fillRect(45, 6, 22, 22, C('#f0b06a'));
  r.fillRect(45, 6, 22, 7, C('#f6c98a'));
  r.fillRect(45, 18, 22, 10, C('#d98a52'));
  r.fillRect(55, 6, 2, 22, INK);
  r.fillRect(45, 16, 22, 2, INK);
  // piso de tábuas
  for (let y = horizon; y < H; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor((y - horizon) / 6);
    const off = (row % 2) * 10;
    const seam = (x + off) % 20 === 0 || (y - horizon) % 6 === 0;
    r.setPixel(x, y, seam ? floorLine : (hash2(x >> 1, y, 9) > 0.8 ? floorB : floorA));
  }
  r.fillRect(0, horizon - 2, W, 2, C('#2b1b10'));
  r.fillRect(0, horizon, W, 1, C('#9a7448'));
  return r;
}

/** Pedestal (plataforma elíptica com aro de latão) 44x12. */
export function pedestal(): MemoryRaster {
  const W = 44, H = 12;
  const r = createRaster(W, H);
  const cx = W / 2, cy = H / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5 - cx) / (W / 2), dy = (y + 0.5 - cy) / (H / 2);
    const d = dx * dx + dy * dy;
    if (d <= 1) r.setPixel(x, y, d > 0.86 ? (dy < 0 ? BRASS.base : BRASS.shade) : d > 0.72 ? C('#3a2614') : d > 0.4 ? C('#5a3f22') : C('#74522c'));
  }
  return r;
}
