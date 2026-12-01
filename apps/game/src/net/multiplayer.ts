import { Client, type Room } from 'colyseus.js';
import { MSG, ROOMS, type ClientChatMsg, type ServerChatMsg, type ServerSystemMsg } from '@energia/shared';
import type { CharacterAppearance, Direction, RegionId } from '@energia/shared';
import { gameApi } from '../core/gameApi';
import { MP_URL } from '../core/config';

/**
 * Cliente multiplayer (Colyseus). O servidor é autoritativo para posição/colisão e moderação.
 * A interface consome eventos daqui; o mundo recebe jogadores remotos via `gameApi.world.remote`.
 */

export type MultiplayerStatus = 'idle' | 'connecting' | 'online' | 'offline';

export interface MultiplayerState {
  status: MultiplayerStatus;
  detail: string;
  roomId: string | null;
  online: number;
}

export interface ConnectOptions {
  token: string;
  region: RegionId;
  spawn: string;
  appearance: CharacterAppearance;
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

class MultiplayerClient {
  private client: Client | null = null;
  private room: Room | null = null;
  private seq = 0;
  private lastMoveAt = 0;
  private manualClose = false;
  private reconnectAttempts = 0;
  private connectOptions: ConnectOptions | null = null;
  private current: MultiplayerState = { status: 'idle', detail: 'Não conectado.', roomId: null, online: 0 };
  private chatListeners = new Set<ChatListener>();
  private systemListeners = new Set<SystemListener>();
  private statusListeners = new Set<StatusListener>();
  private historyListeners = new Set<HistoryListener>();
  private known = new Map<string, { nickname: string; appearance: string }>();

  get state(): MultiplayerState {
    return this.current;
  }

  get active(): boolean {
    return this.current.status === 'online' && !!this.room;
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

  async connect(opts: ConnectOptions): Promise<void> {
    this.manualClose = false;
    this.connectOptions = opts;
    this.disconnect(false);
    this.manualClose = false;
    this.setStatus('connecting', 'Conectando à sala da região…', { online: 0, roomId: null });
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
      });
      room.send(MSG.appearance, { appearance: opts.appearance });
      this.bind(room);
      this.reconcile(room.state as MpState);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const friendly = /token|auth|401|4401/i.test(message)
        ? 'Sessão do multiplayer inválida. Entre novamente para conversar.'
        : 'Multiplayer indisponível no momento. Você pode continuar jogando sozinho.';
      this.setStatus('offline', friendly, { roomId: null, online: 0 });
      this.room = null;
    }
  }

  private bind(room: Room) {
    room.onMessage<ServerChatMsg>(MSG.chat, (msg) => {
      for (const fn of this.chatListeners) fn(msg);
    });
    room.onMessage<ServerChatMsg[]>(MSG.chatHistory, (msgs) => {
      if (Array.isArray(msgs)) for (const fn of this.historyListeners) fn(msgs);
    });
    room.onMessage<ServerSystemMsg>(MSG.system, (msg) => {
      for (const fn of this.systemListeners) fn(msg);
    });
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

  sendMove(x: number, y: number, dir: Direction, moving: boolean) {
    if (!this.room || this.current.status !== 'online') return;
    const now = performance.now();
    if (now - this.lastMoveAt < 50) return;
    this.lastMoveAt = now;
    this.room.send(MSG.move, { x, y, dir, moving, seq: ++this.seq });
  }

  sendChat(text: string, channel: ClientChatMsg['channel'] = 'sala'): boolean {
    const clean = text.trim();
    if (!this.room || this.current.status !== 'online' || !clean) return false;
    this.room.send(MSG.chat, { channel, text: clean } satisfies ClientChatMsg);
    return true;
  }

  sendAppearance(appearance: CharacterAppearance) {
    if (this.room && this.current.status === 'online') this.room.send(MSG.appearance, { appearance });
  }

  disconnect(notify = true) {
    this.manualClose = true;
    this.connectOptions = null;
    this.clearRemotes();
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
