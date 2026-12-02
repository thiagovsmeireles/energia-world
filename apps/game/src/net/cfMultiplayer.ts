import { sanitizeAppearance, type TournamentGameId } from '@energia/game-core';
import type {
  CharacterAppearance,
  ClientChatMsg,
  Direction,
  RegionId,
  ServerChatMsg,
  ServerSystemMsg,
} from '@energia/shared';
import type { WorldController } from '../core/gameApi';
import type { RemoteVehicleState } from '../world/RemotePlayers';
import { normalizeRoomCode } from './p2pMultiplayer';

export type { CharacterAppearance, Direction, RegionId };

export interface CfTournamentEntry {
  playerId: string;
  nickname: string;
  gameId: TournamentGameId;
  windowKey: string;
  score: number;
  timeMs: number;
  official: boolean;
  updatedAt: number;
}

export interface CfTournamentBoard {
  windowKey: string;
  entries: CfTournamentEntry[];
}

export interface CfWebSocketLike {
  readonly readyState: number;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code?: number; reason?: string }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type CfWebSocketFactory = (url: string) => CfWebSocketLike;

export interface CfLocalState {
  nickname: string;
  appearance: CharacterAppearance;
  region: RegionId;
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
  vehicle?: RemoteVehicleState | null;
}

export interface CfSessionHooks {
  onChat: (msg: ServerChatMsg) => void;
  onHistory: (msgs: ServerChatMsg[]) => void;
  onSystem: (msg: ServerSystemMsg) => void;
  onCounts: (counts: { regionOnline: number; totalInRoom: number }) => void;
  onTournamentBoard?: (board: CfTournamentBoard) => void;
  onConnected?: (info: { selfId: string; roomCode: string; totalInRoom: number }) => void;
  onDisconnected?: (reason: string, willRetry: boolean) => void;
  getWorld: () => WorldController | null;
  createSocket?: CfWebSocketFactory;
  localUserId?: string;
}

interface CfRemotePlayer {
  id: string;
  nickname: string;
  appearanceJson: string;
  appearance: CharacterAppearance;
  region: RegionId;
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
  vehicle: RemoteVehicleState | null;
  renderedInWorld: boolean;
}

type IncomingPacket =
  | {
      t: 'welcome';
      id: string;
      room: string;
      players: {
        id: string;
        nickname: string;
        appearanceJson: string;
        region: RegionId;
        x: number;
        y: number;
        dir: Direction;
        moving: boolean;
        vehicle?: RemoteVehicleState | null;
      }[];
      history: {
        id: string;
        channel: 'sala' | 'global' | 'equipe';
        from: string;
        fromName: string;
        text: string;
        at: number;
        region: RegionId;
      }[];
      totalInRoom: number;
    }
  | {
      t: 'join';
      player: {
        id: string;
        nickname: string;
        appearanceJson: string;
        region: RegionId;
        x: number;
        y: number;
        dir: Direction;
        moving: boolean;
        vehicle?: RemoteVehicleState | null;
      };
      totalInRoom: number;
    }
  | { t: 'leave'; id: string; totalInRoom: number }
  | {
      t: 'move';
      id: string;
      region: RegionId;
      x: number;
      y: number;
      dir: Direction;
      moving: boolean;
      vehicle?: RemoteVehicleState | null;
    }
  | {
      t: 'profile';
      player: {
        id: string;
        nickname: string;
        appearanceJson: string;
        region: RegionId;
        x: number;
        y: number;
        dir: Direction;
        moving: boolean;
        vehicle?: RemoteVehicleState | null;
      };
    }
  | {
      t: 'chat';
      msg: {
        id: string;
        channel: 'sala' | 'global' | 'equipe';
        from: string;
        fromName: string;
        text: string;
        at: number;
        region: RegionId;
      };
    }
  | { t: 'tournament_board'; windowKey: string; entries: CfTournamentEntry[] }
  | { t: 'system'; kind: 'info' | 'aviso' | 'moderacao'; text: string }
  | { t: 'pong' };

const VALID_REGIONS: RegionId[] = ['vila', 'rede', 'campo', 'subestacao', 'cidade'];
const VALID_DIRS: Direction[] = ['down', 'left', 'right', 'up'];
const HEARTBEAT_MS = 20_000;
const RETRY_DELAYS_MS = [1500, 3000, 6000, 10_000, 15_000];
const TAB_CLIENT_KEY = 'energia.mp.clientId';

function resolveTabClientId(localUserId?: string): string {
  if (localUserId && localUserId.trim()) {
    return `usr-${localUserId.trim().replace(/[^a-zA-Z0-9_.-]+/g, '')}`.slice(0, 48);
  }
  try {
    const existing = window.sessionStorage?.getItem(TAB_CLIENT_KEY);
    if (existing) return existing;
    const generated = `tab-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.sessionStorage?.setItem(TAB_CLIENT_KEY, generated);
    return generated;
  } catch {
    return `tab-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function asRegion(raw: unknown): RegionId {
  return typeof raw === 'string' && VALID_REGIONS.includes(raw as RegionId) ? (raw as RegionId) : 'vila';
}

function asDir(raw: unknown): Direction {
  return typeof raw === 'string' && VALID_DIRS.includes(raw as Direction) ? (raw as Direction) : 'down';
}

function parseAppearance(raw: string): CharacterAppearance {
  try {
    return sanitizeAppearance(JSON.parse(raw));
  } catch {
    return sanitizeAppearance(undefined);
  }
}

export function buildCfWsUrl(baseUrl: string, roomCode: string): string {
  const code = normalizeRoomCode(roomCode);
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  const wsBase = trimmed
    .replace(/^https:\/\//i, 'wss://')
    .replace(/^http:\/\//i, 'ws://');
  return `${wsBase}/ws/${encodeURIComponent(code)}`;
}

/**
 * Sessão WebSocket conectada a uma sala autoritativa em Cloudflare Durable Objects.
 * Gerencia presença por região, movimento a 20 Hz, chat com histórico SQLite e heartbeat de hibernação.
 */
export class CfWebsocketSession {
  readonly roomCode: string;
  readonly wsUrl: string;
  private readonly clientId: string;
  private local: CfLocalState;
  private ws: CfWebSocketLike | null = null;
  private peers = new Map<string, CfRemotePlayer>();
  private boundWorld: WorldController | null = null;
  private selfId: string | null = null;
  private closed = false;
  private ready = false;
  private lastMoveSent = 0;
  private lastSentMoving = false;
  private lastSentVehKey = '';
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryAttempt = 0;
  private readonly onUnload = () => this.closeSocketGracefully();

  constructor(
    readonly baseUrl: string,
    rawRoomCode: string,
    initial: CfLocalState,
    private readonly hooks: CfSessionHooks,
  ) {
    this.roomCode = normalizeRoomCode(rawRoomCode);
    this.wsUrl = buildCfWsUrl(baseUrl, this.roomCode);
    this.clientId = resolveTabClientId(hooks.localUserId);
    this.local = { ...initial, appearance: sanitizeAppearance(initial.appearance) };
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.onUnload);
      window.addEventListener('beforeunload', this.onUnload);
    }
    this.openSocket();
  }

  get active(): boolean {
    return !this.closed && this.ready && this.ws?.readyState === 1;
  }

  get peerCount(): number {
    return this.peers.size;
  }

  get regionPeerCount(): number {
    let n = 0;
    for (const p of this.peers.values()) {
      if (p.region === this.local.region) n++;
    }
    return n;
  }

  private world(): WorldController | null {
    return this.hooks.getWorld();
  }

  private ensureWorldSynced(): WorldController | null {
    const w = this.world();
    if (w !== this.boundWorld) {
      this.boundWorld = w;
      for (const peer of this.peers.values()) peer.renderedInWorld = false;
      if (w) {
        for (const peer of this.peers.values()) {
          if (peer.id !== this.selfId && peer.region === this.local.region) {
            w.remote.add({
              id: peer.id,
              nickname: peer.nickname,
              appearance: peer.appearance,
              x: peer.x,
              y: peer.y,
              dir: peer.dir,
              vehicle: peer.vehicle,
            });
            peer.renderedInWorld = true;
          }
        }
      }
    }
    return w;
  }

  private openSocket() {
    if (this.closed) return;
    this.clearTimers();

    const factory: CfWebSocketFactory =
      this.hooks.createSocket ??
      ((url) => new WebSocket(url) as unknown as CfWebSocketLike);

    let ws: CfWebSocketLike;
    try {
      ws = factory(this.wsUrl);
    } catch {
      this.scheduleReconnect('Falha ao abrir conexão WebSocket.');
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.closed || this.ws !== ws) return;
      this.retryAttempt = 0;
      this.sendJson({
        t: 'hello',
        clientId: this.clientId,
        nickname: this.local.nickname,
        appearanceJson: JSON.stringify(this.local.appearance),
        region: this.local.region,
        x: Math.round(this.local.x),
        y: Math.round(this.local.y),
        dir: this.local.dir,
        vehicle: this.local.vehicle ?? null,
      });
      this.heartbeatTimer = setInterval(() => {
        if (this.ws?.readyState === 1) {
          this.sendJson({ t: 'ping' });
        }
      }, HEARTBEAT_MS);
    };

    ws.onmessage = (ev) => {
      if (this.closed || this.ws !== ws || typeof ev.data !== 'string') return;
      if (ev.data === 'pong') return;
      let pkt: IncomingPacket;
      try {
        pkt = JSON.parse(ev.data) as IncomingPacket;
      } catch {
        return;
      }
      if (!pkt || typeof pkt !== 'object' || typeof pkt.t !== 'string') return;
      this.handlePacket(pkt);
    };

    ws.onerror = () => {
      /* onclose executa logo em seguida */
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.clearHeartbeat();
      this.ready = false;
      this.ws = null;
      this.clearWorldPeers();
      if (this.closed) return;
      this.scheduleReconnect('Conexão WebSocket com o servidor caiu.');
    };
  }

  private scheduleReconnect(reason: string) {
    if (this.closed) return;
    const delay = RETRY_DELAYS_MS[this.retryAttempt];
    if (delay === undefined) {
      this.hooks.onDisconnected?.(reason, false);
      return;
    }
    this.retryAttempt++;
    this.hooks.onDisconnected?.(`${reason} Reconectando…`, true);
    this.retryTimer = setTimeout(() => {
      if (!this.closed) this.openSocket();
    }, delay);
  }

  private handlePacket(pkt: IncomingPacket) {
    if (pkt.t === 'pong') return;

    if (pkt.t === 'welcome') {
      this.selfId = pkt.id;
      this.ready = true;
      this.clearWorldPeers();

      for (const remote of pkt.players) {
        if (remote.id === pkt.id) continue;
        this.upsertPeer(remote);
      }

      if (Array.isArray(pkt.history) && pkt.history.length > 0) {
        this.hooks.onHistory(
          pkt.history.map((h) => ({
            id: h.id,
            from: h.from === this.selfId && this.hooks.localUserId ? this.hooks.localUserId : h.from,
            fromName: h.fromName,
            channel: h.channel,
            text: h.text,
            at: h.at,
          })),
        );
      }

      this.emitCounts();
      this.hooks.onConnected?.({
        selfId: pkt.id,
        roomCode: this.roomCode,
        totalInRoom: pkt.totalInRoom,
      });
      return;
    }

    if (pkt.t === 'join' || pkt.t === 'profile') {
      if (pkt.player.id === this.selfId) return;
      this.upsertPeer(pkt.player);
      this.emitCounts();
      return;
    }

    if (pkt.t === 'leave') {
      const existing = this.peers.get(pkt.id);
      if (existing) {
        if (existing.renderedInWorld) this.world()?.remote.remove(existing.id);
        this.peers.delete(pkt.id);
        this.emitCounts();
      }
      return;
    }

    if (pkt.t === 'move') {
      if (pkt.id === this.selfId) return;
      const peer = this.peers.get(pkt.id);
      if (!peer) return;
      const prevRegion = peer.region;
      peer.region = asRegion(pkt.region);
      peer.x = Number.isFinite(pkt.x) ? pkt.x : peer.x;
      peer.y = Number.isFinite(pkt.y) ? pkt.y : peer.y;
      peer.dir = asDir(pkt.dir);
      peer.moving = Boolean(pkt.moving);
      if (pkt.vehicle !== undefined) peer.vehicle = pkt.vehicle ?? null;
      this.syncPeerInWorld(peer);
      if (prevRegion !== peer.region) this.emitCounts();
      return;
    }

    if (pkt.t === 'chat') {
      const m = pkt.msg;
      if (m.channel === 'sala' && m.region !== this.local.region) return;
      const isMine = m.from === this.selfId;
      this.hooks.onChat({
        id: m.id,
        from: isMine && this.hooks.localUserId ? this.hooks.localUserId : m.from,
        fromName: m.fromName,
        channel: m.channel,
        text: m.text,
        at: m.at,
      });
      if (m.region === this.local.region) {
        if (isMine) this.world()?.say('player', m.text, 4200);
        else this.world()?.remote.say(m.from, m.text, 4200);
      }
      return;
    }

    if (pkt.t === 'tournament_board') {
      this.hooks.onTournamentBoard?.({ windowKey: pkt.windowKey, entries: pkt.entries ?? [] });
      return;
    }

    if (pkt.t === 'system') {
      const kind: ServerSystemMsg['kind'] = pkt.kind === 'info' ? 'info' : 'aviso';
      this.hooks.onSystem({ kind, text: pkt.text });
    }
  }

  private upsertPeer(raw: {
    id: string;
    nickname: string;
    appearanceJson: string;
    region: RegionId;
    x: number;
    y: number;
    dir: Direction;
    moving: boolean;
    vehicle?: RemoteVehicleState | null;
  }) {
    const prev = this.peers.get(raw.id);
    const appearance = parseAppearance(raw.appearanceJson);
    const appearanceJson = JSON.stringify(appearance);
    const state: CfRemotePlayer = {
      id: raw.id,
      nickname: (raw.nickname || 'Colega').trim().slice(0, 24),
      appearanceJson,
      appearance,
      region: asRegion(raw.region),
      x: Number.isFinite(raw.x) ? raw.x : 160,
      y: Number.isFinite(raw.y) ? raw.y : 600,
      dir: asDir(raw.dir),
      moving: Boolean(raw.moving),
      vehicle: raw.vehicle ?? null,
      renderedInWorld: prev?.renderedInWorld ?? false,
    };
    this.peers.set(raw.id, state);
    this.syncPeerInWorld(state, prev);
  }

  private syncPeerInWorld(peer: CfRemotePlayer, prev?: CfRemotePlayer) {
    const world = this.ensureWorldSynced();
    if (!world) {
      peer.renderedInWorld = false;
      return;
    }
    if (peer.id === this.selfId) return;
    if (peer.region !== this.local.region) {
      if (peer.renderedInWorld) {
        world.remote.remove(peer.id);
        peer.renderedInWorld = false;
      }
      return;
    }
    if (!peer.renderedInWorld || prev?.nickname !== peer.nickname || prev?.appearanceJson !== peer.appearanceJson) {
      world.remote.add({
        id: peer.id,
        nickname: peer.nickname,
        appearance: peer.appearance,
        x: peer.x,
        y: peer.y,
        dir: peer.dir,
        vehicle: peer.vehicle,
      });
      peer.renderedInWorld = true;
    } else {
      world.remote.move(peer.id, peer.x, peer.y, peer.dir, peer.moving, peer.vehicle);
    }
  }

  reconcileWorld() {
    this.boundWorld = this.world();
    for (const peer of this.peers.values()) {
      peer.renderedInWorld = false;
      this.syncPeerInWorld(peer);
    }
    this.emitCounts();
  }

  setRegion(region: RegionId, pos?: { x: number; y: number; dir?: Direction }) {
    this.local.region = region;
    if (pos) {
      this.local.x = pos.x;
      this.local.y = pos.y;
      if (pos.dir) this.local.dir = pos.dir;
    }
    this.reconcileWorld();
    this.sendJson({
      t: 'region',
      region: this.local.region,
      x: Math.round(this.local.x),
      y: Math.round(this.local.y),
      dir: this.local.dir,
    });
  }

  setAppearance(appearance: CharacterAppearance) {
    this.local.appearance = sanitizeAppearance(appearance);
    this.sendJson({
      t: 'appearance',
      appearanceJson: JSON.stringify(this.local.appearance),
      nickname: this.local.nickname,
    });
  }

  setNickname(nickname: string) {
    const clean = nickname.trim().slice(0, 24);
    if (!clean) return;
    this.local.nickname = clean;
    this.sendJson({
      t: 'appearance',
      appearanceJson: JSON.stringify(this.local.appearance),
      nickname: clean,
    });
  }

  sendMove(x: number, y: number, dir: Direction, moving: boolean, vehicle: RemoteVehicleState | null = null) {
    this.ensureWorldSynced();
    this.local.x = x;
    this.local.y = y;
    this.local.dir = dir;
    this.local.moving = moving;
    this.local.vehicle = vehicle;
    if (!this.active) return;

    const vKey = vehicle ? `${vehicle.id}:${vehicle.role}:${vehicle.seat}:${vehicle.driverId ?? ''}` : '';
    const stoppedNow = !moving && this.lastSentMoving;
    const vehChanged = vKey !== this.lastSentVehKey;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!stoppedNow && !vehChanged && now - this.lastMoveSent < 50) return;
    this.lastMoveSent = now;
    this.lastSentMoving = moving;
    this.lastSentVehKey = vKey;
    this.sendJson({
      t: 'move',
      region: this.local.region,
      x: Math.round(x),
      y: Math.round(y),
      dir,
      moving,
      vehicle,
    });
  }

  sendChat(text: string, channel: ClientChatMsg['channel'] = 'sala'): boolean {
    const clean = text.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 240);
    if (!clean || !this.active) return false;
    const ch = channel === 'global' || channel === 'equipe' ? channel : 'sala';
    return this.sendJson({ t: 'chat', channel: ch, text: clean });
  }

  submitTournamentScore(payload: {
    windowKey: string;
    gameId: TournamentGameId;
    score: number;
    timeMs: number;
    official: boolean;
  }): boolean {
    if (!this.active) return false;
    return this.sendJson({ t: 'tournament_score', ...payload });
  }

  requestTournamentBoard(windowKey: string): boolean {
    if (!this.active) return false;
    return this.sendJson({ t: 'tournament_sync', windowKey });
  }

  private emitCounts() {
    this.hooks.onCounts({
      regionOnline: this.regionPeerCount,
      totalInRoom: this.peers.size,
    });
  }

  private clearWorldPeers() {
    this.world()?.remote.clear();
    this.peers.clear();
  }

  private clearHeartbeat() {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers() {
    this.clearHeartbeat();
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private sendJson(payload: unknown): boolean {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private closeSocketGracefully() {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.close(1000, 'client closed');
      } catch {
        /* já fechado */
      }
    }
  }

  destroy() {
    if (this.closed) return;
    this.closed = true;
    this.ready = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.onUnload);
      window.removeEventListener('beforeunload', this.onUnload);
    }
    this.clearTimers();
    this.clearWorldPeers();
    this.closeSocketGracefully();
  }
}
