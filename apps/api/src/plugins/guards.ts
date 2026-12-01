import { createHash, timingSafeEqual } from 'node:crypto';
import { INTERNAL_KEY_HEADER, type JwtClaims } from '@energia/contracts';
import { ROLE_PERMISSIONS, type Permission } from '@energia/shared';
import type { FastifyInstance, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { hasPermission, type AppContext, type AuthContext } from '../context';
import { forbidden, unauthorized } from '../lib/errors';
import { isUuid } from '../lib/validation';
import { findUserById, isUsable, toUserPublic } from '../repos/users';

declare module 'fastify' {
  interface FastifyRequest {
    /** Preenchido pelo guard de autenticação (null em rotas públicas). */
    auth: AuthContext;
  }
}

const sha = (s: string) => createHash('sha256').update(s).digest();

/** Comparação em tempo constante (hash SHA-256 iguala o tamanho dos buffers). */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha(a), sha(b));
}

export interface Guards {
  /** Exige Bearer JWT válido e conta utilizável; carrega papel/permissões atuais do banco. */
  authenticate: preHandlerAsyncHookHandler;
  /** Autenticação + ao menos UMA das permissões indicadas. */
  require: (...perms: Permission[]) => preHandlerAsyncHookHandler[];
  /** Exige o header x-internal-key (rotas /api/internal/*). */
  internal: preHandlerAsyncHookHandler;
}

export function createGuards(app: FastifyInstance, ctx: AppContext): Guards {
  const authenticate: preHandlerAsyncHookHandler = async (req: FastifyRequest) => {
    const m = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '');
    if (!m) throw unauthorized();
    let claims: JwtClaims;
    try {
      claims = app.jwt.verify<JwtClaims>(m[1]!);
    } catch {
      throw unauthorized();
    }
    if (!isUuid(claims.sub)) throw unauthorized();
    const user = await findUserById(ctx.db, claims.sub);
    if (!user || !isUsable(user)) throw unauthorized();
    // Tokens emitidos antes de troca de senha/anonimização deixam de valer.
    if (user.tokens_valid_after && typeof claims.iat === 'number' && claims.iat * 1000 <= user.tokens_valid_after.getTime()) {
      throw unauthorized();
    }
    // O papel vem SEMPRE do banco, nunca do token.
    req.auth = { user: toUserPublic(user), permissions: ROLE_PERMISSIONS[user.role] };
  };

  const internal: preHandlerAsyncHookHandler = async (req: FastifyRequest) => {
    const given = req.headers[INTERNAL_KEY_HEADER];
    if (typeof given !== 'string' || !safeEqual(given, ctx.config.internalApiKey)) throw unauthorized('Chave interna inválida.');
  };

  return {
    authenticate,
    internal,
    require: (...perms) => [
      authenticate,
      async (req: FastifyRequest) => {
        if (!perms.some((p) => hasPermission(req.auth, p))) throw forbidden();
      },
    ],
  };
}
