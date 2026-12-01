import { Room, ServerError, type Deferred } from 'colyseus';
import { MSG, type ServerCoopProgressMsg, type ServerCorrectionMsg, type ServerSystemMsg } from '@energia/contracts';
import { getVehicle, DEFAULT_APPEARANCE, sanitizeAppearance } from '@energia/game-core';
import type { CharacterAppearance, OnlineUser, RegionId } from '@energia/shared';
import type { ServerContext } from '../context';
import { PlayerState, WorldState } from '../schema/state';
import type { RegionWorld } from '../services/collision';
import { MovementBudget, maxSpeedFor } from '../services/movement';
import { PRESENCE_REFRESH_MS } from '../services/presence';
import { createGates } from '../services/rateGate';
import { parseAppearance, parseCoop, parseEmote, parseMove, parseVehicle } from '../validation/messages';
import { ChatController } from './ChatController';
import { ERR } from './authenticate';
import type { AuthData, PlayerClient, Session } from './session';

const EMOTE_VISIBLE_MS = 3000;
const PRESENCE_PUSH_DEBOUNCE_MS = 1000;

function system(client: PlayerClient, kind: ServerSystemMsg['kind'], text: string): void {
  client.send(MSG.system, { kind, text } satisfies ServerSystemMsg);
}

/**
 * Base das salas do mundo (região pública e treinamento privada): ciclo de vida, estado sincronizado,
 * movimento AUTORITATIVO, veículos, aparência, emotes, cooperação, presença e reconexão.
 * O chat vive em ChatController. As subclasses fornecem o contexto (injeção por fábrica) e a criação.
 */
export abstract class WorldRoom extends Room<WorldState, unknown, Session, AuthData> {
  protected abstract readonly ctx: ServerContext;

  protected world!: RegionWorld;
  protected chat!: ChatController;
  private unregisterFanout: (() => void) | null = null;
  private unregisterPresence: (() => void) | null = null;
  private readonly reconnections = new Map<string, Deferred>();
  /** Sessões por sessionId (inclui jogadores em janela de reconexão, que não estão em this.clients). */
  private readonly sessions = new Map<string, Session>();
  private presencePushTimer: ReturnType<typeof setTimeout> | null = null;

  /** Inicializa estado, mundo físico e ouvintes. Chamado pelo onCreate das subclasses. */
  protected initWorld(init: { kind: 'regiao' | 'treinamento'; region: RegionId; title: string; ownerUserId: string; maxClients: number }): void {
    this.maxClients = init.maxClients;
    this.world = this.ctx.worlds.get(init.region);
    const state = new WorldState();
    state.kind = init.kind;
    state.region = init.region;
    state.title = init.title;
    state.ownerUserId = init.ownerUserId;
    this.state = state;

    this.chat = new ChatController(this.ctx, this);
    this.unregisterFanout = this.ctx.fanout.register((env) => this.chat.onBusMessage(env));
    this.unregisterPresence = this.ctx.presenceChanges.register(() => this.schedulePresencePush());

    this.registerHandlers();
    this.clock.setInterval(() => this.refreshPresence(), PRESENCE_REFRESH_MS);
  }

  // ── mensagens ─────────────────────────────────────────────────────────────

  /** Registra um handler que nunca derruba a sala: erros viram log e a mensagem é descartada. */
  private handle(type: string, fn: (client: PlayerClient, raw: unknown) => void | Promise<void>): void {
    const fail = (err: unknown) => this.ctx.logger.error('Falha ao processar mensagem do cliente.', { type, reason: (err as Error)?.message });
    this.onMessage(type, (client, raw: unknown) => {
      try {
        const r = fn(client, raw);
        if (r) r.catch(fail);
      } catch (err) {
        fail(err);
      }
    });
  }

  private registerHandlers(): void {
    this.handle(MSG.move, (c, m) => this.onMove(c, m));
    this.handle(MSG.chat, (c, m) => this.chat.onChat(c, m));
    this.handle(MSG.emote, (c, m) => this.onEmote(c, m));
    this.handle(MSG.vehicle, (c, m) => this.onVehicle(c, m));
    this.handle(MSG.appearance, (c, m) => this.onAppearance(c, m));
    this.handle(MSG.report, (c, m) => this.chat.onReport(c, m));
    this.handle(MSG.block, (c, m) => this.chat.onBlock(c, m));
    this.handle(MSG.presence, (c) => this.onPresenceRequest(c));
    this.handle(MSG.coopProgress, (c, m) => this.onCoop(c, m));
    // tipos desconhecidos são ignorados (sem erro e sem log com conteúdo)
    this.onMessage('*', () => undefined);
  }

  /** Movimento autoritativo: velocidade (relógio do servidor), limites do mapa e colisão. */
  private onMove(client: PlayerClient, raw: unknown): void {
    const s = client.userData;
    const m = parseMove(raw);
    if (!s || s.removed || !m) return;
    const now = Date.now();
    if (!s.gates.move.allow(now)) return;
    if (m.seq < s.lastSeq) return;
    s.lastSeq = m.seq;

    const p = s.player;
    const from = s.lastValid;
    const to = { x: m.x, y: m.y };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    if (dist > 0) {
      const withinSpeed = s.budget.tryConsume(dist, maxSpeedFor(p.vehicleId), now);
      if (!withinSpeed || !this.world.isPathClear(from, to)) {
        client.send(MSG.correction, { x: from.x, y: from.y, seq: m.seq } satisfies ServerCorrectionMsg);
        return;
      }
      s.lastValid = to;
      p.x = to.x;
      p.y = to.y;
    }
    p.dir = m.dir;
    p.moving = m.moving;
  }

  private onEmote(client: PlayerClient, raw: unknown): void {
    const s = client.userData;
    const emote = parseEmote(raw);
    if (!s || !emote || !s.gates.emote.allow(Date.now())) return;
    s.player.emote = emote;
    s.player.emoteAt = Date.now();
    if (s.emoteTimer) clearTimeout(s.emoteTimer);
    const at = s.player.emoteAt;
    s.emoteTimer = setTimeout(() => {
      if (!s.removed && s.player.emoteAt === at) s.player.emote = '';
    }, EMOTE_VISIBLE_MS);
    s.emoteTimer.unref?.();
  }

  private onVehicle(client: PlayerClient, raw: unknown): void {
    const s = client.userData;
    const msg = parseVehicle(raw);
    if (!s || !msg || !s.gates.vehicle.allow(Date.now())) return;
    const p = s.player;
    if (msg.action === 'exit') {
      if (p.vehicleId === msg.vehicleId) p.vehicleId = '';
      return;
    }
    if (p.vehicleId !== '') {
      system(client, 'aviso', 'Você já está em um veículo.');
      return;
    }
    if (!getVehicle(msg.vehicleId) || !this.world.hasVehicle(msg.vehicleId)) {
      system(client, 'aviso', 'Veículo indisponível nesta região.');
      return;
    }
    if (!this.world.isNearVehicle(msg.vehicleId, s.lastValid)) {
      system(client, 'aviso', 'Aproxime-se do veículo para entrar.');
      return;
    }
    p.vehicleId = msg.vehicleId;
  }

  private onAppearance(client: PlayerClient, raw: unknown): void {
    const s = client.userData;
    const parsed = parseAppearance(raw);
    if (!s || !parsed || !s.gates.appearance.allow(Date.now())) return;
    let current: Partial<CharacterAppearance> = DEFAULT_APPEARANCE;
    try {
      current = JSON.parse(s.player.appearance) as CharacterAppearance;
    } catch {
      // estado corrompido não ocorre (somente o servidor escreve), mas não derruba a sala
    }
    const merged = sanitizeAppearance({ ...current, ...parsed.appearance, ppe: parsed.appearance.ppe ?? current.ppe });
    s.player.appearance = JSON.stringify(merged);
    if (parsed.track !== undefined) s.player.track = parsed.track;
  }

  /** Progresso cooperativo: repassa só aos colegas da MESMA equipe nesta sala (sem XP/resultado). */
  private onCoop(client: PlayerClient, raw: unknown): void {
    const s = client.userData;
    const msg = parseCoop(raw);
    if (!s || !msg || s.identity.teamId === '' || !s.gates.coop.allow(Date.now())) return;
    const out: ServerCoopProgressMsg = { ...msg, fromUserId: s.identity.userId, nickname: s.identity.nickname, at: Date.now() };
    for (const c of this.clients) {
      const t = c.userData;
      if (!t || c === client || t.identity.teamId !== s.identity.teamId || t.blocked.has(s.identity.userId)) continue;
      c.send(MSG.coopProgress, out);
    }
  }

  // ── presença ──────────────────────────────────────────────────────────────

  private onlineUser(s: Session): OnlineUser {
    return {
      userId: s.identity.userId,
      nickname: s.identity.nickname,
      region: this.state.region as RegionId,
      roomKind: this.state.kind as OnlineUser['roomKind'],
      teamId: s.identity.teamId,
    };
  }

  private async upsertPresence(sessionId: string, s: Session): Promise<void> {
    try {
      await this.ctx.online.upsert(this.roomId, sessionId, this.onlineUser(s));
    } catch (err) {
      this.ctx.logger.warn('Falha ao registrar presença.', { reason: (err as Error).message });
    }
  }

  private async dropPresence(sessionId: string): Promise<void> {
    try {
      await this.ctx.online.remove(this.roomId, sessionId);
    } catch (err) {
      this.ctx.logger.warn('Falha ao remover presença.', { reason: (err as Error).message });
    }
  }

  private refreshPresence(): void {
    for (const c of this.clients) if (c.userData && !c.userData.removed) void this.upsertPresence(c.sessionId, c.userData);
    this.schedulePresencePush();
  }

  /** Atualiza (com debounce) quem já pediu a lista de online. */
  private schedulePresencePush(): void {
    if (this.presencePushTimer) return;
    this.presencePushTimer = setTimeout(() => {
      this.presencePushTimer = null;
      void this.pushPresence();
    }, PRESENCE_PUSH_DEBOUNCE_MS);
    this.presencePushTimer.unref?.();
  }

  private async pushPresence(): Promise<void> {
    const subscribers = [...this.clients].filter((c) => c.userData?.presenceSubscribed);
    if (subscribers.length === 0) return;
    try {
      const list = await this.ctx.online.list();
      for (const c of subscribers) c.send(MSG.presence, list);
    } catch (err) {
      this.ctx.logger.warn('Falha ao atualizar a lista de online.', { reason: (err as Error).message });
    }
  }

  private async onPresenceRequest(client: PlayerClient): Promise<void> {
    const s = client.userData;
    if (!s || !s.gates.presence.allow(Date.now())) return;
    s.presenceSubscribed = true;
    client.send(MSG.presence, await this.ctx.online.list());
  }

  // ── ciclo de vida ─────────────────────────────────────────────────────────

  onJoin(client: PlayerClient, options: unknown, auth: AuthData): void {
    if (!auth) throw new ServerError(ERR.unauthorized, 'Sessão inválida.');
    this.evictDuplicates(auth.userId, client.sessionId);

    const spawnName = options && typeof options === 'object' && typeof (options as { spawn?: unknown }).spawn === 'string' ? (options as { spawn: string }).spawn : undefined;
    const spawn = this.world.spawnPoint(spawnName);

    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.userId = auth.userId;
    player.nickname = auth.nickname;
    player.role = auth.role;
    player.teamId = auth.teamId;
    player.track = '';
    player.x = spawn.x;
    player.y = spawn.y;
    player.dir = 'down';
    player.moving = false;
    player.appearance = JSON.stringify(sanitizeAppearance(DEFAULT_APPEARANCE));
    player.connected = true;
    this.state.players.set(client.sessionId, player);

    const session: Session = {
      identity: { userId: auth.userId, role: auth.role, nickname: auth.nickname, teamId: auth.teamId },
      player,
      blocked: new Set(auth.blocked),
      lastValid: { x: spawn.x, y: spawn.y },
      lastSeq: 0,
      budget: new MovementBudget(Date.now()),
      gates: createGates(),
      presenceSubscribed: false,
      reported: new Set(),
      lastCoopAt: 0,
      emoteTimer: null,
      removed: false,
    };
    client.userData = session;
    this.sessions.set(client.sessionId, session);

    this.chat.sendHistory(client);
    void this.upsertPresence(client.sessionId, session);
    this.ctx.presenceChanges.notify();
  }

  /** Uma sessão por usuário na sala: a mais nova substitui a anterior (ex.: segunda aba/atualização da página). */
  private evictDuplicates(userId: string, newSessionId: string): void {
    for (const [sessionId, p] of this.state.players.entries()) {
      if (p.userId !== userId || sessionId === newSessionId) continue;
      const old = this.clients.getById(sessionId);
      if (old) system(old, 'aviso', 'Sua conta entrou em outra sessão.');
      this.reconnections.get(sessionId)?.reject(new Error('replaced'));
      this.removeSession(sessionId);
      old?.leave(4000);
    }
  }

  async onLeave(client: PlayerClient, consented?: boolean): Promise<void> {
    const s = client.userData;
    if (!s || s.removed) return;
    const sessionId = client.sessionId;
    if (consented) {
      this.removeSession(sessionId);
      return;
    }
    // queda de conexão: mantém o jogador por alguns segundos aguardando a reconexão
    s.player.connected = false;
    s.player.moving = false;
    void this.dropPresence(sessionId);
    this.ctx.presenceChanges.notify();
    try {
      const reconnection = this.allowReconnection(client, this.ctx.config.reconnectWindowSec);
      this.reconnections.set(sessionId, reconnection);
      await reconnection;
      this.reconnections.delete(sessionId);
      if (s.removed) return;
      s.player.connected = true;
      s.budget.reset(Date.now());
      void this.upsertPresence(sessionId, s);
      this.ctx.presenceChanges.notify();
    } catch {
      this.reconnections.delete(sessionId);
      this.removeSession(sessionId);
    }
  }

  private removeSession(sessionId: string): void {
    const s = this.sessions.get(sessionId);
    if (s) {
      s.removed = true;
      if (s.emoteTimer) clearTimeout(s.emoteTimer);
      this.sessions.delete(sessionId);
    }
    this.state.players.delete(sessionId);
    void this.dropPresence(sessionId);
    this.ctx.presenceChanges.notify();
  }

  onDispose(): void {
    this.unregisterFanout?.();
    this.unregisterFanout = null;
    this.unregisterPresence?.();
    this.unregisterPresence = null;
    if (this.presencePushTimer) clearTimeout(this.presencePushTimer);
    for (const [sessionId, s] of this.sessions) {
      if (s.emoteTimer) clearTimeout(s.emoteTimer);
      void this.dropPresence(sessionId);
    }
    this.sessions.clear();
    this.chat?.dispose();
  }
}
