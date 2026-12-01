import type { Direction } from '@energia/shared';
import { TILE_SIZE, type MapObject } from '@energia/game-core';
import { directionVector } from './input';
import type { InteractionKind } from './events';

/** Resolução pura do alvo de interação (tecla E): NPC, objeto, estrutura, veículo ou porta de prédio. */

export interface Rect { x: number; y: number; w: number; h: number }

export interface Candidate {
  kind: InteractionKind;
  id: string;
  label: string;
  verb: string;
  /** ponto de referência (pés do NPC / centro do objeto) */
  x: number;
  y: number;
  /** quando houver, a distância é medida até a borda do retângulo */
  rect?: Rect;
  /** raio máximo de alcance (px) */
  radius: number;
  /** menor = preferido em empates próximos */
  priority?: number;
}

/** Porta de qualquer edifício, incluindo residências sem uma ação funcional própria no mapa. */
export function buildingDoorCandidate(building: MapObject): Candidate {
  const props = Object.fromEntries(building.properties.map((p) => [p.name, p.value]));
  const doorTile = Number(props.doorX ?? Math.floor((building.x + building.width / 2) / TILE_SIZE));
  const x = doorTile * TILE_SIZE + TILE_SIZE / 2;
  const y = building.y + building.height;
  return {
    kind: 'building',
    id: building.name,
    label: String(props.label ?? building.name),
    verb: 'Entrar em',
    x,
    y,
    rect: { x: x - 22, y: y - 2, w: 44, h: 8 },
    radius: 48,
    priority: 4,
  };
}

export function distanceTo(px: number, py: number, c: Candidate): number {
  if (!c.rect) return Math.hypot(c.x - px, c.y - py);
  const dx = Math.max(c.rect.x - px, 0, px - (c.rect.x + c.rect.w));
  const dy = Math.max(c.rect.y - py, 0, py - (c.rect.y + c.rect.h));
  return Math.hypot(dx, dy);
}

/**
 * Escolhe o candidato ao alcance mais adequado: o mais próximo, com leve preferência ao que está
 * na direção em que o jogador olha. Retorna null se nenhum estiver ao alcance.
 */
export function resolveTarget(player: { x: number; y: number; dir: Direction }, candidates: readonly Candidate[]): Candidate | null {
  const f = directionVector(player.dir);
  let best: Candidate | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const d = distanceTo(player.x, player.y, c);
    if (d > c.radius) continue;
    const cx = c.rect ? c.rect.x + c.rect.w / 2 : c.x;
    const cy = c.rect ? c.rect.y + c.rect.h / 2 : c.y;
    const len = Math.hypot(cx - player.x, cy - player.y) || 1;
    const facing = ((cx - player.x) / len) * f.x + ((cy - player.y) / len) * f.y;
    const score = d - (facing > 0.35 ? 10 : 0) + (c.priority ?? 0);
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}

export function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}
