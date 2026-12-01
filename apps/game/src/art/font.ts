import { createRaster, type Color, type MemoryRaster, type Raster } from './raster';

/**
 * Fonte pixel original "Energia 5x7" (maiúsculas, dígitos, pontuação e acentos do português).
 * Usada nas placas dos prédios (arte gerada) e nos textos do mundo (BitmapText do Phaser).
 *
 * Célula: 3 linhas de acento + 7 de corpo + 2 de descendente = 12 px de altura.
 */
export const FONT_ACCENT_ROWS = 3;
export const FONT_CAP = 7;
export const FONT_CELL_H = FONT_ACCENT_ROWS + FONT_CAP + 2;
export const FONT_SPACING = 1;

const G: Record<string, string> = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####',
  F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.####',
  H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '###|.#.|.#.|.#.|.#.|.#.|###',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.',
  T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  '1': '.#.|##.|.#.|.#.|.#.|.#.|###',
  '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
  '3': '####.|....#|....#|.###.|....#|....#|####.',
  '4': '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  '5': '#####|#....|####.|....#|....#|#...#|.###.',
  '6': '.###.|#....|#....|####.|#...#|#...#|.###.',
  '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
  '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  '9': '.###.|#...#|#...#|.####|....#|....#|.###.',
  ' ': '...|...|...|...|...|...|...',
  '.': '.|.|.|.|.|.|#',
  ',': '..|..|..|..|..|..|.#|#.',
  ':': '.|.|#|.|.|#|.',
  ';': '..|..|.#|..|..|.#|#.',
  '-': '...|...|...|###|...|...|...',
  '—': '.....|.....|.....|#####|.....|.....|.....',
  '_': '....|....|....|....|....|....|####',
  '!': '#|#|#|#|#|.|#',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..',
  '/': '..#|..#|.#.|.#.|.#.|#..|#..',
  '(': '.#|#.|#.|#.|#.|#.|.#',
  ')': '#.|.#|.#|.#|.#|.#|#.',
  '[': '##|#.|#.|#.|#.|#.|##',
  ']': '##|.#|.#|.#|.#|.#|##',
  "'": '#|#|.|.|.|.|.',
  '"': '#.#|#.#|...|...|...|...|...',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '=': '....|....|####|....|####|....|....',
  '·': '.|.|.|#|.|.|.',
  '→': '.....|..#..|...#.|#####|...#.|..#..|.....',
  '←': '.....|..#..|.#...|#####|.#...|..#..|.....',
  '↑': '..#..|.###.|#.#.#|..#..|..#..|..#..|..#..',
  '↓': '..#..|..#..|..#..|..#..|#.#.#|.###.|..#..',
  '%': '##..#|##..#|...#.|..#..|.#...|#..##|#..##',
  '#': '.#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.',
  '&': '.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#',
  'º': '.#.|#.#|.#.|...|###|...|...',
  'ª': '.##|#.#|.##|...|###|...|...',
};

/** Marcas diacríticas (desenhadas nas linhas de acento ou de descendente). */
const MARKS: Record<string, { rows: string[]; below?: boolean }> = {
  '́': { rows: ['..#', '.#.'] }, // agudo
  '̀': { rows: ['#..', '.#.'] }, // grave
  '̂': { rows: ['.#.', '#.#'] }, // circunflexo
  '̃': { rows: ['.#.#', '#.#.'] }, // til
  '̈': { rows: ['...', '#.#'] }, // trema
  '̧': { rows: ['.#.', '##.'], below: true }, // cedilha
};

export interface Glyph {
  width: number;
  /** Matriz FONT_CELL_H x width (true = pixel aceso). */
  bits: boolean[][];
}

const cache = new Map<string, Glyph | null>();

function baseGlyph(ch: string): Glyph | null {
  const def = G[ch];
  if (!def) return null;
  const rows = def.split('|');
  const width = rows[0]!.length;
  const bits: boolean[][] = Array.from({ length: FONT_CELL_H }, () => new Array<boolean>(width).fill(false));
  rows.forEach((row, j) => {
    for (let i = 0; i < width; i++) if (row[i] === '#') bits[FONT_ACCENT_ROWS + j]![i] = true;
  });
  return { width, bits };
}

/** Glifo de um caractere (com acentos compostos via NFD). Minúsculas viram maiúsculas. */
export function glyphFor(ch: string): Glyph | null {
  if (cache.has(ch)) return cache.get(ch)!;
  const up = ch.toUpperCase();
  let g = baseGlyph(up);
  if (!g) {
    const nfd = up.normalize('NFD');
    const base = baseGlyph(nfd[0] ?? '');
    if (base) {
      g = { width: base.width, bits: base.bits.map((r) => [...r]) };
      for (const m of nfd.slice(1)) {
        const mark = MARKS[m];
        if (!mark) continue;
        const mw = mark.rows[0]!.length;
        const ox = Math.max(0, Math.floor((g.width - mw) / 2));
        const oy = mark.below ? FONT_ACCENT_ROWS + FONT_CAP : 0;
        mark.rows.forEach((row, j) => {
          for (let i = 0; i < mw; i++) if (row[i] === '#' && ox + i < g!.width) g!.bits[oy + j]![ox + i] = true;
        });
      }
    }
  }
  cache.set(ch, g);
  return g;
}

/** Largura do texto em pixels (escala 1). */
export function measureText(text: string): number {
  let w = 0;
  for (const ch of text) {
    const g = glyphFor(ch) ?? glyphFor('?')!;
    w += g.width + FONT_SPACING;
  }
  return Math.max(0, w - FONT_SPACING);
}

/**
 * Desenha texto num raster. (x, y) = canto superior esquerdo da LINHA DE MAIÚSCULAS
 * (os acentos sobem até 3 px acima de y).
 */
export function drawText(r: Raster, x: number, y: number, text: string, c: Color, shadow?: Color) {
  let cx = Math.round(x);
  const top = Math.round(y) - FONT_ACCENT_ROWS;
  for (const ch of text) {
    const g = glyphFor(ch) ?? glyphFor('?')!;
    for (let j = 0; j < FONT_CELL_H; j++) for (let i = 0; i < g.width; i++) {
      if (!g.bits[j]![i]) continue;
      if (shadow !== undefined) r.blendPixel(cx + i, top + j + 1, shadow);
      r.blendPixel(cx + i, top + j, c);
    }
    cx += g.width + FONT_SPACING;
  }
}

/** Conjunto de caracteres incluído no atlas da fonte para o Phaser. */
export const FONT_CHARSET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:;-—_!?/()[]\'"+=·→←↑↓%#&ºª' +
  'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ';

export interface FontAtlas {
  raster: MemoryRaster;
  chars: { ch: string; x: number; y: number; width: number; height: number }[];
  lineHeight: number;
}

/** Atlas branco da fonte (colorido via tint no Phaser). */
export function buildFontAtlas(): FontAtlas {
  const perRow = 16;
  const cellW = 6;
  const list = [...FONT_CHARSET];
  const rows = Math.ceil(list.length / perRow);
  const raster = createRaster(perRow * (cellW + 1), rows * (FONT_CELL_H + 1));
  const chars: FontAtlas['chars'] = [];
  list.forEach((ch, idx) => {
    const g = glyphFor(ch)!;
    const x = (idx % perRow) * (cellW + 1);
    const y = Math.floor(idx / perRow) * (FONT_CELL_H + 1);
    for (let j = 0; j < FONT_CELL_H; j++) for (let i = 0; i < g.width; i++) if (g.bits[j]![i]) raster.setPixel(x + i, y + j, 0xffffffff);
    chars.push({ ch, x, y, width: g.width, height: FONT_CELL_H });
  });
  return { raster, chars, lineHeight: FONT_CELL_H + 1 };
}
