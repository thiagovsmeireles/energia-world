/**
 * Gera folhas de contato ampliadas (PNG) da arte procedural, para revisão visual.
 * Uso: npx tsx apps/game/scripts/preview-art.ts <pasta-de-saída> [grupo ...]
 * Grupos: char, npcs, tiles, vehicles, objects (padrão: todos).
 */
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_APPEARANCE } from '@energia/game-core';
import { rasterToPng } from '../src/art/adapters/png';
import { generateCharacterFrame } from '../src/art/character/draw';
import { CHAR_DIRS, CHAR_H, CHAR_W, type CharAnim } from '../src/art/character/layout';
import { blit } from '../src/art/paint';
import { createRaster, type Raster } from '../src/art/raster';

export function scaled(src: Raster, scale: number, bg = 0x34483aff): Raster {
  const big = createRaster(src.width * scale, src.height * scale);
  big.fillRect(0, 0, big.width, big.height, bg);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const c = src.getPixel(x, y);
    if ((c & 255) === 0) continue;
    for (let j = 0; j < scale; j++) for (let i = 0; i < scale; i++) big.blendPixel(x * scale + i, y * scale + j, c);
  }
  return big;
}

const out = process.argv[2];
if (!out) throw new Error('Informe a pasta de saída.');
fs.mkdirSync(out, { recursive: true });
const groups = new Set(process.argv.slice(3));
const want = (g: string) => groups.size === 0 || groups.has(g);

if (want('char')) {
  const cols: [CharAnim, number][] = [['idle', 0], ['idle', 2], ['walk', 0], ['walk', 1], ['walk', 2], ['walk', 3], ['walk', 4], ['interact', 2], ['use', 0], ['celebrate', 1], ['alert', 2]];
  const sheet = createRaster(cols.length * CHAR_W, CHAR_DIRS.length * CHAR_H);
  CHAR_DIRS.forEach((d, row) => cols.forEach(([a, i], col) => blit(sheet, generateCharacterFrame(DEFAULT_APPEARANCE, d, a, i), col * CHAR_W, row * CHAR_H)));
  fs.writeFileSync(path.join(out, 'char.png'), rasterToPng(scaled(sheet, 4)));
}

/** Empilha rasters em grade (largura máxima `maxW` em px antes da ampliação). */
function grid(items: Raster[], maxW: number, pad = 6): Raster {
  let x = pad, y = pad, rowH = 0, totalW = 0;
  const placed: { r: Raster; x: number; y: number }[] = [];
  for (const it of items) {
    if (x + it.width + pad > maxW) { x = pad; y += rowH + pad; rowH = 0; }
    placed.push({ r: it, x, y });
    x += it.width + pad; rowH = Math.max(rowH, it.height); totalW = Math.max(totalW, x);
  }
  const sheet = createRaster(Math.max(totalW, 8), y + rowH + pad);
  for (const p of placed) blit(sheet, p.r, p.x, p.y);
  return sheet;
}

async function manifestPreview() {
  const { buildManifest } = await import('../src/art/manifest');
  const all = buildManifest();
  const pick = (groups: string[]) => all.filter((s) => groups.includes(s.group) && !s.frame).map((s) => s.generate());
  const write = (name: string, items: Raster[], scale: number, maxW: number) =>
    fs.writeFileSync(path.join(out!, name), rasterToPng(scaled(grid(items, maxW), scale)));
  if (want('tiles')) write('tiles.png', [all.find((s) => s.group === 'tileset')!.generate()], 3, 260);
  if (want('objects')) write('objects.png', pick(['object', 'obstacle', 'component']), 2, 700);
  if (want('buildings')) write('buildings.png', pick(['building']).slice(0, 8), 1, 1100);
  if (want('vehicles')) write('vehicles.png', pick(['vehicle']), 3, 700);
  if (want('decor')) write('decor.png', pick(['decor', 'item']), 2, 800);
  if (want('npcs')) {
    const sheets = all.filter((s) => s.group === 'npc');
    const row = sheets.map((s) => {
      const sh = s.generate();
      const f = createRaster(CHAR_W * 5, CHAR_H);
      [[0, 0], [4, 0], [4, 1], [4, 2], [0, 3]].forEach(([c, dirRow], i) => blit(f, sh, i * CHAR_W, 0, { sx: c! * CHAR_W, sy: dirRow! * CHAR_H, sw: CHAR_W, sh: CHAR_H }));
      return f;
    });
    write('npcs.png', row, 3, 660);
  }
}
await manifestPreview();
