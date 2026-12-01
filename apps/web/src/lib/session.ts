import type { Role, UserPublic } from '@energia/shared';

/**
 * Sessão do painel: token JWT guardado em sessionStorage (encerra ao fechar a aba).
 * Minimização (LGPD): somente token, expiração e dados públicos do usuário — nunca a senha.
 */
export interface StoredSession {
  token: string;
  expiresAt: string;
  user: UserPublic;
}

export const SESSION_KEY = 'ew.admin.session';

/** Subconjunto de Storage usado (facilita testes). */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const ROLES: readonly Role[] = ['ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR', 'COLABORADOR'];

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function isExpired(expiresAt: string, now: number = Date.now()): boolean {
  const t = Date.parse(expiresAt);
  return Number.isNaN(t) || t <= now;
}

function isUserPublic(v: unknown): v is UserPublic {
  if (!v || typeof v !== 'object') return false;
  const u = v as Record<string, unknown>;
  return (
    typeof u.id === 'string' &&
    typeof u.email === 'string' &&
    typeof u.name === 'string' &&
    typeof u.nickname === 'string' &&
    typeof u.role === 'string' &&
    (ROLES as readonly string[]).includes(u.role) &&
    (u.teamId === null || typeof u.teamId === 'string') &&
    typeof u.active === 'boolean'
  );
}

/** Lê e valida a sessão; descarta sessões corrompidas ou expiradas. */
export function loadSession(storage: KeyValueStorage | null = browserStorage(), now: number = Date.now()): StoredSession | null {
  if (!storage) return null;
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('formato');
    const s = parsed as Record<string, unknown>;
    if (typeof s.token !== 'string' || !s.token || typeof s.expiresAt !== 'string' || !isUserPublic(s.user)) throw new Error('formato');
    if (isExpired(s.expiresAt, now)) {
      storage.removeItem(SESSION_KEY);
      return null;
    }
    return { token: s.token, expiresAt: s.expiresAt, user: s.user };
  } catch {
    storage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session: StoredSession, storage: KeyValueStorage | null = browserStorage()): void {
  storage?.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(storage: KeyValueStorage | null = browserStorage()): void {
  storage?.removeItem(SESSION_KEY);
}
