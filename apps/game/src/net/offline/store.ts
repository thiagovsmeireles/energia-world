import type { CharacterAppearance, PlayerProgress, SectorId, Track } from '@energia/shared';
import type { Mission, MissionRun } from '@energia/missions';

/**
 * Persistência do MODO DEMONSTRAÇÃO (build estático para GitHub Pages).
 * Tudo fica apenas no localStorage deste navegador: não há servidor, não há validade
 * de avaliação/certificação e nada é enviado a terceiros (LGPD: dados ficam no dispositivo).
 * Senhas nunca são guardadas em texto puro (hash SHA-256 com sal aleatório).
 */

export const STORAGE_KEY = 'energia.world.demo.v1';

export interface OfflineUser {
  id: string;
  username: string;
  nickname: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: string;
}

export interface OfflineProfile {
  track: Track | null;
  sector: SectorId | null;
  characterCreatedAt: string | null;
  appearance: CharacterAppearance;
}

export interface OfflineRun {
  userId: string;
  missionId: string;
  mission: Mission;
  run: MissionRun;
  status: 'ATIVA' | 'ENCERRADA' | 'ABANDONADA';
}

export interface OfflineDb {
  users: OfflineUser[];
  profiles: Record<string, OfflineProfile>;
  progress: Record<string, { progress: PlayerProgress; kitClaimedAt: string | null }>;
  runs: Record<string, OfflineRun>;
}

const empty = (): OfflineDb => ({ users: [], profiles: {}, progress: {}, runs: {} });

/** Fallback em memória quando o localStorage está indisponível (aba privada/bloqueado). */
let memory: OfflineDb | null = null;

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadDb(): OfflineDb {
  const s = storage();
  if (!s) return (memory ??= empty());
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<OfflineDb>;
    return { ...empty(), ...parsed };
  } catch {
    return empty();
  }
}

export function saveDb(db: OfflineDb): void {
  const s = storage();
  if (!s) {
    memory = db;
    return;
  }
  try {
    s.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    memory = db;
  }
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function newSalt(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  return toHex(await globalThis.crypto.subtle.digest('SHA-256', data));
}
