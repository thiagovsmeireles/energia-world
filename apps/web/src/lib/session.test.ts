import { describe, expect, it } from 'vitest';
import { SESSION_KEY, clearSession, isExpired, loadSession, saveSession, type KeyValueStorage, type StoredSession } from './session';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const session: StoredSession = {
  token: 'jwt.sintetico',
  expiresAt: '2030-01-01T00:00:00.000Z',
  user: { id: 'u1', email: 'instrutor@energia.demo', username: 'instrutor', name: 'Instrutor Demo', nickname: 'instrutor', role: 'INSTRUTOR', teamId: null, active: true },
};

describe('sessão do painel (sessionStorage)', () => {
  it('salva, carrega e limpa', () => {
    const s = memoryStorage();
    saveSession(session, s);
    expect(loadSession(s, Date.parse('2026-11-30T00:00:00Z'))).toEqual(session);
    clearSession(s);
    expect(loadSession(s)).toBeNull();
  });

  it('descarta sessão expirada ou corrompida', () => {
    const s = memoryStorage();
    saveSession(session, s);
    expect(loadSession(s, Date.parse('2031-01-01T00:00:00Z'))).toBeNull();
    expect(s.data.has(SESSION_KEY)).toBe(false);
    s.setItem(SESSION_KEY, '{nao-json');
    expect(loadSession(s)).toBeNull();
    s.setItem(SESSION_KEY, JSON.stringify({ ...session, user: { ...session.user, role: 'HACKER' } }));
    expect(loadSession(s, 0)).toBeNull();
    expect(isExpired('data-invalida')).toBe(true);
  });

  it('funciona sem storage disponível (SSR)', () => {
    expect(loadSession(null)).toBeNull();
    expect(() => saveSession(session, null)).not.toThrow();
  });
});
