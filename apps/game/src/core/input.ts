import type { Direction } from '@energia/shared';

/** Mapeamento puro entrada → velocidade (testável sem Phaser). */

export interface DirKeys { up: boolean; down: boolean; left: boolean; right: boolean }

export interface MoveResult {
  vx: number;
  vy: number;
  dir: Direction;
  moving: boolean;
}

export const WALK_SPEED = 112; // px/s (o servidor aceita até LIMITS.maxSpeedPxPerSec)
export const RUN_SPEED = 168;

/**
 * Converte teclas em velocidade. Setas opostas se anulam. Na diagonal a velocidade é normalizada
 * (a mesma que andar reto) e a direção de "olhar" mantém a anterior quando ainda é válida, senão
 * prefere o eixo horizontal (sprites laterais lêem melhor em movimento diagonal).
 */
export function resolveMovement(keys: DirKeys, speed: number, prevDir: Direction = 'down'): MoveResult {
  const ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const ay = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (ax === 0 && ay === 0) return { vx: 0, vy: 0, dir: prevDir, moving: false };
  const norm = ax !== 0 && ay !== 0 ? Math.SQRT1_2 : 1;
  const horiz: Direction | null = ax > 0 ? 'right' : ax < 0 ? 'left' : null;
  const vert: Direction | null = ay > 0 ? 'down' : ay < 0 ? 'up' : null;
  let dir: Direction;
  if (horiz && vert) dir = prevDir === horiz || prevDir === vert ? prevDir : horiz;
  else dir = (horiz ?? vert)!;
  return { vx: ax * speed * norm, vy: ay * speed * norm, dir, moving: true };
}

export function directionVector(dir: Direction): { x: number; y: number } {
  switch (dir) {
    case 'up': return { x: 0, y: -1 };
    case 'down': return { x: 0, y: 1 };
    case 'left': return { x: -1, y: 0 };
    case 'right': return { x: 1, y: 0 };
  }
}

export function oppositeDirection(dir: Direction): Direction {
  return dir === 'up' ? 'down' : dir === 'down' ? 'up' : dir === 'left' ? 'right' : 'left';
}

/** Direção cardinal dominante de um vetor (para virar o personagem de frente a um alvo). */
export function directionToward(dx: number, dy: number, fallback: Direction = 'down'): Direction {
  if (dx === 0 && dy === 0) return fallback;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
