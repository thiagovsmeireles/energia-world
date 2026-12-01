import Phaser from 'phaser';
import { ASSET_BASE, ASSET_FILES } from 'virtual:energia-assets';
import type { CharacterAppearance, Direction } from '@energia/shared';
import { generateCharacterSheet } from './character/draw';
import { CHAR_ANIMS, CHAR_ANIM_NAMES, CHAR_COLS, CHAR_DIRS, CHAR_H, CHAR_ROWS, CHAR_W, charAnimKey, charFrame, type CharAnim } from './character/layout';
import { buildFontAtlas } from './font';
import { buildManifest, type TextureSpec } from './manifest';
import { MemoryRaster, type Raster } from './raster';

/** Adaptador Phaser da interface Raster + carga de substituições (PNG em assets/**). */

export const FONT_KEY = 'energia_font';
const assetSet = new Set<string>(ASSET_FILES);

export function hasAsset(file: string): boolean {
  return assetSet.has(file);
}

export function assetUrl(file: string): string {
  return ASSET_BASE + file;
}

export function rasterToCanvas(r: Raster): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = r.width;
  canvas.height = r.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível para gerar texturas.');
  if (r instanceof MemoryRaster) {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.width, r.height), 0, 0);
  } else {
    const img = ctx.createImageData(r.width, r.height);
    for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
      const c = r.getPixel(x, y);
      const i = (y * r.width + x) * 4;
      img.data[i] = (c >>> 24) & 255; img.data[i + 1] = (c >>> 16) & 255; img.data[i + 2] = (c >>> 8) & 255; img.data[i + 3] = c & 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

/** Registra um raster como textura do Phaser (com quadros numéricos quando for spritesheet). */
export function addRasterTexture(scene: Phaser.Scene, key: string, r: Raster, frame?: { w: number; h: number }): Phaser.Textures.Texture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, rasterToCanvas(r));
  if (!tex) throw new Error(`Falha ao criar a textura "${key}".`);
  if (frame) {
    const cols = Math.floor(r.width / frame.w), rows = Math.floor(r.height / frame.h);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) tex.add(row * cols + col, 0, col * frame.w, row * frame.h, frame.w, frame.h);
  }
  return tex;
}

/** Enfileira no loader os PNGs de assets/** que substituem texturas do manifesto. */
export function queueOverrides(scene: Phaser.Scene): string[] {
  const overridden: string[] = [];
  for (const s of buildManifest()) {
    if (!hasAsset(s.file)) continue;
    if (s.frame) scene.load.spritesheet(s.key, assetUrl(s.file), { frameWidth: s.frame.w, frameHeight: s.frame.h });
    else scene.load.image(s.key, assetUrl(s.file));
    overridden.push(s.key);
  }
  return overridden;
}

export function registerSpec(scene: Phaser.Scene, s: TextureSpec): void {
  if (scene.textures.exists(s.key)) return; // já carregada de assets/ (substituição)
  addRasterTexture(scene, s.key, s.generate(), s.frame);
}

/** Textura de personagem para uma aparência (cache por chave). */
export function registerCharacter(scene: Phaser.Scene, key: string, appearance: CharacterAppearance): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  addRasterTexture(scene, key, generateCharacterSheet(appearance), { w: CHAR_W, h: CHAR_H });
  ensureCharacterAnims(scene, key);
}

export function ensureCharacterAnims(scene: Phaser.Scene, key: string): void {
  const cols = Math.max(1, Math.floor(scene.textures.get(key).getSourceImage().width / CHAR_W));
  const rows = Math.max(1, Math.floor(scene.textures.get(key).getSourceImage().height / CHAR_H));
  if (cols < CHAR_COLS || rows < CHAR_ROWS) return; // arte substituída com layout inválido
  for (const dir of CHAR_DIRS as readonly Direction[]) {
    for (const anim of CHAR_ANIM_NAMES) {
      const id = charAnimKey(key, anim, dir);
      if (scene.anims.exists(id)) continue;
      const def = CHAR_ANIMS[anim];
      scene.anims.create({
        key: id,
        frames: Array.from({ length: def.count }, (_, i) => ({ key, frame: charFrame(dir, anim, i) })),
        frameRate: def.frameRate,
        repeat: def.repeat,
      });
    }
  }
}

export function playCharAnim(sprite: Phaser.GameObjects.Sprite, key: string, anim: CharAnim, dir: Direction, ignoreIfPlaying = true): void {
  sprite.anims.play(charAnimKey(key, anim, dir), ignoreIfPlaying);
}

/** Fonte bitmap pixel original (atlas gerado) para textos no mundo. */
export function registerFont(scene: Phaser.Scene): void {
  if (scene.cache.bitmapFont.exists(FONT_KEY)) return;
  const atlas = buildFontAtlas();
  const texKey = `${FONT_KEY}_tex`;
  addRasterTexture(scene, texKey, atlas.raster);
  const W = atlas.raster.width, H = atlas.raster.height;
  const chars: Record<number, object> = {};
  for (const c of atlas.chars) {
    const glyph = {
      x: c.x, y: c.y, width: c.width, height: c.height, centerX: Math.floor(c.width / 2), centerY: Math.floor(c.height / 2),
      xOffset: 0, yOffset: 0, xAdvance: c.width + 1, data: {}, kerning: {},
      u0: c.x / W, v0: c.y / H, u1: (c.x + c.width) / W, v1: (c.y + c.height) / H,
    };
    chars[c.ch.codePointAt(0)!] = glyph;
    const lower = c.ch.toLowerCase();
    if (lower !== c.ch && lower.length === c.ch.length) chars[lower.codePointAt(0)!] = glyph; // minúsculas usam as mesmas formas
  }
  scene.cache.bitmapFont.add(FONT_KEY, { data: { font: FONT_KEY, size: atlas.lineHeight - 1, lineHeight: atlas.lineHeight, retroFont: false, chars }, texture: texKey, frame: null });
}

