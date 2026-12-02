import { SPRITES_EXTRA, type ExtraIconName } from './pixelIconsExtra';

/** Ícones SVG 16×16 em pixel art próprios do ENERGIA WORLD (zero emojis de sistema). */

export type PixelIconName =
  | 'missions'
  | 'library'
  | 'shop'
  | 'character'
  | 'chat'
  | 'help'
  | 'fullscreen'
  | 'heart'
  | 'food'
  | 'clinic'
  | 'snack'
  | 'water'
  | 'bolt'
  | 'search'
  | 'check'
  | 'book'
  | 'list'
  | 'trophy'
  | ExtraIconName;

type RectDef = [x: number, y: number, w: number, h: number, fill: string];

const SVG_NS = 'http://www.w3.org/2000/svg';

const INK = '#2b180a';
const GOLD = '#f2b705';
const GOLD_HI = '#ffe580';
const CREAM = '#fff5dc';
const WOOD = '#8f4f22';
const WOOD_LT = '#c97d3b';
const PETROL = '#1d6596';
const GREEN = '#2bb673';
const GREEN_LT = '#76e8a9';
const RED = '#d93c3c';
const RED_HI = '#ff8a8a';
const WATER = '#49a6e8';
const WATER_HI = '#bfe6ff';

const SPRITES: Record<PixelIconName, RectDef[]> = {
  ...SPRITES_EXTRA,
  missions: [
    [3, 2, 10, 13, INK],
    [4, 3, 8, 11, WOOD_LT],
    [5, 4, 6, 9, CREAM],
    [6, 1, 4, 3, INK],
    [7, 2, 2, 1, GOLD],
    [6, 6, 4, 1, WOOD],
    [6, 8, 4, 1, WOOD],
    [6, 10, 3, 1, GREEN],
  ],
  trophy: [
    [4, 2, 8, 7, INK],
    [2, 3, 12, 4, INK],
    [5, 3, 6, 5, GOLD],
    [3, 4, 2, 2, GOLD_HI],
    [11, 4, 2, 2, GOLD_HI],
    [6, 3, 2, 4, CREAM],
    [7, 9, 2, 3, INK],
    [7, 9, 2, 2, GOLD],
    [4, 12, 8, 2, INK],
    [5, 12, 6, 1, WOOD_LT],
  ],
  library: [
    [2, 2, 12, 12, INK],
    [3, 3, 10, 10, CREAM],
    [7, 3, 2, 10, WOOD],
    [4, 5, 2, 1, PETROL],
    [4, 7, 2, 1, PETROL],
    [4, 9, 2, 1, WOOD_LT],
    [10, 5, 2, 1, RED],
    [10, 7, 2, 1, PETROL],
    [10, 9, 2, 1, GREEN],
  ],
  shop: [
    [2, 3, 12, 11, INK],
    [3, 4, 10, 9, WOOD_LT],
    [3, 4, 3, 3, RED],
    [6, 4, 4, 3, CREAM],
    [10, 4, 3, 3, RED],
    [4, 8, 8, 5, CREAM],
    [6, 9, 4, 4, GOLD],
  ],
  character: [
    [4, 1, 8, 5, GOLD],
    [3, 5, 10, 2, GOLD_HI],
    [5, 7, 6, 4, '#f3c098'],
    [6, 8, 1, 1, INK],
    [9, 8, 1, 1, INK],
    [4, 11, 8, 4, PETROL],
    [7, 12, 2, 2, GOLD],
  ],
  chat: [
    [2, 2, 12, 9, INK],
    [3, 3, 10, 7, CREAM],
    [4, 11, 4, 2, INK],
    [5, 10, 2, 2, CREAM],
    [5, 5, 2, 2, PETROL],
    [8, 5, 2, 2, PETROL],
    [11, 5, 1, 2, PETROL],
  ],
  help: [
    [3, 2, 10, 12, INK],
    [4, 3, 8, 10, WOOD_LT],
    [6, 5, 4, 2, CREAM],
    [9, 7, 2, 2, CREAM],
    [7, 9, 2, 1, CREAM],
    [7, 11, 2, 1, GOLD_HI],
  ],
  fullscreen: [
    [2, 2, 5, 2, GOLD],
    [2, 2, 2, 5, GOLD],
    [9, 2, 5, 2, GOLD],
    [12, 2, 2, 5, GOLD],
    [2, 12, 5, 2, GOLD],
    [2, 9, 2, 5, GOLD],
    [9, 12, 5, 2, GOLD],
    [12, 9, 2, 5, GOLD],
  ],
  heart: [
    [3, 3, 4, 2, INK],
    [9, 3, 4, 2, INK],
    [2, 5, 12, 4, INK],
    [4, 9, 8, 3, INK],
    [6, 12, 4, 2, INK],
    [3, 4, 4, 3, RED],
    [9, 4, 4, 3, RED],
    [3, 6, 10, 3, RED],
    [5, 9, 6, 2, RED],
    [7, 11, 2, 2, RED],
    [4, 5, 2, 2, RED_HI],
  ],
  food: [
    [7, 2, 2, 2, WOOD],
    [9, 2, 3, 2, GREEN],
    [4, 4, 8, 8, INK],
    [5, 5, 6, 6, RED],
    [6, 6, 2, 2, GOLD_HI],
    [5, 10, 6, 2, '#d87a1c'],
  ],
  clinic: [
    [2, 2, 12, 12, INK],
    [3, 3, 10, 10, CREAM],
    [7, 4, 2, 8, GREEN],
    [4, 7, 8, 2, GREEN],
  ],
  snack: [
    [3, 4, 10, 9, INK],
    [4, 5, 8, 7, WOOD_LT],
    [5, 3, 6, 2, GOLD],
    [5, 7, 6, 3, CREAM],
    [7, 8, 2, 2, RED],
  ],
  water: [
    [7, 2, 2, 2, INK],
    [5, 4, 6, 3, INK],
    [4, 7, 8, 5, INK],
    [5, 12, 6, 2, INK],
    [6, 5, 4, 2, WATER],
    [5, 7, 6, 5, WATER],
    [6, 7, 2, 3, WATER_HI],
  ],
  bolt: [
    [7, 1, 5, 2, INK],
    [5, 3, 5, 3, INK],
    [3, 6, 10, 3, INK],
    [6, 9, 5, 3, INK],
    [5, 12, 4, 3, INK],
    [8, 2, 3, 2, GOLD],
    [6, 4, 3, 2, GOLD_HI],
    [4, 7, 7, 1, GOLD],
    [7, 9, 3, 2, GOLD],
    [6, 11, 2, 3, GOLD],
  ],
  search: [
    [3, 2, 7, 7, INK],
    [4, 3, 5, 5, WATER_HI],
    [9, 9, 2, 2, INK],
    [11, 11, 3, 3, WOOD],
    [5, 4, 2, 2, CREAM],
  ],
  check: [
    [2, 2, 12, 12, INK],
    [3, 3, 10, 10, GREEN],
    [10, 5, 2, 3, GREEN_LT],
    [8, 8, 2, 3, CREAM],
    [6, 10, 2, 2, CREAM],
    [4, 8, 2, 2, CREAM],
    [10, 5, 2, 3, CREAM],
  ],
  book: [
    [3, 2, 10, 12, INK],
    [4, 3, 8, 10, PETROL],
    [4, 3, 2, 10, WOOD],
    [7, 5, 4, 2, GOLD],
    [7, 8, 4, 1, CREAM],
  ],
  list: [
    [2, 3, 2, 2, GOLD],
    [5, 3, 9, 2, CREAM],
    [2, 7, 2, 2, GOLD],
    [5, 7, 9, 2, CREAM],
    [2, 11, 2, 2, GREEN_LT],
    [5, 11, 9, 2, CREAM],
  ],
};

export function pixelIcon(name: PixelIconName, size = 16): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('ew-pixel-icon');

  for (const [x, y, w, h, fill] of SPRITES[name]) {
    const r = document.createElementNS(SVG_NS, 'rect');
    r.setAttribute('x', String(x));
    r.setAttribute('y', String(y));
    r.setAttribute('width', String(w));
    r.setAttribute('height', String(h));
    r.setAttribute('fill', fill);
    svg.appendChild(r);
  }
  return svg;
}
