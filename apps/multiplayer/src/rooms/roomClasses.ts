import { ServerError, type AuthContext } from 'colyseus';
import { LIMITS, STAFF_ROLES, type RegionId } from '@energia/shared';
import type { ServerContext } from '../context';
import { AuthError } from '../services/auth';
import { isRegionId } from '../services/collision';
import { moderateLabel } from '../services/text';
import { ERR, authenticate } from './authenticate';
import { WorldRoom } from './WorldRoom';

export const TRAINING_TITLE_MAX = 40;
export const DEFAULT_TRAINING_TITLE = 'Sala de treinamento';

function optionsOf(options: unknown): { region?: unknown; title?: unknown; token?: unknown } {
  return options && typeof options === 'object' ? (options as Record<string, unknown>) : {};
}

/**
 * Fábrica da sala pública de região (ROOMS.region), uma por região via filterBy(['region']).
 * O contexto é injetado por fechamento: nunca vem das opções do cliente.
 */
export function createRegionRoom(ctx: ServerContext) {
  return class RegionRoom extends WorldRoom {
    protected readonly ctx = ctx;

    /** Roda no matchmaking, antes de criar a sala ou reservar vaga. */
    static async onAuth(_token: string, options: unknown, _context: AuthContext): Promise<unknown> {
      return authenticate(ctx, options);
    }

    onCreate(options: unknown): void {
      const region = optionsOf(options).region;
      if (!isRegionId(region)) throw new ServerError(ERR.badRequest, 'Região inválida.');
      this.initWorld({ kind: 'regiao', region, title: '', ownerUserId: '', maxClients: LIMITS.roomMaxClients });
    }
  };
}

/**
 * Fábrica da sala privada de treinamento (ROOMS.training): só perfis de staff criam;
 * qualquer jogador autenticado entra pelo código (joinById).
 */
export function createTrainingRoom(ctx: ServerContext) {
  return class TrainingRoom extends WorldRoom {
    protected readonly ctx = ctx;
    private ownerUserId = '';

    static async onAuth(_token: string, options: unknown, _context: AuthContext): Promise<unknown> {
      return authenticate(ctx, options);
    }

    async onCreate(options: unknown): Promise<void> {
      const o = optionsOf(options);
      let identity;
      try {
        identity = ctx.verify(o.token);
      } catch (err) {
        throw new ServerError(ERR.unauthorized, err instanceof AuthError ? err.message : 'Sessão inválida.');
      }
      if (!STAFF_ROLES.includes(identity.role)) {
        throw new ServerError(ERR.forbidden, 'Somente instrutores e gestores podem criar salas de treinamento.');
      }
      const region: RegionId = isRegionId(o.region) ? o.region : 'vila';
      if (!ctx.training.tryAcquire(identity.userId)) {
        throw new ServerError(ERR.limit, 'Limite de salas de treinamento abertas atingido.');
      }
      this.ownerUserId = identity.userId;
      const title = moderateLabel(o.title, TRAINING_TITLE_MAX) ?? DEFAULT_TRAINING_TITLE;
      this.initWorld({ kind: 'treinamento', region, title, ownerUserId: identity.userId, maxClients: LIMITS.privateRoomMaxClients });
      await this.setPrivate(true);
      await this.setMetadata({ title });
    }

    onDispose(): void {
      if (this.ownerUserId) ctx.training.release(this.ownerUserId);
      super.onDispose();
    }
  };
}
