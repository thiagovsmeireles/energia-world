import { joinRoom } from 'trystero';
import { sanitizeAppearance } from '@energia/game-core';
import type { CharacterAppearance, ClientChatMsg, Direction, RegionId, ServerChatMsg, ServerSystemMsg } from '@energia/shared';
import type { WorldController } from '../core/gameApi';

export const DEFAULT_P2P_ROOM = 'vila-publica';
export const P2P_APP_ID = 'energia-world-p2p-v1';

export type P2pProfilePacket = {
  nickname: string;
  appearanceJson: string;
  region: string;
  x: number;
  y: number;
  dir: string;
  moving: boolean;
};

export type P2pMovePacket = {
  x: number;
  y: number;
  dir: string;
  moving: boolean;
  region: string;
};

export type P2pChatPacket = {
  channel: string;
  fromName: string;
  text: string;
  at: number;
  region: string;
};

export interface P2pPeerState {
  peerId: string;
  nickname: string;
  appearanceJson: string;
  appearance: CharacterAppearance;
  region: RegionId;
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
  renderedInWorld: boolean;
}

export interface P2pActionChannel<T> {
  send: (data: T, options?: { target?: string | string[] | null }) => Promise<void>;
  onMessage: (handler: (data: T, context: { peerId: string }) => unknown) => () => void;
}

export interface P2pRoomAdapter {
  ready?: Promise<void>;
  makeAction<T>(namespace: string): P2pActionChannel<T>;
  onPeerJoin(handler: (ctx: { peerId: string }) => unknown): () => void;
  onPeerLeave(handler: (ctx: { peerId: string }) => unknown): () => void;
  onError?: (handler: (err: { code: string; message: string }) => unknown) => () => void;
  leave(): Promise<void>;
}

export type P2pJoinRoomFn = (config: { appId: string }, roomId: string) => P2pRoomAdapter;

export interface P2pSessionHooks {
  onChat: (msg: ServerChatMsg) => void;
  onSystem: (msg: ServerSystemMsg) => void;
  onCounts: (counts: { regionOnline: number; totalInRoom: number }) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
  joinRoomFn?: P2pJoinRoomFn;
  getWorld: () => WorldController | null;
}

export interface P2pLocalState {
  nickname: string;
  appearance: CharacterAppearance;
  region: RegionId;
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
}

const VALID_REGIONS: RegionId[] = ['vila', 'rede', 'campo', 'subestacao', 'cidade'];
const VALID_DIRS: Direction[] = ['down', 'left', 'right', 'up'];

export function normalizeRoomCode(raw: string | null | undefined): string {
  const clean = (raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return clean || DEFAULT_P2P_ROOM;
}

export function readRoomCodeFromUrl(search?: string): string {
  try {
    const rawSearch = search ?? (typeof window !== 'undefined' ? window.location.search : '');
    const sp = new URLSearchParams(rawSearch);
    const val = sp.get('sala') ?? sp.get('room');
    return normalizeRoomCode(val);
  } catch {
    return DEFAULT_P2P_ROOM;
  }
}

export function buildInviteUrl(roomCode: string, href?: string): string {
  const code = normalizeRoomCode(roomCode);
  const base = href ?? (typeof window !== 'undefined' ? window.location.href : 'https://thiagovsmeireles.github.io/energia-world/');
  try {
    const u = new URL(base);
    u.searchParams.delete('sandbox');
    u.searchParams.delete('test');
    u.searchParams.delete('room');
    u.searchParams.set('sala', code);
    return u.toString();
  } catch {
    return `https://thiagovsmeireles.github.io/energia-world/?sala=${encodeURIComponent(code)}`;
  }
}

export function updateBrowserRoomUrl(roomCode: string): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const code = normalizeRoomCode(roomCode);
    const u = new URL(window.location.href);
    if (u.searchParams.get('sala') === code) return;
    u.searchParams.set('sala', code);
    window.history.replaceState(null, '', u.toString());
  } catch {
    /* ambiente sem history API */
  }
}

function asRegion(r: string): RegionId {
  return VALID_REGIONS.includes(r as RegionId) ? (r as RegionId) : 'vila';
}

function asDir(d: string): Direction {
  return VALID_DIRS.includes(d as Direction) ? (d as Direction) : 'down';
}

function parseAppearance(raw: string): CharacterAppearance {
  try {
    return sanitizeAppearance(JSON.parse(raw) as Partial<CharacterAppearance>);
  } catch {
    return sanitizeAppearance(undefined);
  }
}

function sanitizeChatText(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 240);
}

/**
 * Sessão WebRTC P2P sem servidor próprio (via Trystero/Nostr relays).
 * Sincroniza movimento, aparência, fala no mundo e chat por sala (`?sala=...`).
 */
export class P2pSession {
  readonly roomCode: string;
  private room: P2pRoomAdapter;
  private profileAction: P2pActionChannel<P2pProfilePacket>;
  private moveAction: P2pActionChannel<P2pMovePacket>;
  private chatAction: P2pActionChannel<P2pChatPacket>;
  private peers = new Map<string, P2pPeerState>();
  private unsubs: (() => void)[] = [];
  private local: P2pLocalState;
  private closed = false;
  private lastMoveSent = 0;
  private chatSeq = 0;

  constructor(roomCode: string, initial: P2pLocalState, private hooks: P2pSessionHooks) {
    this.roomCode = normalizeRoomCode(roomCode);
    this.local = {
      ...initial,
      appearance: sanitizeAppearance(initial.appearance),
    };

    const joinFn: P2pJoinRoomFn =
      hooks.joinRoomFn ?? ((cfg, id) => joinRoom(cfg, id) as unknown as P2pRoomAdapter);
    this.room = joinFn({ appId: P2P_APP_ID }, this.roomCode);

    this.profileAction = this.room.makeAction<P2pProfilePacket>('profile');
    this.moveAction = this.room.makeAction<P2pMovePacket>('move');
    this.chatAction = this.room.makeAction<P2pChatPacket>('chat');

    this.unsubs.push(
      this.room.onPeerJoin(({ peerId }) => {
        if (this.closed) return;
        void this.sendProfile(peerId);
        this.emitCounts();
      }),
      this.room.onPeerLeave(({ peerId }) => {
        if (this.closed) return;
        const prev = this.peers.get(peerId);
        this.peers.delete(peerId);
        this.world()?.remote.remove(peerId);
        if (prev?.nickname) {
          this.hooks.onSystem({ kind: 'info', text: `${prev.nickname} saiu da sala.` });
        }
        this.emitCounts();
      }),
      this.profileAction.onMessage((pkt, { peerId }) => {
        if (this.closed) return;
        this.handleProfile(peerId, pkt);
      }),
      this.moveAction.onMessage((pkt, { peerId }) => {
        if (this.closed) return;
        this.handleMove(peerId, pkt);
      }),
      this.chatAction.onMessage((pkt, { peerId }) => {
        if (this.closed) return;
        this.handleChat(peerId, pkt);
      }),
    );

    if (this.room.onError) {
      this.unsubs.push(
        this.room.onError((err) => {
          if (this.closed) return;
          if (err.code === 'relay-failed') {
            this.hooks.onError?.('Sem conexão com os relays públicos no momento.');
          }
        }),
      );
    }

    if (this.room.ready) {
      void this.room.ready.then(() => {
        if (!this.closed) {
          this.hooks.onReady?.();
          void this.sendProfile();
        }
      });
    } else {
      this.hooks.onReady?.();
      void this.sendProfile();
    }
  }

  private world(): WorldController | null {
    return this.hooks.getWorld();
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

  private emitCounts() {
    this.hooks.onCounts({
      regionOnline: this.regionPeerCount,
      totalInRoom: this.peers.size,
    });
  }

  private buildProfilePacket(): P2pProfilePacket {
    return {
      nickname: this.local.nickname,
      appearanceJson: JSON.stringify(this.local.appearance),
      region: this.local.region,
      x: Math.round(this.local.x),
      y: Math.round(this.local.y),
      dir: this.local.dir,
      moving: this.local.moving,
    };
  }

  private async sendProfile(targetPeerId?: string) {
    if (this.closed) return;
    try {
      await this.profileAction.send(this.buildProfilePacket(), targetPeerId ? { target: targetPeerId } : undefined);
    } catch {
      /* peer desconectado durante envio */
    }
  }

  private handleProfile(peerId: string, pkt: P2pProfilePacket) {
    const isNew = !this.peers.has(peerId);
    const region = asRegion(pkt.region);
    const appearance = parseAppearance(pkt.appearanceJson);
    const prev = this.peers.get(peerId);
    const nickname = (pkt.nickname || 'Colega').trim().slice(0, 24);
    const appearanceJson = JSON.stringify(appearance);

    const state: P2pPeerState = {
      peerId,
      nickname,
      appearanceJson,
      appearance,
      region,
      x: Number.isFinite(pkt.x) ? pkt.x : 160,
      y: Number.isFinite(pkt.y) ? pkt.y : 600,
      dir: asDir(pkt.dir),
      moving: Boolean(pkt.moving),
      renderedInWorld: prev?.renderedInWorld ?? false,
    };
    this.peers.set(peerId, state);

    if (isNew) {
      this.hooks.onSystem({ kind: 'info', text: `${nickname} entrou na sala.` });
    }
    this.syncPeerInWorld(state, prev);
    this.emitCounts();
  }

  private handleMove(peerId: string, pkt: P2pMovePacket) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    const prevRegion = peer.region;
    peer.region = asRegion(pkt.region);
    peer.x = Number.isFinite(pkt.x) ? pkt.x : peer.x;
    peer.y = Number.isFinite(pkt.y) ? pkt.y : peer.y;
    peer.dir = asDir(pkt.dir);
    peer.moving = Boolean(pkt.moving);

    if (peer.region === this.local.region) {
      if (!peer.renderedInWorld) {
        this.world()?.remote.add({
          id: peer.peerId,
          nickname: peer.nickname,
          appearance: peer.appearance,
          x: peer.x,
          y: peer.y,
          dir: peer.dir,
        });
        peer.renderedInWorld = true;
      } else {
        this.world()?.remote.move(peer.peerId, peer.x, peer.y, peer.dir, peer.moving);
      }
    } else if (peer.renderedInWorld) {
      this.world()?.remote.remove(peer.peerId);
      peer.renderedInWorld = false;
    }

    if (prevRegion !== peer.region) {
      this.emitCounts();
    }
  }

  private handleChat(peerId: string, pkt: P2pChatPacket) {
    const text = sanitizeChatText(pkt.text);
    if (!text) return;
    const peer = this.peers.get(peerId);
    const channel: ServerChatMsg['channel'] = pkt.channel === 'global' ? 'global' : 'sala';
    const region = asRegion(pkt.region);
    if (channel === 'sala' && region !== this.local.region) return;

    const fromName = (peer?.nickname || pkt.fromName || 'Colega').slice(0, 24);
    const at = Number.isFinite(pkt.at) ? pkt.at : Date.now();
    this.hooks.onChat({
      id: `p2p-${at}-${++this.chatSeq}`,
      from: peerId,
      fromName,
      channel,
      text,
      at,
    });
    if (region === this.local.region) {
      this.world()?.remote.say(peerId, text, 4200);
    }
  }

  private syncPeerInWorld(peer: P2pPeerState, prev?: P2pPeerState) {
    const world = this.world();
    if (!world) {
      peer.renderedInWorld = false;
      return;
    }
    if (peer.region !== this.local.region) {
      if (peer.renderedInWorld) {
        world.remote.remove(peer.peerId);
        peer.renderedInWorld = false;
      }
      return;
    }
    if (!peer.renderedInWorld || prev?.nickname !== peer.nickname || prev?.appearanceJson !== peer.appearanceJson) {
      world.remote.add({
        id: peer.peerId,
        nickname: peer.nickname,
        appearance: peer.appearance,
        x: peer.x,
        y: peer.y,
        dir: peer.dir,
      });
      peer.renderedInWorld = true;
    } else {
      world.remote.move(peer.peerId, peer.x, peer.y, peer.dir, peer.moving);
    }
  }

  /** Reconcilia todos os peers visíveis ao mudar de região ou recarregar o mapa. */
  reconcileWorld() {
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
    void this.sendProfile();
  }

  setAppearance(appearance: CharacterAppearance) {
    this.local.appearance = sanitizeAppearance(appearance);
    void this.sendProfile();
  }

  setNickname(nickname: string) {
    const clean = nickname.trim().slice(0, 24);
    if (!clean) return;
    this.local.nickname = clean;
    void this.sendProfile();
  }

  sendMove(x: number, y: number, dir: Direction, moving: boolean) {
    this.local.x = x;
    this.local.y = y;
    this.local.dir = dir;
    this.local.moving = moving;
    if (this.closed) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastMoveSent < 65) return;
    this.lastMoveSent = now;
    void this.moveAction.send({
      x: Math.round(x),
      y: Math.round(y),
      dir,
      moving,
      region: this.local.region,
    }).catch(() => undefined);
  }

  sendChat(text: string, channel: ClientChatMsg['channel'] = 'sala'): boolean {
    const clean = sanitizeChatText(text);
    if (!clean || this.closed) return false;
    const at = Date.now();
    const packet: P2pChatPacket = {
      channel: channel === 'global' ? 'global' : 'sala',
      fromName: this.local.nickname,
      text: clean,
      at,
      region: this.local.region,
    };
    void this.chatAction.send(packet).catch(() => undefined);
    this.hooks.onChat({
      id: `p2p-self-${at}-${++this.chatSeq}`,
      from: 'self',
      fromName: this.local.nickname,
      channel: packet.channel as ServerChatMsg['channel'],
      text: clean,
      at,
    });
    this.world()?.say('player', clean, 4200);
    return true;
  }

  async destroy() {
    if (this.closed) return;
    this.closed = true;
    for (const u of this.unsubs) {
      try { u(); } catch { /* ignore */ }
    }
    this.unsubs = [];
    this.world()?.remote.clear();
    this.peers.clear();
    try {
      await this.room.leave();
    } catch {
      /* sala já encerrada */
    }
  }
}
