/**
 * Interface de raster abstrata usada por TODOS os geradores de pixel art.
 *
 * Os geradores desenham apenas por meio desta interface; adaptadores convertem o
 * resultado para o destino concreto:
 *  - navegador: `art/adapters/canvas.ts` (HTMLCanvasElement → textura Phaser);
 *  - Node: `art/adapters/png.ts` (pngjs → arquivos em assets/).
 *
 * Cores são inteiros RGBA de 32 bits sem sinal (0xRRGGBBAA).
 */
export type Color = number;

export const TRANSPARENT: Color = 0;

export interface Raster {
  readonly width: number;
  readonly height: number;
  /** Cor do pixel (0 = transparente fora dos limites). */
  getPixel(x: number, y: number): Color;
  /** Escreve o pixel substituindo o anterior (recortado nos limites). */
  setPixel(x: number, y: number, c: Color): void;
  /** Escreve o pixel com composição alfa ("source-over"). */
  blendPixel(x: number, y: number, c: Color): void;
  /** Preenche um retângulo (composição alfa quando a cor é translúcida). */
  fillRect(x: number, y: number, w: number, h: number, c: Color): void;
}

export function rgba(r: number, g: number, b: number, a = 255): Color {
  return (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
}

/** '#rrggbb' → Color. Alfa opcional 0..255. */
export function hex(h: string, a = 255): Color {
  const s = h.startsWith('#') ? h.slice(1) : h;
  const n = parseInt(s.length === 3 ? s.split('').map((ch) => ch + ch).join('') : s, 16);
  return rgba((n >> 16) & 255, (n >> 8) & 255, n & 255, a);
}

export function red(c: Color) { return (c >>> 24) & 255; }
export function green(c: Color) { return (c >>> 16) & 255; }
export function blue(c: Color) { return (c >>> 8) & 255; }
export function alpha(c: Color) { return c & 255; }

export function withAlpha(c: Color, a: number): Color {
  return ((c & 0xffffff00) | (Math.max(0, Math.min(255, Math.round(a))) & 255)) >>> 0;
}

export function toHex(c: Color): string {
  return '#' + [red(c), green(c), blue(c)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Composição "source-over" de src sobre dst. */
export function over(dst: Color, src: Color): Color {
  const sa = alpha(src);
  if (sa === 255) return src;
  if (sa === 0) return dst;
  const da = alpha(dst);
  if (da === 0) return src;
  const as = sa / 255;
  const ad = (da / 255) * (1 - as);
  const ao = as + ad;
  const mixc = (s: number, d: number) => Math.round((s * as + d * ad) / ao);
  return rgba(mixc(red(src), red(dst)), mixc(green(src), green(dst)), mixc(blue(src), blue(dst)), Math.round(ao * 255));
}

/** Implementação em memória (Uint8ClampedArray RGBA) — base comum de navegador e Node. */
export class MemoryRaster implements Raster {
  readonly data: Uint8ClampedArray;

  constructor(readonly width: number, readonly height: number, data?: Uint8ClampedArray) {
    if (width <= 0 || height <= 0 || !Number.isInteger(width) || !Number.isInteger(height)) {
      throw new Error(`Dimensões de raster inválidas: ${width}x${height}`);
    }
    this.data = data ?? new Uint8ClampedArray(width * height * 4);
    if (this.data.length !== width * height * 4) throw new Error('Buffer de raster com tamanho incorreto');
  }

  inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  getPixel(x: number, y: number): Color {
    x |= 0; y |= 0;
    if (!this.inBounds(x, y)) return TRANSPARENT;
    const i = (y * this.width + x) * 4;
    const d = this.data;
    return rgba(d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]!);
  }

  setPixel(x: number, y: number, c: Color): void {
    x |= 0; y |= 0;
    if (!this.inBounds(x, y)) return;
    const i = (y * this.width + x) * 4;
    const d = this.data;
    d[i] = red(c); d[i + 1] = green(c); d[i + 2] = blue(c); d[i + 3] = alpha(c);
  }

  blendPixel(x: number, y: number, c: Color): void {
    if (alpha(c) === 255) { this.setPixel(x, y, c); return; }
    if (alpha(c) === 0) return;
    this.setPixel(x, y, over(this.getPixel(x, y), c));
  }

  fillRect(x: number, y: number, w: number, h: number, c: Color): void {
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w)), y1 = Math.min(this.height, Math.floor(y + h));
    const opaque = alpha(c) === 255;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      if (opaque) this.setPixel(i, j, c); else this.blendPixel(i, j, c);
    }
  }

  clone(): MemoryRaster {
    return new MemoryRaster(this.width, this.height, new Uint8ClampedArray(this.data));
  }

  /** Conta pixels com alfa > 0 numa região (útil em testes). */
  countOpaque(x = 0, y = 0, w = this.width, h = this.height): number {
    let n = 0;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (alpha(this.getPixel(i, j)) > 0) n++;
    return n;
  }
}

export function createRaster(width: number, height: number): MemoryRaster {
  return new MemoryRaster(width, height);
}
