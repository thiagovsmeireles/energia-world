import { DEFAULT_APPEARANCE, sanitizeAppearance } from '@energia/game-core';
import type { CharacterAppearance, RegionId } from '@energia/shared';

/**
 * Estado de sessão do cliente que sobrevive à reinicialização da cena (troca de região).
 * Não contém progresso/XP: isso pertence ao servidor.
 */
export interface WorldSession {
  appearance: CharacterAppearance;
  nickname: string;
  region: RegionId;
  spawn: string;
  /** hora do dia (0..1) em que o relógio do mundo está */
  time: number;
  /** quando não-nulo, o relógio fica parado (capturas de tela) */
  timeFrozen: boolean;
  rainOverride: boolean | null;
  /** exibe falas dos NPCs em balões (interface padrão da etapa 1; a etapa 2 desliga) */
  autoDialogue: boolean;
}

export const session: WorldSession = {
  appearance: sanitizeAppearance(DEFAULT_APPEARANCE),
  nickname: 'Eletricista',
  region: 'vila',
  spawn: 'default',
  time: 0.3,
  timeFrozen: false,
  rainOverride: null,
  autoDialogue: true,
};
