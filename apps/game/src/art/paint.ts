import { alpha, createRaster, MemoryRaster, type Color, type Raster } from './raster';
import { bayer } from './noise';

/**
 * Primitivas de desenho sobre a interface `Raster`. Todas recortam nos limites e
 * compõem com alfa. Nenhuma depende de navegador ou de Node.
 */

export function px(r: Raster, x: number, y: number, c: Color) {
  r.blendPixel(Math.floor(x), Math.floor(y), c);
}

export function rect(r: Raster, x: number, y: number, w: number, h: number, c: Color) {
  if (w <= 0 || h <= 0) return;
  r.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h), c);
}

export function hline(r: Raster, x0: number, x1: number, y: number, c: Color) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1);
  rect(r, a, y, b - a + 1, 1, c);
}

export function vline(r: Raster, x: number, y0: number, y1: number, c: Color) {
  const a = Math.min(y0, y1), b = Math.max(y0, y1);
  rect(r, x, a, 1, b - a + 1, c);
}

/** Linha de Bresenham. */
export function line(r: Raster, x0: number, y0: number, x1: number, y1: number, c: Color) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    r.blendPixel(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export function rectOutline(r: Raster, x: number, y: number, w: number, h: number, c: Color) {
  hline(r, x, x + w - 1, y, c);
  hline(r, x, x + w - 1, y + h - 1, c);
  vline(r, x, y + 1, y + h - 2, c);
  vline(r, x + w - 1, y + 1, y + h - 2, c);
}

/** Elipse preenchida centrada em (cx, cy) com raios rx, ry (pixel-perfect). */
export function disc(r: Raster, cx: number, cy: number, rx: number, ry: number, c: Color) {
  if (rx <= 0 || ry <= 0) return;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
    if (x1 > x0) rect(r, x0, y, x1 - x0, 1, c);
  }
}

/** Contorno de elipse (1 px). */
export function ring(r: Raster, cx: number, cy: number, rx: number, ry: number, c: Color) {
  const tmp = createRaster(r.width, r.height);
  disc(tmp, cx, cy, rx, ry, 0xffffffff);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
    if (alpha(tmp.getPixel(x, y)) === 0) continue;
    if (!alpha(tmp.getPixel(x - 1, y)) || !alpha(tmp.getPixel(x + 1, y)) || !alpha(tmp.getPixel(x, y - 1)) || !alpha(tmp.getPixel(x, y + 1))) {
      r.blendPixel(x, y, c);
    }
  }
}

/** Polígono preenchido (scanline, regra par-ímpar). */
export function polygon(r: Raster, pts: [number, number][], c: Color) {
  if (pts.length < 3) return;
  const ys = pts.map((p) => p[1]);
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) {
    const sy = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!; const [bx, by] = pts[(i + 1) % pts.length]!;
      if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.round(xs[k]!), xb = Math.round(xs[k + 1]!);
      if (xb > xa) rect(r, xa, y, xb - xa, 1, c);
    }
  }
}

/** Pontilhado ordenado: aplica `c` onde bayer < density (0..1). */
export function dither(r: Raster, x: number, y: number, w: number, h: number, c: Color, density: number) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (bayer(i, j) < density) r.blendPixel(i, j, c);
}

/** Gradiente vertical em faixas com pontilhado nas transições. */
export function gradientV(r: Raster, x: number, y: number, w: number, h: number, colors: Color[]) {
  const n = colors.length;
  if (n === 0 || h <= 0) return;
  for (let j = 0; j < h; j++) {
    const t = (j / Math.max(1, h - 1)) * (n - 1);
    const i0 = Math.floor(t), f = t - i0;
    for (let i = 0; i < w; i++) {
      const c = f > bayer(x + i, y + j) && i0 + 1 < n ? colors[i0 + 1]! : colors[i0]!;
      r.blendPixel(x + i, y + j, c);
    }
  }
}

/** Sombra projetada elíptica em dois níveis (núcleo mais escuro). */
export function shadowEllipse(r: Raster, cx: number, cy: number, rx: number, ry: number, c: Color) {
  disc(r, cx, cy, rx, ry, c);
  disc(r, cx, cy, Math.max(1, rx - 2), Math.max(1, ry - 1), c);
}

export interface BlitOptions {
  flipX?: boolean;
  sx?: number; sy?: number; sw?: number; sh?: number;
  /** Troca exata de cores RGB (chave = cor >>> 8). */
  recolor?: Map<number, Color>;
  /** Multiplica o alfa (0..1). */
  opacity?: number;
}

/** Copia `src` sobre `dst` em (dx, dy) com composição alfa. */
export function blit(dst: Raster, src: Raster, dx: number, dy: number, o: BlitOptions = {}) {
  const sx = o.sx ?? 0, sy = o.sy ?? 0;
  const sw = o.sw ?? src.width - sx, sh = o.sh ?? src.height - sy;
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const srcX = o.flipX ? sx + sw - 1 - i : sx + i;
    let c = src.getPixel(srcX, sy + j);
    const a = alpha(c);
    if (a === 0) continue;
    if (o.recolor) {
      const m = o.recolor.get(c >>> 8);
      if (m !== undefined) c = ((m & 0xffffff00) | a) >>> 0;
    }
    if (o.opacity !== undefined && o.opacity < 1) c = ((c & 0xffffff00) | Math.round(a * o.opacity)) >>> 0;
    dst.blendPixel(dx + i, dy + j, c);
  }
}

/** Troca exata de cores in-place. */
export function recolor(r: Raster, map: Map<number, Color>) {
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
    const c = r.getPixel(x, y);
    const a = alpha(c);
    if (a === 0) continue;
    const m = map.get(c >>> 8);
    if (m !== undefined) r.setPixel(x, y, ((m & 0xffffff00) | a) >>> 0);
  }
}

/**
 * Contorno externo da silhueta: pixels transparentes vizinhos (4-conectados) de
 * pixels opacos recebem `c`. Restrito a uma região opcional (útil para quadros).
 */
export function outlineSilhouette(r: Raster, c: Color, region?: { x: number; y: number; w: number; h: number }, threshold = 128) {
  const x0 = region?.x ?? 0, y0 = region?.y ?? 0;
  const w = region?.w ?? r.width, h = region?.h ?? r.height;
  const solid = (x: number, y: number) =>
    x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && alpha(r.getPixel(x, y)) >= threshold;
  const marks: [number, number][] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (alpha(r.getPixel(x, y)) > 0) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) marks.push([x, y]);
  }
  for (const [x, y] of marks) r.setPixel(x, y, c);
}

/** Cópia espelhada horizontalmente. */
export function mirrorX(src: Raster): MemoryRaster {
  const out = createRaster(src.width, src.height);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) out.setPixel(src.width - 1 - x, y, src.getPixel(x, y));
  return out;
}

/** Cópia de uma sub-região. */
export function crop(src: Raster, x: number, y: number, w: number, h: number): MemoryRaster {
  const out = createRaster(w, h);
  blit(out, src, 0, 0, { sx: x, sy: y, sw: w, sh: h });
  return out;
}

/** Aplica uma função a cada pixel opaco (mapeamento de cor). */
export function mapPixels(r: Raster, fn: (c: Color, x: number, y: number) => Color) {
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
    const c = r.getPixel(x, y);
    if (alpha(c) === 0) continue;
    r.setPixel(x, y, fn(c, x, y));
  }
}
