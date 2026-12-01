import type { ModerationStatus } from '@energia/contracts';
import { ApiUnavailableError, type ApiClient } from './apiClient';
import type { Logger } from './logger';

interface Entry {
  status: ModerationStatus;
  fetchedAt: number;
}

const MAX_ENTRIES = 5000;

export interface ModerationCheck {
  status: ModerationStatus | null;
  outcome: 'ok' | 'not_found' | 'unavailable';
}

/**
 * Cache curto (~30 s) do status de moderação vindo da API (silenciamento/conta ativa).
 * Se a API estiver indisponível, mantém o último status conhecido e aplica backoff
 * (não consulta de novo antes do TTL) — a moderação local continua valendo.
 */
export class ModerationCache {
  private readonly entries = new Map<string, Entry>();
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly api: ApiClient,
    private readonly logger: Logger,
    private readonly ttlMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  seed(status: ModerationStatus): void {
    this.prune();
    this.entries.set(status.userId, { status, fetchedAt: this.now() });
    this.failures.delete(status.userId);
  }

  /**
   * Consulta o status com cache. :
   *  - 'ok': status conhecido (da API ou do cache recente);
   *  - 'not_found': a API confirmou que o usuário não existe;
   *  - 'unavailable': API fora do ar —  traz o último valor conhecido (ou null).
   */
  async check(userId: string): Promise<ModerationCheck> {
    const t = this.now();
    const cached = this.entries.get(userId);
    if (cached && t - cached.fetchedAt < this.ttlMs) return { status: cached.status, outcome: 'ok' };
    const failedAt = this.failures.get(userId);
    if (failedAt !== undefined && t - failedAt < this.ttlMs) return { status: cached?.status ?? null, outcome: 'unavailable' };
    try {
      const status = await this.api.getModerationStatus(userId);
      if (status) {
        this.seed(status);
        return { status, outcome: 'ok' };
      }
      this.entries.delete(userId);
      return { status: null, outcome: 'not_found' };
    } catch (err) {
      this.failures.set(userId, t);
      if (err instanceof ApiUnavailableError) {
        this.logger.warn('Status de moderação indisponível; aplicando apenas a moderação local.', { reason: err.message });
      } else {
        this.logger.error('Falha inesperada ao consultar moderação.', { reason: (err as Error).message });
      }
      return { status: cached?.status ?? null, outcome: 'unavailable' };
    }
  }

  /** Atalho: apenas o status (null se desconhecido/indisponível). */
  async get(userId: string): Promise<ModerationStatus | null> {
    return (await this.check(userId)).status;
  }

  private prune(): void {
    if (this.entries.size < MAX_ENTRIES) return;
    const limit = this.now() - this.ttlMs * 10;
    for (const [k, e] of this.entries) if (e.fetchedAt < limit) this.entries.delete(k);
    for (const [k, at] of this.failures) if (at < limit) this.failures.delete(k);
  }
}

/** Silenciamento aplicado pela moderação (API). */
export function isApiMuted(status: ModerationStatus | null, now: number): boolean {
  if (!status || !status.muted) return false;
  if (status.mutedUntil === null) return true;
  const until = Date.parse(status.mutedUntil);
  return Number.isNaN(until) ? true : until > now;
}

const UNTIL_FMT = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

export function mutedMessage(status: ModerationStatus): string {
  const until = status.mutedUntil ? Date.parse(status.mutedUntil) : NaN;
  return Number.isNaN(until)
    ? 'Você está silenciado pela moderação.'
    : `Você está silenciado pela moderação até ${UNTIL_FMT.format(new Date(until))} (horário de Brasília).`;
}
