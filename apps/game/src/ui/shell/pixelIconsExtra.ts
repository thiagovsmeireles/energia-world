/** Ícones pixel 16x16 adicionais (áudio, EPIs, setores, avisos). Mesmo formato de pixelIcons.ts: [x, y, largura, altura, cor]. */

export type RectDef = [x: number, y: number, w: number, h: number, fill: string];

const INK = '#2a160b';
const GOLD = '#f2b705';
const GOLD_HI = '#ffe580';
const GOLD_DK = '#b98308';
const CREAM = '#fff5dc';
const WOOD = '#8f4f22';
const WOOD_LT = '#c97d3b';
const PETROL = '#1d6596';
const PETROL_DK = '#0b3c5d';
const GREEN = '#2bb673';
const RED = '#d93c3c';
const WATER = '#49a6e8';
const WATER_HI = '#bfe6ff';
const STEEL = '#8a96a0';
const STEEL_LT = '#d3dbe0';
const STEEL_DK = '#4a545d';
const ORANGE = '#e8772e';
const PURPLE = '#9b59b6';
const BROWN = '#8a5a2c';

const mirror = (rects: RectDef[]): RectDef[] => rects.map(([x, y, w, h, c]) => [16 - x - w, y, w, h, c]);

const speakerBase = (body: string, cone: string): RectDef[] => [
  [2, 5, 4, 1, INK], [2, 10, 4, 1, INK], [2, 5, 1, 6, INK], [3, 6, 3, 4, body], [3, 6, 3, 1, STEEL_LT],
  [6, 4, 1, 1, INK], [6, 11, 1, 1, INK], [6, 5, 1, 6, cone],
  [7, 3, 1, 1, INK], [7, 12, 1, 1, INK], [7, 4, 1, 8, cone],
  [8, 2, 1, 1, INK], [8, 13, 1, 1, INK], [8, 3, 1, 10, cone],
  [9, 2, 1, 12, INK],
];

const arrowLeft: RectDef[] = [
  [2, 7, 1, 2, INK], [3, 6, 1, 4, INK], [4, 5, 1, 6, INK], [5, 4, 1, 8, INK], [6, 3, 1, 10, INK], [7, 5, 7, 6, INK],
  [3, 7, 1, 2, GOLD], [4, 6, 1, 4, GOLD], [5, 5, 1, 6, GOLD], [6, 4, 1, 8, GOLD], [7, 6, 6, 4, GOLD],
  [7, 6, 6, 1, GOLD_HI], [4, 6, 1, 1, GOLD_HI], [5, 5, 1, 1, GOLD_HI], [6, 4, 1, 1, GOLD_HI],
];

function triangleRight(): RectDef[] {
  const out: RectDef[] = [];
  for (let r = 0; r < 11; r++) out.push([3, 3 + r, 2 + r, 1, INK]);
  for (let r = 3; r < 10; r++) out.push([4, 3 + r, Math.max(1, r - 2), 1, WATER_HI]);
  out.push([5, 11, 1, 1, INK], [7, 11, 1, 1, INK], [9, 11, 1, 1, INK]);
  return out;
}

function warn(): RectDef[] {
  const out: RectDef[] = [];
  for (let y = 2; y <= 13; y++) {
    const half = Math.floor((y - 2) / 2);
    out.push([7 - half, y, 2 + half * 2, 1, INK]);
  }
  for (let y = 6; y <= 11; y++) {
    const half = Math.floor((y - 6) / 2);
    out.push([7 - half, y, 2 + half * 2, 1, GOLD]);
  }
  out.push([7, 6, 2, 3, INK], [7, 10, 2, 1, INK]);
  return out;
}

export const SPRITES_EXTRA = {
  speaker: [
    ...speakerBase(STEEL_LT, STEEL),
    [11, 6, 1, 4, GOLD_HI], [12, 5, 1, 1, GOLD], [13, 4, 1, 1, GOLD], [13, 5, 1, 6, GOLD], [12, 10, 1, 1, GOLD], [13, 11, 1, 1, GOLD],
  ],
  'speaker-off': [
    ...speakerBase('#9aa3aa', STEEL_DK),
    [11, 6, 1, 1, RED], [12, 7, 1, 1, RED], [13, 8, 1, 1, RED], [14, 9, 1, 1, RED], [14, 6, 1, 1, RED], [13, 7, 1, 1, RED], [12, 8, 1, 1, RED], [11, 9, 1, 1, RED],
  ],
  'arrow-left': arrowLeft,
  'arrow-right': mirror(arrowLeft),
  lock: [
    [6, 2, 4, 1, INK], [5, 3, 1, 5, INK], [10, 3, 1, 5, INK], [6, 3, 1, 4, STEEL_LT],
    [4, 7, 8, 7, INK], [5, 8, 6, 5, GOLD], [5, 8, 6, 1, GOLD_HI], [7, 9, 2, 2, INK], [7, 11, 2, 1, INK],
  ],
  shield: [
    [3, 2, 10, 2, INK], [3, 4, 10, 5, INK], [4, 9, 8, 2, INK], [5, 11, 6, 1, INK], [6, 12, 4, 1, INK], [7, 13, 2, 1, INK],
    [4, 3, 8, 1, WATER], [4, 4, 8, 5, PETROL], [5, 9, 6, 2, PETROL], [6, 11, 4, 1, PETROL], [7, 12, 2, 1, PETROL],
    [5, 7, 1, 1, CREAM], [6, 8, 1, 1, CREAM], [7, 9, 1, 1, CREAM], [8, 8, 1, 1, CREAM], [9, 7, 1, 1, CREAM], [10, 6, 1, 1, CREAM],
  ],
  helmet: [
    [5, 2, 6, 1, INK], [4, 3, 8, 1, INK], [3, 4, 10, 1, INK], [2, 5, 12, 4, INK], [1, 9, 14, 3, INK],
    [5, 3, 6, 1, GOLD], [4, 4, 8, 1, GOLD], [3, 5, 10, 3, GOLD], [3, 8, 10, 1, '#d99a06'],
    [2, 9, 12, 2, GOLD], [2, 10, 12, 1, GOLD_DK], [7, 3, 2, 5, GOLD_HI], [4, 5, 2, 1, GOLD_HI],
  ],
  boots: [
    [5, 2, 5, 10, INK], [5, 10, 9, 3, INK],
    [6, 3, 3, 7, BROWN], [6, 10, 7, 2, BROWN], [11, 10, 2, 2, STEEL_LT],
    [6, 4, 3, 1, CREAM], [6, 6, 3, 1, CREAM], [6, 8, 3, 1, CREAM], [5, 12, 9, 1, '#15110e'],
  ],
  gloves: [
    [4, 3, 8, 10, INK], [12, 8, 2, 3, INK], [5, 4, 6, 8, GOLD], [12, 9, 1, 1, GOLD],
    [6, 4, 1, 3, INK], [8, 4, 1, 3, INK], [5, 4, 6, 1, GOLD_HI], [4, 12, 8, 2, STEEL_DK], [5, 12, 6, 1, STEEL],
  ],
  glasses: [
    [2, 6, 5, 4, INK], [3, 7, 3, 2, WATER_HI], [9, 6, 5, 4, INK], [10, 7, 3, 2, WATER_HI], [7, 7, 2, 1, INK], [1, 6, 1, 1, INK], [14, 6, 1, 1, INK],
    [3, 7, 1, 1, CREAM], [10, 7, 1, 1, CREAM],
  ],
  vest: [
    [3, 2, 10, 12, INK], [4, 3, 3, 10, ORANGE], [9, 3, 3, 10, ORANGE], [7, 3, 2, 6, PETROL_DK],
    [4, 7, 3, 1, CREAM], [9, 7, 3, 1, CREAM], [4, 10, 3, 1, CREAM], [9, 10, 3, 1, CREAM], [4, 3, 1, 10, '#f19556'],
  ],
  ruler: triangleRight(),
  team: [
    [4, 2, 3, 3, INK], [5, 3, 1, 1, '#f3c098'], [3, 5, 5, 8, INK], [4, 6, 3, 6, PURPLE],
    [9, 2, 3, 3, INK], [10, 3, 1, 1, '#f3c098'], [8, 5, 5, 8, INK], [9, 6, 3, 6, PETROL],
    [4, 6, 3, 1, '#c58fe0'], [9, 6, 3, 1, WATER], [5, 9, 1, 3, GOLD], [10, 9, 1, 3, GOLD],
  ],
  truck: [
    [1, 4, 8, 7, INK], [2, 5, 6, 5, CREAM], [2, 8, 6, 1, GREEN], [9, 6, 5, 5, INK], [10, 7, 3, 2, WATER_HI], [10, 9, 3, 1, GREEN],
    [1, 11, 14, 1, INK], [3, 11, 3, 3, INK], [4, 12, 1, 1, STEEL_LT], [10, 11, 3, 3, INK], [11, 12, 1, 1, STEEL_LT],
  ],
  crate: [
    [2, 4, 12, 10, INK], [3, 5, 10, 8, WOOD_LT], [3, 7, 10, 1, WOOD], [3, 10, 10, 1, WOOD], [7, 5, 2, 8, WOOD],
    [3, 5, 10, 1, '#e0a066'], [10, 8, 3, 2, CREAM], [11, 9, 1, 1, RED],
  ],
  cap: [
    [6, 3, 4, 1, INK], [4, 4, 8, 1, INK], [2, 5, 12, 1, INK], [1, 6, 14, 1, INK], [2, 7, 12, 1, INK], [4, 8, 8, 1, INK], [6, 9, 4, 1, INK],
    [5, 4, 6, 1, PETROL], [3, 5, 10, 1, PETROL], [2, 6, 12, 1, WATER], [3, 7, 10, 1, PETROL], [5, 8, 6, 1, PETROL_DK],
    [4, 9, 8, 3, INK], [5, 9, 6, 2, PETROL_DK], [14, 7, 1, 5, GOLD], [13, 12, 3, 2, GOLD], [13, 13, 3, 1, GOLD_DK],
  ],
  substation: [
    [2, 8, 12, 6, INK], [3, 9, 10, 4, STEEL], [3, 9, 10, 1, STEEL_LT], [4, 11, 1, 2, STEEL_DK], [6, 11, 1, 2, STEEL_DK], [9, 11, 1, 2, STEEL_DK], [11, 11, 1, 2, STEEL_DK],
    [4, 4, 2, 5, INK], [4, 5, 1, 3, CREAM], [7, 2, 2, 7, INK], [7, 3, 1, 5, CREAM], [10, 4, 2, 5, INK], [10, 5, 1, 3, CREAM],
    [4, 3, 2, 1, GOLD], [7, 1, 2, 1, GOLD], [10, 3, 2, 1, GOLD],
  ],
  close: [
    [3, 3, 2, 2, INK], [5, 5, 2, 2, INK], [7, 7, 2, 2, INK], [9, 9, 2, 2, INK], [11, 11, 2, 2, INK],
    [11, 3, 2, 2, INK], [9, 5, 2, 2, INK], [5, 9, 2, 2, INK], [3, 11, 2, 2, INK],
  ],
  info: [
    [5, 2, 6, 12, INK], [3, 4, 10, 8, INK], [4, 3, 8, 10, WATER], [7, 4, 2, 2, CREAM], [7, 7, 2, 5, CREAM], [4, 3, 8, 1, WATER_HI],
  ],
  warn: warn(),
  error: [
    [5, 2, 6, 12, INK], [3, 4, 10, 8, INK], [4, 3, 8, 10, RED],
    [5, 5, 1, 1, CREAM], [6, 6, 1, 1, CREAM], [7, 7, 2, 2, CREAM], [9, 6, 1, 1, CREAM], [10, 5, 1, 1, CREAM],
    [6, 9, 1, 1, CREAM], [5, 10, 1, 1, CREAM], [9, 9, 1, 1, CREAM], [10, 10, 1, 1, CREAM],
  ],
  coin: [
    [5, 2, 6, 12, INK], [3, 4, 10, 8, INK], [4, 3, 8, 10, GOLD], [5, 4, 6, 8, GOLD_HI], [7, 5, 2, 6, GOLD_DK], [5, 4, 2, 1, CREAM],
  ],
} satisfies Record<string, RectDef[]>;

export type ExtraIconName = keyof typeof SPRITES_EXTRA;
