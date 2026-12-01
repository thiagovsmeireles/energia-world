import type { Presence } from 'colyseus';
import type { OnlineUser, RegionId } from '@energia/shared';
import { isRegionId } from './collision';

/**
 * Registro de jogadores online COMPARTILHADO entre salas e processos
 * (LocalPresence em processo único; RedisPresence quando REDIS_URL está definido).
 *
 * Cada sessão é um campo do hash `ew:online` com { ...OnlineUser, at }. As salas renovam `at`
 * periodicamente; entradas mais antigas que `staleMs` (ex.: processo que caiu) são ignoradas e limpas.
 * Minimização: só guarda o necessário para a lista de online (sem e-mail, nome real ou posição).
 */
export const ONLINE_KEY = 'ew:online';
export const PRESENCE_REFRESH_MS = 15_000;
const MAX_LIST = 1000;

interface OnlineEntry extends OnlineUser {
  at: number;
}

function parseEntry(raw: string): OnlineEntry | null {
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof o.userId === 'string' &&
      typeof o.nickname === 'string' &&
      isRegionId(o.region) &&
      (o.roomKind === 'regiao' || o.roomKind === 'treinamento') &&
      typeof o.teamId === 'string' &&
      typeof o.at === 'number'
    ) {
      return { userId: o.userId, nickname: o.nickname, region: o.region as RegionId, roomKind: o.roomKind, teamId: o.teamId, at: o.at };
    }
  } catch {
    // entrada corrompida: tratada como ausente
  }
  return null;
}

export class PresenceRegistry {
  constructor(
    private readonly presence: Presence,
    private readonly now: () => number = Date.now,
    private readonly staleMs = PRESENCE_REFRESH_MS * 3,
  ) {}

  private field(roomId: string, sessionId: string): string {
    return `${roomId}:${sessionId}`;
  }

  async upsert(roomId: string, sessionId: string, user: OnlineUser): Promise<void> {
    const entry: OnlineEntry = { ...user, at: this.now() };
    await this.presence.hset(ONLINE_KEY, this.field(roomId, sessionId), JSON.stringify(entry));
  }

  async remove(roomId: string, sessionId: string): Promise<void> {
    await this.presence.hdel(ONLINE_KEY, this.field(roomId, sessionId));
  }

  private async fresh(): Promise<OnlineEntry[]> {
    const all = (await this.presence.hgetall(ONLINE_KEY)) ?? {};
    const limit = this.now() - this.staleMs;
    const out: OnlineEntry[] = [];
    for (const [field, raw] of Object.entries(all)) {
      const e = parseEntry(raw);
      if (e && e.at >= limit) out.push(e);
      else Promise.resolve(this.presence.hdel(ONLINE_KEY, field)).catch(() => undefined);
    }
    return out;
  }

  /** Lista de online, uma entrada por usuário (a mais recente). */
  async list(): Promise<OnlineUser[]> {
    const byUser = new Map<string, OnlineEntry>();
    for (const e of await this.fresh()) {
      const prev = byUser.get(e.userId);
      if (!prev || e.at > prev.at) byUser.set(e.userId, e);
    }
    return [...byUser.values()]
      .sort((a, b) => a.nickname.localeCompare(b.nickname, 'pt-BR'))
      .slice(0, MAX_LIST)
      .map(({ userId, nickname, region, roomKind, teamId }) => ({ userId, nickname, region, roomKind, teamId }));
  }

  async isOnline(userId: string): Promise<boolean> {
    return (await this.fresh()).some((e) => e.userId === userId);
  }
}

/** Tópico de pub/sub avisando que a lista de online mudou (entrada/saída/queda/volta). */
export const PRESENCE_CHANGED_TOPIC = 'ew:presence:changed';

/**
 * Notificação de mudanças na lista de online entre salas/processos: uma inscrição por processo,
 * repassada aos ouvintes das salas (que enviam a lista atualizada a quem a pediu, com debounce).
 */
export class PresenceChanges {
  private readonly listeners = new Set<() => void>();
  private handler: (() => void) | null = null;

  constructor(private readonly presence: Presence) {}

  async start(): Promise<void> {
    if (this.handler) return;
    this.handler = () => {
      for (const l of [...this.listeners]) l();
    };
    await this.presence.subscribe(PRESENCE_CHANGED_TOPIC, this.handler);
  }

  stop(): void {
    if (this.handler) Promise.resolve(this.presence.unsubscribe(PRESENCE_CHANGED_TOPIC, this.handler)).catch(() => undefined);
    this.handler = null;
    this.listeners.clear();
  }

  register(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(): void {
    Promise.resolve(this.presence.publish(PRESENCE_CHANGED_TOPIC, 1)).catch(() => undefined);
  }
}
