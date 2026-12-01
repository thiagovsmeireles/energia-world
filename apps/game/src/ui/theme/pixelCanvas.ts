import type { CharacterAppearance, Direction } from '@energia/shared';
import { generateCharacterFrame } from '../../art/character/draw';
import { crop } from '../../art/paint';
import type { Raster } from '../../art/raster';

/** Desenha um Raster num canvas existente (1 pixel de arte = 1 pixel do canvas; a ampliação é feita em CSS). */
export function paintRaster(canvas: HTMLCanvasElement, r: Raster, dx = 0, dy = 0, clear = true): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (clear) ctx.clearRect(0, 0, canvas.width, canvas.height);
  const img = ctx.createImageData(r.width, r.height);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
    const c = r.getPixel(x, y);
    const i = (y * r.width + x) * 4;
    img.data[i] = (c >>> 24) & 255; img.data[i + 1] = (c >>> 16) & 255; img.data[i + 2] = (c >>> 8) & 255; img.data[i + 3] = c & 255;
  }
  // putImageData ignora composição; usa um canvas temporário para respeitar transparência sobre o fundo
  const tmp = document.createElement('canvas');
  tmp.width = r.width;
  tmp.height = r.height;
  tmp.getContext('2d')?.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, dx, dy);
}

/** Região da cabeça e dos ombros no quadro 32x48 do personagem de frente. */
export const PORTRAIT_CROP = { x: 4, y: 3, w: 24, h: 24 } as const;

/**
 * Retrato pixel gerado a partir da aparência (mesmo gerador de arte do mundo): recorte de cabeça e ombros do
 * quadro "parado, de frente". Devolve um canvas 24x24 — amplie por CSS com `image-rendering: pixelated`.
 */
export function portraitCanvas(appearance: CharacterAppearance, dir: Direction = 'down'): HTMLCanvasElement {
  const frame = generateCharacterFrame(appearance, dir, 'idle', 0);
  const c = PORTRAIT_CROP;
  const canvas = document.createElement('canvas');
  canvas.width = c.w;
  canvas.height = c.h;
  paintRaster(canvas, crop(frame, c.x, c.y, c.w, c.h));
  return canvas;
}
