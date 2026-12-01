import type { Presence } from 'colyseus';
import { ChatModerator } from '@energia/moderation';
import type { Config } from './config';
import { HttpApiClient, type ApiClient } from './services/apiClient';
import { createTokenVerifier, type TokenVerifier } from './services/auth';
import { ChatBus } from './services/chatBus';
import { ChatFanout } from './services/chatFanout';
import { WorldRegistry } from './services/collision';
import { createLogger, type Logger } from './services/logger';
import { ModerationCache } from './services/moderationCache';
import { PresenceChanges, PresenceRegistry } from './services/presence';

/** Máximo de salas de treinamento abertas ao mesmo tempo por criador. */
export const MAX_TRAINING_ROOMS_PER_USER = 3;
/** Teto de salas de treinamento no processo (evita esgotar memória). */
export const MAX_TRAINING_ROOMS_TOTAL = 200;

/** Contagem de salas de treinamento abertas por criador (limite por usuário e global). */
export class TrainingQuota {
  private readonly byOwner = new Map<string, number>();
  private total = 0;

  constructor(
    private readonly perUser = MAX_TRAINING_ROOMS_PER_USER,
    private readonly overall = MAX_TRAINING_ROOMS_TOTAL,
  ) {}

  tryAcquire(userId: string): boolean {
    const n = this.byOwner.get(userId) ?? 0;
    if (n >= this.perUser || this.total >= this.overall) return false;
    this.byOwner.set(userId, n + 1);
    this.total++;
    return true;
  }

  release(userId: string): void {
    const n = this.byOwner.get(userId) ?? 0;
    if (n <= 1) this.byOwner.delete(userId);
    else this.byOwner.set(userId, n - 1);
    if (n > 0) this.total--;
  }
}

/** Dependências compartilhadas por todas as salas do processo (injetáveis nos testes). */
export interface ServerContext {
  config: Config;
  logger: Logger;
  presence: Presence;
  verify: TokenVerifier;
  api: ApiClient;
  moderation: ModerationCache;
  moderator: ChatModerator;
  worlds: WorldRegistry;
  online: PresenceRegistry;
  presenceChanges: PresenceChanges;
  chatBus: ChatBus;
  fanout: ChatFanout;
  training: TrainingQuota;
}

export interface ContextOverrides {
  api?: ApiClient;
  logger?: Logger;
  moderator?: ChatModerator;
  moderationTtlMs?: number;
}

export function createContext(config: Config, presence: Presence, overrides: ContextOverrides = {}): ServerContext {
  const logger = overrides.logger ?? createLogger(config.logLevel);
  const api =
    overrides.api ??
    new HttpApiClient({ baseUrl: config.apiUrl, internalKey: config.internalApiKey, timeoutMs: config.apiTimeoutMs });
  const chatBus = new ChatBus(presence);
  return {
    config,
    logger,
    presence,
    verify: createTokenVerifier(config.jwtSecret),
    api,
    moderation: new ModerationCache(api, logger, overrides.moderationTtlMs),
    moderator: overrides.moderator ?? new ChatModerator(),
    worlds: new WorldRegistry(),
    online: new PresenceRegistry(presence),
    presenceChanges: new PresenceChanges(presence),
    chatBus,
    fanout: new ChatFanout(chatBus, logger),
    training: new TrainingQuota(),
  };
}
