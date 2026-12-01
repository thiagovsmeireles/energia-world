import { outlineSilhouette, rect } from './paint';
import { BRAND_COLORS, INK } from './palette';
import { createRaster, hex, rgba, type MemoryRaster } from './raster';

/** Efeitos e marcadores de interface do mundo (brilho de lâmpada, chuva, marcador de missão…). */

/** Brilho radial branco-quente (usado aditivamente sobre a iluminação). */
export function generateGlow(size = 96): MemoryRaster {
  const r = createRaster(size, size);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - c, y - c) / c;
    if (d >= 1) continue;
    const a = Math.pow(1 - d, 2.2);
    r.setPixel(x, y, rgba(255, 226, 150, Math.round(a * 255)));
  }
  return r;
}

export function generateRainDrop(): MemoryRaster {
  const r = createRaster(3, 14);
  for (let y = 0; y < 14; y++) r.setPixel(1, y, rgba(190, 215, 235, Math.round(40 + (y / 13) * 190)));
  r.setPixel(0, 12, rgba(190, 215, 235, 70));
  return r;
}

export function generateSplash(): MemoryRaster {
  const r = createRaster(9, 5);
  const c = rgba(200, 225, 240, 150);
  for (const [x, y] of [[1, 2], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 2], [3, 1], [5, 1]] as const) r.setPixel(x, y, c);
  return r;
}

/** Marcador "!" de missão disponível (amarelo energia com contorno). */
export function generateQuestMarker(): MemoryRaster {
  const r = createRaster(14, 18);
  rect(r, 4, 1, 6, 11, BRAND_COLORS.yellow);
  rect(r, 5, 0, 4, 1, BRAND_COLORS.yellow);
  rect(r, 5, 12, 4, 1, BRAND_COLORS.yellow);
  rect(r, 4, 1, 2, 10, hex('#ffe27a'));
  rect(r, 9, 2, 1, 9, BRAND_COLORS.yellowDark);
  rect(r, 5, 14, 4, 3, BRAND_COLORS.yellow);
  rect(r, 5, 14, 2, 3, hex('#ffe27a'));
  rect(r, 7, 16, 2, 1, BRAND_COLORS.yellowDark);
  outlineSilhouette(r, INK);
  return r;
}

/** Vinheta suave (cantos escurecidos) para dar atmosfera; escalada para cobrir a tela. */
export function generateVignette(size = 128): MemoryRaster {
  const r = createRaster(size, size);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - c, y - c) / (c * 1.32);
    const a = Math.max(0, Math.min(1, (d - 0.62) / 0.5));
    r.setPixel(x, y, rgba(6, 12, 20, Math.round(a * a * 150)));
  }
  return r;
}
