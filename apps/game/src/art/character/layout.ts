import type { Direction } from '@energia/shared';

/**
 * Layout das spritesheets de personagem (jogador, NPCs e camadas).
 * Linhas = direções; colunas = quadros de todas as animações em sequência.
 * Quem substituir camadas em assets/characters/layers deve seguir este layout.
 */
export const CHAR_W = 32;
export const CHAR_H = 48;
/** Linha de base dos pés dentro do quadro (centro da sombra). */
export const CHAR_FEET_Y = 45;
export const CHAR_DIRS: readonly Direction[] = ['down', 'left', 'right', 'up'];

export type CharAnim = 'idle' | 'walk' | 'interact' | 'use' | 'celebrate' | 'alert';

export interface CharAnimDef {
  start: number;
  count: number;
  frameRate: number;
  /** -1 = repete indefinidamente; 0 = toca uma vez */
  repeat: number;
}

export const CHAR_ANIMS: Record<CharAnim, CharAnimDef> = {
  idle: { start: 0, count: 4, frameRate: 3, repeat: -1 },
  walk: { start: 4, count: 6, frameRate: 11, repeat: -1 },
  interact: { start: 10, count: 3, frameRate: 8, repeat: 0 },
  use: { start: 13, count: 4, frameRate: 6, repeat: -1 },
  celebrate: { start: 17, count: 4, frameRate: 8, repeat: 1 },
  alert: { start: 21, count: 4, frameRate: 6, repeat: 0 },
};

export const CHAR_ANIM_NAMES = Object.keys(CHAR_ANIMS) as CharAnim[];
export const CHAR_COLS = Object.values(CHAR_ANIMS).reduce((n, a) => Math.max(n, a.start + a.count), 0);
export const CHAR_ROWS = CHAR_DIRS.length;
export const CHAR_SHEET_W = CHAR_COLS * CHAR_W;
export const CHAR_SHEET_H = CHAR_ROWS * CHAR_H;

/** Índice do quadro na spritesheet. */
export function charFrame(dir: Direction, anim: CharAnim, i: number): number {
  const row = CHAR_DIRS.indexOf(dir);
  const def = CHAR_ANIMS[anim];
  return row * CHAR_COLS + def.start + (((i % def.count) + def.count) % def.count);
}

/** Origem (px) de um quadro. */
export function charFrameOrigin(dir: Direction, anim: CharAnim, i: number): { x: number; y: number } {
  const f = charFrame(dir, anim, i);
  return { x: (f % CHAR_COLS) * CHAR_W, y: Math.floor(f / CHAR_COLS) * CHAR_H };
}

/** Chave de animação do Phaser para uma textura de personagem. */
export function charAnimKey(textureKey: string, anim: CharAnim, dir: Direction): string {
  return `${textureKey}:${anim}:${dir}`;
}
