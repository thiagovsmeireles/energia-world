import { PNG } from 'pngjs';
import { MemoryRaster, type Raster } from '../raster';

/**
 * Adaptador Node (pngjs) da interface Raster. Usado pelo script de exportação
 * (scripts/export-assets.ts) e por testes. NÃO importar no código do navegador.
 */
export function rasterToPng(r: Raster): Buffer {
  const png = new PNG({ width: r.width, height: r.height });
  if (r instanceof MemoryRaster) {
    png.data = Buffer.from(r.data.buffer, r.data.byteOffset, r.data.byteLength);
  } else {
    for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
      const c = r.getPixel(x, y);
      const i = (y * r.width + x) * 4;
      png.data[i] = (c >>> 24) & 255; png.data[i + 1] = (c >>> 16) & 255;
      png.data[i + 2] = (c >>> 8) & 255; png.data[i + 3] = c & 255;
    }
  }
  return PNG.sync.write(png, { colorType: 6 });
}

export function pngToRaster(buf: Buffer): MemoryRaster {
  const png = PNG.sync.read(buf);
  return new MemoryRaster(png.width, png.height, new Uint8ClampedArray(png.data.buffer, png.data.byteOffset, png.data.byteLength).slice());
}
