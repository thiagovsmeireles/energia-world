import { createVerifier } from 'fast-jwt';
import type { Role } from '@energia/shared';
import { cleanId, sanitizeNickname } from './text';

/**
 * Verificação do JWT emitido pela API (HS256, segredo JWT_SECRET compartilhado).
 * Payload esperado: JwtClaims de @energia/contracts ({ sub, role, nick, teamId, iat, exp }).
 */
export const ROLES: readonly Role[] = ['ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR', 'COLABORADOR'];

const MAX_TOKEN_LENGTH = 4096;

export interface VerifiedIdentity {
  userId: string;
  role: Role;
  nickname: string;
  /** '' quando o usuário não pertence a uma equipe. */
  teamId: string;
}

export type AuthFailureReason = 'missing' | 'invalid' | 'expired';

export class AuthError extends Error {
  constructor(public readonly reason: AuthFailureReason) {
    super(reason === 'expired' ? 'Sessão expirada. Faça login novamente.' : 'Sessão inválida. Faça login novamente.');
    this.name = 'AuthError';
  }
}

export type TokenVerifier = (token: unknown) => VerifiedIdentity;

function isRole(v: unknown): v is Role {
  return typeof v === 'string' && (ROLES as readonly string[]).includes(v);
}

export function createTokenVerifier(secret: string): TokenVerifier {
  const verify = createVerifier({ key: secret, algorithms: ['HS256'], requiredClaims: ['sub', 'exp'] });

  return (token: unknown): VerifiedIdentity => {
    if (typeof token !== 'string' || token.length === 0) throw new AuthError('missing');
    if (token.length > MAX_TOKEN_LENGTH) throw new AuthError('invalid');
    let payload: unknown;
    try {
      payload = verify(token);
    } catch (err) {
      const code = (err as { code?: string }).code;
      throw new AuthError(code === 'FAST_JWT_EXPIRED' ? 'expired' : 'invalid');
    }
    if (!payload || typeof payload !== 'object') throw new AuthError('invalid');
    const claims = payload as Record<string, unknown>;
    const userId = cleanId(claims.sub);
    if (!userId || !isRole(claims.role)) throw new AuthError('invalid');
    const teamRaw = claims.teamId;
    let teamId = '';
    if (teamRaw !== null && teamRaw !== undefined) {
      const t = cleanId(teamRaw);
      if (!t) throw new AuthError('invalid');
      teamId = t;
    }
    return { userId, role: claims.role, nickname: sanitizeNickname(claims.nick), teamId };
  };
}
