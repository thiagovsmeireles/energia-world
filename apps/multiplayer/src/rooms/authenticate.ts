import { ServerError } from 'colyseus';
import type { ServerContext } from '../context';
import { AuthError } from '../services/auth';
import type { AuthData } from './session';

/** Códigos de erro de aplicação devolvidos ao cliente no matchmaking (>= 4000). */
export const ERR = {
  badRequest: 4400,
  unauthorized: 4401,
  forbidden: 4403,
  limit: 4429,
} as const;

/**
 * Autenticação do matchmaking (static onAuth das salas): roda ANTES de criar a sala ou reservar vaga,
 * então tokens inválidos nem chegam a ocupar lugar.
 *
 * 1. Verifica o JWT (HS256, JWT_SECRET) — ausente/inválido/expirado é rejeitado.
 * 2. Consulta a moderação na API (conta ativa, silenciamento, bloqueios).
 *    - usuário inexistente (404) ou inativo → rejeitado;
 *    - API indisponível → FALLBACK: o jogador entra, vale apenas a moderação local e um aviso é registrado.
 */
export async function authenticate(ctx: ServerContext, options: unknown): Promise<AuthData> {
  const token = options && typeof options === 'object' ? (options as { token?: unknown }).token : undefined;
  let identity;
  try {
    identity = ctx.verify(token);
  } catch (err) {
    if (err instanceof AuthError) throw new ServerError(ERR.unauthorized, err.message);
    throw new ServerError(ERR.unauthorized, 'Sessão inválida. Faça login novamente.');
  }

  const { status, outcome } = await ctx.moderation.check(identity.userId);
  if (outcome === 'not_found') throw new ServerError(ERR.forbidden, 'Conta não encontrada.');
  if (status && !status.active) throw new ServerError(ERR.forbidden, 'Conta inativa. Procure o administrador.');
  if (outcome === 'unavailable') {
    ctx.logger.warn('Entrada permitida sem consulta de moderação (API indisponível); vale apenas a moderação local.');
  }

  return {
    userId: identity.userId,
    role: identity.role,
    nickname: identity.nickname,
    teamId: identity.teamId,
    blocked: status?.blocked ?? [],
    moderationKnown: outcome === 'ok',
  };
}
