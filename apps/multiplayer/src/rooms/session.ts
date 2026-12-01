import type { Client } from 'colyseus';
import type { Role } from '@energia/shared';
import type { PlayerState } from '../schema/state';
import type { VerifiedIdentity } from '../services/auth';
import type { Point } from '../services/collision';
import type { MovementBudget } from '../services/movement';
import type { SessionGates } from '../services/rateGate';

/** Dados de autenticação resolvidos no matchmaking (static onAuth) e guardados em client.auth. */
export interface AuthData {
  userId: string;
  role: Role;
  nickname: string;
  teamId: string;
  /** userIds bloqueados por este usuário (da API; vazio se a API estava fora do ar). */
  blocked: string[];
  /** false quando a API de moderação estava indisponível no login (vale só a moderação local). */
  moderationKnown: boolean;
}

/** Estado de servidor de uma sessão (NÃO sincronizado com os clientes). */
export interface Session {
  identity: VerifiedIdentity;
  player: PlayerState;
  blocked: Set<string>;
  /** Última posição aceita (pés do personagem). */
  lastValid: Point;
  lastSeq: number;
  budget: MovementBudget;
  gates: SessionGates;
  /** true após o cliente pedir MSG.presence: passa a receber atualizações. */
  presenceSubscribed: boolean;
  /** messageIds já denunciados por esta sessão. */
  reported: Set<string>;
  lastCoopAt: number;
  emoteTimer: ReturnType<typeof setTimeout> | null;
  removed: boolean;
}

export type PlayerClient = Client<Session, AuthData>;

export const MAX_BLOCKED = 500;
