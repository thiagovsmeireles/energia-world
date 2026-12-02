import { Client, type Room } from 'colyseus.js';
import { MSG, ROOMS, type ClientChatMsg, type ServerChatMsg, type ServerSystemMsg } from '@energia/shared';
import type { CharacterAppearance, Direction, RegionId } from '@energia/shared';
import { gameApi } from '../core/gameApi';
import { CF_MP_URL, MP_URL, USE_CF_MULTIPLAYER, USE_P2P_MULTIPLAYER } from '../core/config';
import type { RemoteVehicleState } from '../world/RemotePlayers';
import { CfWebsocketSession, type CfTournamentBoard, type CfTournamentEntry } from './cfMultiplayer';
import {
  DEFAULT_P2P_ROOM,
  P2pSession,
  buildInviteUrl,
  normalizeRoomCode,
  readRoomCodeFromUrl,
  updateBrowserRoomUrl,
} from './p2pMultiplayer';

/**
 * Cliente multiplayer unificado:
 * - Com Cloudflare Worker configurado (VITE_CF_MP_URL ou ?cf=/ws=), usa WebSocket + Durable Objects.
 * - No GitHub Pages sem Worker configurado (ou com ?p2p=1), usa WebRTC P2P via Trystero/Nostr.
 * - Com servidor dedicado (?mp= ou servidor local), usa sala autoritativa Colyseus.
 */

export type MultiplayerStatus = 'idle' | 'connecting' | 'online' | 'offline';
export type MultiplayerMode = 'colyseus' | 'cloudflare' | 'p2p';

export interface MultiplayerState {
  status: MultiplayerStatus;
  detail: string;
  roomId: string | null;
  online: number;
  mode?: MultiplayerMode;
  roomCode?: string | null;
  totalInRoom?: number;
}

export interface ConnectOptions {
  token: string;
  region: RegionId;
  spawn: string;
  appearance: CharacterAppearance;
  nickname?: string;
  userId?: string;
  x?: number;
  y?: number;
  roomCode?: string;
}

interface MpPlayer {
  sessionId: string;
  userId: string;
  nickname: string;
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
  appearance: string;
}

interface MpPlayers {
  forEach(cb: (p: MpPlayer, key: string) => void): void;
}

interface MpState {
  region?: string;
  players?: MpPlayers;
}

type ChatListener = (msg: ServerChatMsg) => void;
type SystemListener = (msg: ServerSystemMsg) => void;
type StatusListener = (state: MultiplayerState) => void;
type HistoryListener = (msgs: ServerChatMsg[]) => void;
type TournamentListener = (board: CfTournamentBoard) => void;

const LOCAL_TOURNAMENT_KEY = 'energia.tournaments.v1';

function loadLocalBoards(): Record<string, CfTournamentEntry[]> {
  try {
    const raw = window.localStorage?.getItem(LOCAL_TOURNAMENT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CfTournamentEntry[]>) : {};
  } catch {
    return {};
  }
}

function saveLocalBoards(boards: Record<string, CfTournamentEntry[]>) {
  try {
    window.localStorage?.setItem(LOCAL_TOURNAMENT_KEY, JSON.stringify(boards));
  } catch {
    /* ignore */
  }
}

class MultiplayerClient {
  private client: Client | null = null;
  private room: Room | null = null;
  private cf: CfWebsocketSession | null = null;
  private p2p: P2pSession | null = null;
  private requestedRoom: string | null = null;
  private seq = 0;
  private lastMoveAt = 0;
  private manualClose = false;
  private reconnectAttempts = 0;
  private connectOptions: ConnectOptions | null = null;
  private current: MultiplayerState = {
    status: 'idle',
    detail: 'Não conectado.',
    roomId: null,
    online: 0,
    mode: USE_CF_MULTIPLAYER ? 'cloudflare' : USE_P2P_MULTIPLAYER ? 'p2p' : 'colyseus',
    roomCode: USE_CF_MULTIPLAYER || USE_P2P_MULTIPLAYER ? readRoomCodeFromUrl() : null,
    totalInRoom: 0,
  };
  private chatListeners = new Set<ChatListener>();
  private systemListeners = new Set<SystemListener>();
  private statusListeners = new Set<StatusListener>();
  private historyListeners = new Set<HistoryListener>();
  private tournamentListeners = new Set<TournamentListener>();
  private tournamentBoards = new Map<string, CfTournamentEntry[]>();
  private known = new Map<string, { nickname: string; appearance: string }>();

  get state(): MultiplayerState {
    return this.current;
  }

  get active(): boolean {
    return this.current.status === 'online' && (!!this.room || !!this.cf || !!this.p2p);
  }

  onChat(fn: ChatListener): () => void {
    this.chatListeners.add(fn);
    return () => this.chatListeners.delete(fn);
  }

  onSystem(fn: SystemListener): () => void {
    this.systemListeners.add(fn);
    return () => this.systemListeners.delete(fn);
  }

  onStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    fn(this.current);
    return () => this.statusListeners.delete(fn);
  }

  onHistory(fn: HistoryListener): () => void {
    this.historyListeners.add(fn);
    return () => this.historyListeners.delete(fn);
  }

  onTournamentBoard(fn: TournamentListener): () => void {
    this.tournamentListeners.add(fn);
    return () => this.tournamentListeners.delete(fn);
  }

  getTournamentEntries(windowKey: string): CfTournamentEntry[] {
    const mem = this.tournamentBoards.get(windowKey);
    if (mem) return mem;
    const local = loadLocalBoards()[windowKey] ?? [];
    this.tournamentBoards.set(windowKey, local);
    return local;
  }

  requestTournamentBoard(windowKey: string) {
    this.cf?.requestTournamentBoard(windowKey);
  }

  submitTournamentScore(payload: {
    windowKey: string;
    gameId: 'estruturas' | 'manutencao' | 'corrida';
    score: number;
    timeMs: number;
    official: boolean;
    nickname?: string;
  }) {
    const nickname = (payload.nickname || this.connectOptions?.nickname || 'Visitante').trim().slice(0, 24);
    const playerId = this.connectOptions?.userId || `local-${nickname.toLowerCase()}`;
    const localBoards = loadLocalBoards();
    const list = [...(localBoards[payload.windowKey] ?? this.tournamentBoards.get(payload.windowKey) ?? [])];
    const nextEntry: CfTournamentEntry = {
      playerId,
      nickname,
      gameId: payload.gameId,
      windowKey: payload.windowKey,
      score: Math.round(payload.score),
      timeMs: Math.round(payload.timeMs),
      official: payload.official,
      updatedAt: Date.now(),
    };
    const idx = list.findIndex((e) => e.gameId === payload.gameId && e.playerId === playerId);
    if (idx >= 0) {
      const cur = list[idx]!;
      if (nextEntry.score > cur.score || (nextEntry.score === cur.score && nextEntry.timeMs < cur.timeMs)) {
        list[idx] = nextEntry;
      }
    } else {
      list.push(nextEntry);
    }
    list.sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);
    localBoards[payload.windowKey] = list;
    saveLocalBoards(localBoards);
    this.tournamentBoards.set(payload.windowKey, list);
    for (const fn of this.tournamentListeners) fn({ windowKey: payload.windowKey, entries: list });
    this.cf?.submitTournamentScore({
      windowKey: payload.windowKey,
      gameId: payload.gameId,
      score: nextEntry.score,
      timeMs: nextEntry.timeMs,
      official: payload.official,
    });
  }

  private setStatus(status: MultiplayerStatus, detail: string, extra: Partial<MultiplayerState> = {}) {
    this.current = { ...this.current, ...extra, status, detail };
    for (const fn of this.statusListeners) {
      try {
        fn(this.current);
      } catch {
        /* ouvinte com erro não derruba a conexão */
      }
    }
  }

  private emitChat(msg: ServerChatMsg) {
    for (const fn of this.chatListeners) fn(msg);
  }

  private emitSystem(msg: ServerSystemMsg) {
    for (const fn of this.systemListeners) fn(msg);
  }

  async connect(opts: ConnectOptions): Promise<void> {
    this.manualClose = false;
    this.connectOptions = opts;

    if (USE_CF_MULTIPLAYER && CF_MP_URL) {
      await this.connectCloudflare(opts);
      return;
    }

    if (USE_P2P_MULTIPLAYER) {
      await this.connectP2p(opts);
      return;
    }

    this.disconnect(false);
    this.manualClose = false;
    this.setStatus('connecting', 'Conectando à sala da região…', { online: 0, roomId: null, mode: 'colyseus', roomCode: null });
    try {
      this.client ??= new Client(MP_URL);
      const room = await this.client.joinOrCreate(ROOMS.region, {
        token: opts.token,
        region: opts.region,
        spawn: opts.spawn,
      });
      if (this.manualClose) {
        room.leave();
        return;
      }
      this.room = room;
      this.reconnectAttempts = 0;
      this.known.clear();
      this.setStatus('online', 'Conectado. Outros jogadores podem conversar com você.', {
        roomId: room.roomId,
        online: 0,
        mode: 'colyseus',
        roomCode: null,
      });
      room.send(MSG.appearance, { appearance: opts.appearance });
      this.bind(room);
      this.reconcile(room.state as MpState);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const friendly = /token|auth|401|4401/i.test(message)
        ? 'Sessão do multiplayer inválida. Entre novamente para conversar.'
        : 'Multiplayer indisponível no momento. Você pode continuar jogando sozinho.';
      this.setStatus('offline', friendly, { roomId: null, online: 0, mode: 'colyseus' });
      this.room = null;
    }
  }

  private async connectCloudflare(opts: ConnectOptions): Promise<void> {
    const roomCode = normalizeRoomCode(opts.roomCode ?? this.requestedRoom ?? readRoomCodeFromUrl());
    this.requestedRoom = roomCode;
    updateBrowserRoomUrl(roomCode);

    const worldPlayer = gameApi.getWorld()?.player();
    const x = opts.x ?? worldPlayer?.x ?? 160;
    const y = opts.y ?? worldPlayer?.y ?? 600;
    const dir = worldPlayer?.dir ?? 'down';
    const nickname = (opts.nickname || 'Colega').trim().slice(0, 24);

    if (this.cf && this.cf.roomCode === roomCode) {
      this.cf.setNickname(nickname);
      this.cf.setAppearance(opts.appearance);
      this.cf.setRegion(opts.region, { x, y, dir });
      if (this.cf.active) {
        this.setStatus('online', `Online via WebSocket (Cloudflare) na sala "${roomCode}".`, {
          mode: 'cloudflare',
          roomId: roomCode,
          roomCode,
          online: this.cf.regionPeerCount,
          totalInRoom: this.cf.peerCount,
        });
      }
      return;
    }

    if (this.cf) {
      this.cf.destroy();
      this.cf = null;
    }
    if (this.p2p) {
      await this.p2p.destroy();
      this.p2p = null;
    }

    this.setStatus('connecting', `Conectando via WebSocket à sala "${roomCode}"…`, {
      mode: 'cloudflare',
      roomId: roomCode,
      roomCode,
      online: 0,
      totalInRoom: 0,
    });

    this.cf = new CfWebsocketSession(
      CF_MP_URL,
      roomCode,
      {
        nickname,
        appearance: opts.appearance,
        region: opts.region,
        x,
        y,
        dir,
        moving: false,
      },
      {
        localUserId: opts.userId,
        getWorld: () => gameApi.getWorld(),
        onChat: (msg) => this.emitChat(msg),
        onHistory: (msgs) => {
          for (const fn of this.historyListeners) fn(msgs);
        },
        onSystem: (msg) => this.emitSystem(msg),
        onCounts: ({ regionOnline, totalInRoom }) => {
          if (this.current.mode !== 'cloudflare') return;
          this.current = { ...this.current, online: regionOnline, totalInRoom };
          for (const fn of this.statusListeners) fn(this.current);
        },
        onTournamentBoard: ({ windowKey, entries }) => {
          this.tournamentBoards.set(windowKey, entries);
          const localBoards = loadLocalBoards();
          localBoards[windowKey] = entries;
          saveLocalBoards(localBoards);
          for (const fn of this.tournamentListeners) fn({ windowKey, entries });
        },
        onConnected: () => {
          if (!this.cf || this.cf.roomCode !== roomCode) return;
          this.setStatus('online', `Online via WebSocket (Cloudflare) na sala "${roomCode}".`, {
            mode: 'cloudflare',
            roomId: roomCode,
            roomCode,
            online: this.cf.regionPeerCount,
            totalInRoom: this.cf.peerCount,
          });
        },
        onDisconnected: (reason, willRetry) => {
          if (this.current.mode !== 'cloudflare') return;
          this.setStatus(willRetry ? 'connecting' : 'offline', reason, {
            mode: 'cloudflare',
            roomId: roomCode,
            roomCode,
            online: 0,
            totalInRoom: 0,
          });
        },
      },
    );
  }

  private async connectP2p(opts: ConnectOptions): Promise<void> {
    const roomCode = normalizeRoomCode(opts.roomCode ?? this.requestedRoom ?? readRoomCodeFromUrl());
    this.requestedRoom = roomCode;
    updateBrowserRoomUrl(roomCode);

    const worldPlayer = gameApi.getWorld()?.player();
    const x = opts.x ?? worldPlayer?.x ?? 160;
    const y = opts.y ?? worldPlayer?.y ?? 600;
    const dir = worldPlayer?.dir ?? 'down';
    const nickname = (opts.nickname || 'Colega').trim().slice(0, 24);

    // Se já estamos na mesma sala P2P, apenas atualiza região/aparência sem derrubar os peers WebRTC.
    if (this.p2p && this.p2p.roomCode === roomCode) {
      this.p2p.setNickname(nickname);
      this.p2p.setAppearance(opts.appearance);
      this.p2p.setRegion(opts.region, { x, y, dir });
      this.setStatus('online', `Online P2P na sala "${roomCode}".`, {
        mode: 'p2p',
        roomId: roomCode,
        roomCode,
        online: this.p2p.regionPeerCount,
        totalInRoom: this.p2p.peerCount,
      });
      return;
    }

    if (this.p2p) {
      await this.p2p.destroy();
      this.p2p = null;
    }

    this.setStatus('connecting', `Conectando à sala "${roomCode}" via WebRTC…`, {
      mode: 'p2p',
      roomId: roomCode,
      roomCode,
      online: 0,
      totalInRoom: 0,
    });

    try {
      this.p2p = new P2pSession(
        roomCode,
        {
          nickname,
          appearance: opts.appearance,
          region: opts.region,
          x,
          y,
          dir,
          moving: false,
        },
        {
          getWorld: () => gameApi.getWorld(),
          onChat: (msg) => this.emitChat(msg),
          onSystem: (msg) => this.emitSystem(msg),
          onCounts: ({ regionOnline, totalInRoom }) => {
            if (this.current.mode !== 'p2p') return;
            this.current = { ...this.current, online: regionOnline, totalInRoom };
            for (const fn of this.statusListeners) fn(this.current);
          },
          onReady: () => {
            if (!this.p2p || this.p2p.roomCode !== roomCode) return;
            this.setStatus('online', `Online P2P na sala "${roomCode}". Compartilhe o link para jogar junto.`, {
              mode: 'p2p',
              roomId: roomCode,
              roomCode,
              online: this.p2p.regionPeerCount,
              totalInRoom: this.p2p.peerCount,
            });
          },
          onError: (msg) => {
            this.emitSystem({ kind: 'aviso', text: msg });
          },
        },
      );
      this.setStatus('online', `Online P2P na sala "${roomCode}". Compartilhe o link para jogar junto.`, {
        mode: 'p2p',
        roomId: roomCode,
        roomCode,
        online: 0,
        totalInRoom: 0,
      });
    } catch {
      this.setStatus('offline', 'Navegador sem suporte WebRTC ou bloqueio de rede.', {
        mode: 'p2p',
        roomId: null,
        roomCode,
        online: 0,
        totalInRoom: 0,
      });
      this.p2p = null;
    }
  }

  async switchRoom(nextCode: string): Promise<void> {
    const code = normalizeRoomCode(nextCode);
    this.requestedRoom = code;
    updateBrowserRoomUrl(code);
    if (!this.connectOptions) {
      this.setStatus(this.current.status, `Sala selecionada: "${code}".`, { roomCode: code, roomId: code });
      return;
    }
    this.emitSystem({ kind: 'info', text: `Trocando para a sala "${code}"…` });
    await this.connect({ ...this.connectOptions, roomCode: code });
  }

  inviteUrl(): string | null {
    if (!USE_CF_MULTIPLAYER && !USE_P2P_MULTIPLAYER && this.current.mode !== 'cloudflare' && this.current.mode !== 'p2p') {
      return null;
    }
    return buildInviteUrl(this.current.roomCode ?? this.requestedRoom ?? DEFAULT_P2P_ROOM);
  }

  private bind(room: Room) {
    room.onMessage<ServerChatMsg>(MSG.chat, (msg) => this.emitChat(msg));
    room.onMessage<ServerChatMsg[]>(MSG.chatHistory, (msgs) => {
      if (Array.isArray(msgs)) for (const fn of this.historyListeners) fn(msgs);
    });
    room.onMessage<ServerSystemMsg>(MSG.system, (msg) => this.emitSystem(msg));
    room.onStateChange((state) => this.reconcile(state as MpState));
    room.onLeave((code) => {
      const wasManual = this.manualClose;
      this.room = null;
      this.clearRemotes();
      if (wasManual) {
        this.setStatus('idle', 'Chat desconectado.', { roomId: null, online: 0 });
        return;
      }
      this.setStatus('offline', code === 1000 ? 'Conexão encerrada.' : 'Conexão com o multiplayer caiu.', {
        roomId: null,
        online: 0,
      });
      if (this.reconnectAttempts < 1 && this.connectOptions) {
        this.reconnectAttempts++;
        setTimeout(() => {
          if (this.connectOptions && !this.manualClose) void this.connect(this.connectOptions);
        }, 3500);
      }
    });
  }

  private reconcile(state: MpState) {
    const world = gameApi.getWorld();
    const players = state?.players;
    if (!world || !players) return;
    const seen = new Set<string>();
    let online = 0;
    players.forEach((p, key) => {
      const id = p.sessionId || key;
      if (!id || id === this.room?.sessionId) return;
      seen.add(id);
      online++;
      const appearance = parseAppearance(p.appearance);
      const prev = this.known.get(id);
      if (!prev) {
        world.remote.add({ id, nickname: p.nickname || 'Jogador', appearance, x: p.x, y: p.y, dir: p.dir });
        this.known.set(id, { nickname: p.nickname, appearance: p.appearance });
      } else {
        world.remote.move(id, p.x, p.y, p.dir, p.moving);
        if (prev.nickname !== p.nickname || prev.appearance !== p.appearance) {
          world.remote.remove(id);
          world.remote.add({ id, nickname: p.nickname || 'Jogador', appearance, x: p.x, y: p.y, dir: p.dir });
          this.known.set(id, { nickname: p.nickname, appearance: p.appearance });
        }
      }
    });
    for (const id of [...this.known.keys()]) {
      if (!seen.has(id)) {
        world.remote.remove(id);
        this.known.delete(id);
      }
    }
    if (this.current.status === 'online' && this.current.online !== online) {
      this.current = { ...this.current, online };
      for (const fn of this.statusListeners) fn(this.current);
    }
  }

  private clearRemotes() {
    gameApi.getWorld()?.remote.clear();
    this.known.clear();
  }

  sendMove(x: number, y: number, dir: Direction, moving: boolean, vehicle: RemoteVehicleState | null = null) {
    if (this.cf && this.current.status === 'online') {
      this.cf.sendMove(x, y, dir, moving, vehicle);
      return;
    }
    if (this.p2p && this.current.status === 'online') {
      this.p2p.sendMove(x, y, dir, moving);
      return;
    }
    if (!this.room || this.current.status !== 'online') return;
    const now = performance.now();
    if (now - this.lastMoveAt < 50) return;
    this.lastMoveAt = now;
    this.room.send(MSG.move, { x, y, dir, moving, seq: ++this.seq });
  }

  sendChat(text: string, channel: ClientChatMsg['channel'] = 'sala'): boolean {
    const clean = text.trim();
    if (!clean || this.current.status !== 'online') return false;
    if (this.cf) return this.cf.sendChat(clean, channel);
    if (this.p2p) return this.p2p.sendChat(clean, channel);
    if (!this.room) return false;
    this.room.send(MSG.chat, { channel, text: clean } satisfies ClientChatMsg);
    return true;
  }

  sendAppearance(appearance: CharacterAppearance) {
    if (this.cf) {
      this.cf.setAppearance(appearance);
      return;
    }
    if (this.p2p) {
      this.p2p.setAppearance(appearance);
      return;
    }
    if (this.room && this.current.status === 'online') this.room.send(MSG.appearance, { appearance });
  }

  disconnect(notify = true) {
    this.manualClose = true;
    this.connectOptions = null;
    this.clearRemotes();
    if (this.cf) {
      this.cf.destroy();
      this.cf = null;
    }
    if (this.p2p) {
      const p2p = this.p2p;
      this.p2p = null;
      void p2p.destroy();
    }
    const room = this.room;
    this.room = null;
    if (room) {
      try {
        room.leave();
      } catch {
        /* já encerrada */
      }
    }
    if (notify) this.setStatus('idle', 'Chat desconectado.', { roomId: null, online: 0 });
  }
}

function parseAppearance(raw: string): CharacterAppearance {
  try {
    const parsed = JSON.parse(raw) as CharacterAppearance;
    return parsed && typeof parsed === 'object' ? parsed : ({} as CharacterAppearance);
  } catch {
    return {} as CharacterAppearance;
  }
}

export const multiplayer = new MultiplayerClient();
