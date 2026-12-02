import {
  MAX_CHAT_LEN,
  MAX_HISTORY,
  isValidDirection,
  isValidRegion,
  sanitizeNickname,
  type CfDirection,
  type CfRegionId,
  type CfTournamentGameId,
  type ChatMessageSnapshot,
  type ClientPacket,
  type RemotePlayerSnapshot,
  type RemoteVehicleSnapshot,
  type ServerPacket,
  type TournamentEntrySnapshot,
} from './protocol';

export interface SocketAttachment {
  id: string;
  clientId: string;
  lastSeen: number;
  nickname: string;
  appearanceJson: string;
  region: CfRegionId;
  x: number;
  y: number;
  dir: CfDirection;
  moving: boolean;
  vehicle: RemoteVehicleSnapshot | null;
  joined: boolean;
  msgTimes: number[];
}

export interface ManagedSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

export interface HistoryStore {
  recent(limit: number): ChatMessageSnapshot[];
  append(msg: ChatMessageSnapshot): void;
}

export interface TournamentStore {
  list(windowKey: string): TournamentEntrySnapshot[];
  upsert(entry: TournamentEntrySnapshot): TournamentEntrySnapshot[];
}

function createNoopTournamentStore(): TournamentStore {
  const rows: TournamentEntrySnapshot[] = [];
  return {
    list: (windowKey) => rows.filter((r) => r.windowKey === windowKey).sort((a, b) => b.score - a.score || a.timeMs - b.timeMs),
    upsert: (entry) => {
      const idx = rows.findIndex((r) => r.windowKey === entry.windowKey && r.gameId === entry.gameId && r.playerId === entry.playerId);
      if (idx >= 0) {
        const cur = rows[idx]!;
        if (entry.score > cur.score || (entry.score === cur.score && entry.timeMs < cur.timeMs)) rows[idx] = entry;
      } else {
        rows.push(entry);
      }
      return rows.filter((r) => r.windowKey === entry.windowKey).sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);
    },
  };
}

const MAX_APPEARANCE_LEN = 2048;
const RATE_WINDOW_MS = 10_000;
const RATE_LIMIT_MAX = 8;
const STALE_TIMEOUT_MS = 65_000;
const NICK_DEDUPE_IDLE_MS = 15_000;

const BAD_WORDS = [
  'porra',
  'caralho',
  'puta',
  'merda',
  'foda',
  'bosta',
  'cuzao',
  'arrombado',
  'desgraca',
  'viado',
  'piranha',
  'imbecil',
  'idiota',
];

function clampCoord(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(-200, Math.min(20_000, Math.round(val * 10) / 10));
}

function sanitizeAppearanceJson(raw: unknown, fallback = '{}'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_APPEARANCE_LEN) return fallback;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return JSON.stringify(parsed).slice(0, MAX_APPEARANCE_LEN);
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function moderateChatText(raw: string): { text: string; masked: boolean; blocked: boolean; reason?: string } {
  const collapsed = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LEN);
  if (!collapsed) return { text: '', masked: false, blocked: true, reason: 'Mensagem vazia.' };
  if (/https?:\/\/[^\s]*\.(ru|tk|xyz|click)\b/i.test(collapsed)) {
    return { text: '', masked: false, blocked: true, reason: 'Links externos suspeitos não são permitidos.' };
  }

  let masked = false;
  let result = collapsed;
  for (const term of BAD_WORDS) {
    const re = new RegExp(`\\b${term}\\b`, 'gi');
    if (re.test(result)) {
      masked = true;
      result = result.replace(re, '*'.repeat(term.length));
    }
  }
  return { text: result, masked, blocked: false };
}

function sanitizeVehicle(raw: unknown): RemoteVehicleSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Partial<RemoteVehicleSnapshot>;
  if (typeof v.id !== 'string' || !v.id.trim()) return null;
  const id = v.id.trim().slice(0, 32);
  const angle = typeof v.angle === 'number' && Number.isFinite(v.angle) ? Math.round(v.angle * 100) / 100 : 0;
  const role = v.role === 'passenger' ? 'passenger' : 'driver';
  const seat = typeof v.seat === 'number' && Number.isFinite(v.seat) ? Math.max(0, Math.min(2, Math.floor(v.seat))) : 0;
  const driverId = typeof v.driverId === 'string' && v.driverId.trim() ? v.driverId.trim().slice(0, 32) : undefined;
  return { id, angle, role, seat, ...(driverId ? { driverId } : {}) };
}

function sanitizeClientId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[^a-zA-Z0-9_.:-]+/g, '').slice(0, 48);
}

function readAttachment(ws: ManagedSocket, fallbackNow = 0): SocketAttachment | null {
  const raw = ws.deserializeAttachment();
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Partial<SocketAttachment>;
  if (typeof a.id !== 'string' || !a.id) return null;
  return {
    id: a.id,
    clientId: sanitizeClientId(a.clientId) || a.id,
    lastSeen: typeof a.lastSeen === 'number' && Number.isFinite(a.lastSeen) ? a.lastSeen : fallbackNow,
    nickname: sanitizeNickname(a.nickname),
    appearanceJson: typeof a.appearanceJson === 'string' ? a.appearanceJson : '{}',
    region: isValidRegion(a.region) ? a.region : 'vila',
    x: typeof a.x === 'number' ? a.x : 160,
    y: typeof a.y === 'number' ? a.y : 600,
    dir: isValidDirection(a.dir) ? a.dir : 'down',
    moving: Boolean(a.moving),
    vehicle: sanitizeVehicle(a.vehicle),
    joined: Boolean(a.joined),
    msgTimes: Array.isArray(a.msgTimes) ? a.msgTimes.filter((n): n is number => typeof n === 'number') : [],
  };
}

function toSnapshot(att: SocketAttachment): RemotePlayerSnapshot {
  return {
    id: att.id,
    nickname: att.nickname,
    appearanceJson: att.appearanceJson,
    region: att.region,
    x: att.x,
    y: att.y,
    dir: att.dir,
    moving: att.moving,
    vehicle: att.vehicle,
  };
}

/**
 * Motor puro da sala multiplayer em Durable Objects.
 * Não mantém estado crítico apenas em memória: tudo que precisa sobreviver à hibernação
 * fica salvo em `serializeAttachment` (por socket) e `HistoryStore` (SQLite no DO).
 */
export class RoomEngine {
  private readonly tournaments: TournamentStore;

  constructor(
    private readonly roomName: string,
    private readonly getSockets: () => ManagedSocket[],
    private readonly history: HistoryStore,
    private readonly now: () => number = () => Date.now(),
    private readonly nextId: () => string = () => crypto.randomUUID().slice(0, 12),
    tournaments?: TournamentStore,
  ) {
    this.tournaments = tournaments ?? createNoopTournamentStore();
  }

  onConnect(ws: ManagedSocket): SocketAttachment {
    const id = this.nextId();
    const att: SocketAttachment = {
      id,
      clientId: id,
      lastSeen: this.now(),
      nickname: 'Colega',
      appearanceJson: '{}',
      region: 'vila',
      x: 160,
      y: 600,
      dir: 'down',
      moving: false,
      vehicle: null,
      joined: false,
      msgTimes: [],
    };
    ws.serializeAttachment(att);
    return att;
  }

  onMessage(ws: ManagedSocket, raw: string | ArrayBuffer): void {
    if (typeof raw !== 'string') return;
    const tNow = this.now();
    if (raw === 'ping') {
      const existing = readAttachment(ws, tNow);
      if (existing) {
        existing.lastSeen = tNow;
        ws.serializeAttachment(existing);
      }
      this.send(ws, { t: 'pong' });
      return;
    }

    let pkt: ClientPacket;
    try {
      pkt = JSON.parse(raw) as ClientPacket;
    } catch {
      return;
    }
    if (!pkt || typeof pkt !== 'object' || typeof pkt.t !== 'string') return;

    if (pkt.t === 'ping') {
      const existing = readAttachment(ws, tNow);
      if (existing) {
        existing.lastSeen = tNow;
        ws.serializeAttachment(existing);
      }
      this.pruneStaleSockets(ws);
      this.send(ws, { t: 'pong' });
      return;
    }

    const att = readAttachment(ws, tNow) ?? this.onConnect(ws);
    att.lastSeen = tNow;

    if (pkt.t === 'hello') {
      this.pruneStaleSockets(ws);
      const wasJoined = att.joined;
      const reqClientId = sanitizeClientId(pkt.clientId);
      if (reqClientId) att.clientId = reqClientId;
      att.nickname = sanitizeNickname(pkt.nickname);
      att.appearanceJson = sanitizeAppearanceJson(pkt.appearanceJson, att.appearanceJson);
      att.region = isValidRegion(pkt.region) ? pkt.region : 'vila';
      att.x = clampCoord(pkt.x, 160);
      att.y = clampCoord(pkt.y, 600);
      att.dir = isValidDirection(pkt.dir) ? pkt.dir : 'down';
      att.moving = false;
      att.vehicle = pkt.vehicle !== undefined ? sanitizeVehicle(pkt.vehicle) : att.vehicle;
      att.joined = true;
      ws.serializeAttachment(att);

      // Deduplica sessões anteriores do mesmo cliente (ou apelido fantasma ocioso) antes do welcome
      const nickLower = att.nickname.toLowerCase();
      for (const peer of this.joinedEntries(ws)) {
        const sameClient = Boolean(reqClientId && peer.att.clientId === reqClientId);
        const idleGhostSameNick = peer.att.nickname.toLowerCase() === nickLower && tNow - peer.att.lastSeen > NICK_DEDUPE_IDLE_MS;
        if (sameClient || idleGhostSameNick) {
          peer.att.joined = false;
          peer.ws.serializeAttachment(peer.att);
          try {
            peer.ws.close(4001, 'replaced');
          } catch {
            /* já fechado */
          }
          const leftTotal = this.joinedEntries(peer.ws).length;
          this.broadcastOthers(peer.ws, { t: 'leave', id: peer.att.id, totalInRoom: leftTotal });
        }
      }

      const joinedPeers = this.joinedEntries(ws);
      const totalInRoom = joinedPeers.length + 1;

      this.send(ws, {
        t: 'welcome',
        id: att.id,
        room: this.roomName,
        players: joinedPeers.map((e) => toSnapshot(e.att)),
        history: this.history.recent(MAX_HISTORY),
        totalInRoom,
      });

      if (!wasJoined) {
        this.broadcastOthers(ws, { t: 'join', player: toSnapshot(att), totalInRoom });
        this.broadcastOthers(ws, {
          t: 'system',
          kind: 'info',
          text: `${att.nickname} entrou na sala "${this.roomName}".`,
        });
      } else {
        this.broadcastOthers(ws, { t: 'profile', player: toSnapshot(att) });
      }
      return;
    }

    if (!att.joined) return;

    if (pkt.t === 'move') {
      att.region = isValidRegion(pkt.region) ? pkt.region : att.region;
      att.x = clampCoord(pkt.x, att.x);
      att.y = clampCoord(pkt.y, att.y);
      att.dir = isValidDirection(pkt.dir) ? pkt.dir : att.dir;
      att.moving = Boolean(pkt.moving);
      if (pkt.vehicle !== undefined) att.vehicle = sanitizeVehicle(pkt.vehicle);
      ws.serializeAttachment(att);
      this.broadcastOthers(ws, {
        t: 'move',
        id: att.id,
        region: att.region,
        x: att.x,
        y: att.y,
        dir: att.dir,
        moving: att.moving,
        vehicle: att.vehicle,
      });
      return;
    }

    if (pkt.t === 'region') {
      att.region = isValidRegion(pkt.region) ? pkt.region : att.region;
      att.x = clampCoord(pkt.x, att.x);
      att.y = clampCoord(pkt.y, att.y);
      att.dir = isValidDirection(pkt.dir) ? pkt.dir : att.dir;
      att.moving = false;
      if (pkt.vehicle !== undefined) att.vehicle = sanitizeVehicle(pkt.vehicle);
      ws.serializeAttachment(att);
      this.broadcastOthers(ws, { t: 'profile', player: toSnapshot(att) });
      return;
    }

    if (pkt.t === 'appearance') {
      att.appearanceJson = sanitizeAppearanceJson(pkt.appearanceJson, att.appearanceJson);
      if (typeof pkt.nickname === 'string') {
        att.nickname = sanitizeNickname(pkt.nickname);
      }
      ws.serializeAttachment(att);
      this.broadcastOthers(ws, { t: 'profile', player: toSnapshot(att) });
      return;
    }

    if (pkt.t === 'chat') {
      const tNow = this.now();
      att.msgTimes = att.msgTimes.filter((ts) => tNow - ts < RATE_WINDOW_MS);
      if (att.msgTimes.length >= RATE_LIMIT_MAX) {
        ws.serializeAttachment(att);
        this.send(ws, {
          t: 'system',
          kind: 'aviso',
          text: 'Você enviou mensagens rápido demais. Aguarde alguns segundos.',
        });
        return;
      }

      const mod = moderateChatText(typeof pkt.text === 'string' ? pkt.text : '');
      if (mod.blocked) {
        this.send(ws, {
          t: 'system',
          kind: 'moderacao',
          text: mod.reason ?? 'Mensagem bloqueada pela moderação.',
        });
        return;
      }

      att.msgTimes.push(tNow);
      ws.serializeAttachment(att);

      const channel = pkt.channel === 'global' || pkt.channel === 'equipe' ? pkt.channel : 'sala';
      const msg: ChatMessageSnapshot = {
        id: `cf-${tNow}-${this.nextId()}`,
        channel,
        from: att.id,
        fromName: att.nickname,
        text: mod.text,
        at: tNow,
        region: att.region,
      };
      this.history.append(msg);

      if (mod.masked) {
        this.send(ws, {
          t: 'system',
          kind: 'moderacao',
          text: 'Parte da sua mensagem foi filtrada por linguagem inadequada.',
        });
      }

      const payload: ServerPacket = { t: 'chat', msg };
      for (const peer of this.joinedEntries()) {
        if (channel === 'sala' && peer.att.region !== att.region) continue;
        this.send(peer.ws, payload);
      }
      return;
    }

    if (pkt.t === 'tournament_sync') {
      const windowKey =
        typeof pkt.windowKey === 'string' && pkt.windowKey.trim()
          ? pkt.windowKey.trim().slice(0, 32)
          : new Date(this.now()).toISOString().slice(0, 10) + '-treino';
      this.send(ws, { t: 'tournament_board', windowKey, entries: this.tournaments.list(windowKey) });
      return;
    }

    if (pkt.t === 'tournament_score') {
      const validGames: CfTournamentGameId[] = ['estruturas', 'manutencao', 'corrida'];
      if (!validGames.includes(pkt.gameId)) return;
      const windowKey = typeof pkt.windowKey === 'string' && pkt.windowKey.trim()
        ? pkt.windowKey.trim().slice(0, 32)
        : new Date(this.now()).toISOString().slice(0, 10) + '-treino';
      const score = typeof pkt.score === 'number' && Number.isFinite(pkt.score) ? Math.max(0, Math.min(50_000, Math.round(pkt.score))) : 0;
      const timeMs = typeof pkt.timeMs === 'number' && Number.isFinite(pkt.timeMs) ? Math.max(0, Math.min(600_000, Math.round(pkt.timeMs))) : 0;
      const entry: TournamentEntrySnapshot = {
        playerId: att.id,
        nickname: att.nickname,
        gameId: pkt.gameId,
        windowKey,
        score,
        timeMs,
        official: Boolean(pkt.official),
        updatedAt: this.now(),
      };
      const entries = this.tournaments.upsert(entry);
      const boardPkt: ServerPacket = { t: 'tournament_board', windowKey, entries };
      for (const peer of this.joinedEntries()) this.send(peer.ws, boardPkt);
      const gameLabel = pkt.gameId === 'estruturas' ? 'Estruturas' : pkt.gameId === 'manutencao' ? 'Manutenção' : 'Rally da Vila';
      const note: ServerPacket = {
        t: 'system',
        kind: 'info',
        text: `🏆 [Torneio] ${att.nickname} marcou ${score} pts em ${gameLabel}!`,
      };
      for (const peer of this.joinedEntries()) this.send(peer.ws, note);
    }
  }

  onClose(ws: ManagedSocket): void {
    const att = readAttachment(ws);
    if (!att || !att.joined) return;
    att.joined = false;
    ws.serializeAttachment(att);

    const remaining = this.joinedEntries(ws);
    const totalInRoom = remaining.length;
    this.broadcastOthers(ws, { t: 'leave', id: att.id, totalInRoom });
    this.broadcastOthers(ws, {
      t: 'system',
      kind: 'info',
      text: `${att.nickname} saiu da sala.`,
    });
  }

  getStats(): { room: string; online: number; byRegion: Record<string, number> } {
    this.pruneStaleSockets();
    const byRegion: Record<string, number> = {};
    const entries = this.joinedEntries();
    for (const e of entries) {
      byRegion[e.att.region] = (byRegion[e.att.region] ?? 0) + 1;
    }
    return { room: this.roomName, online: entries.length, byRegion };
  }

  private pruneStaleSockets(exclude?: ManagedSocket): void {
    const tNow = this.now();
    for (const ws of this.getSockets()) {
      if (ws === exclude) continue;
      const att = readAttachment(ws, tNow);
      if (!att || !att.joined) continue;
      if (tNow - att.lastSeen > STALE_TIMEOUT_MS) {
        att.joined = false;
        ws.serializeAttachment(att);
        try {
          ws.close(4000, 'stale');
        } catch {
          /* já fechado */
        }
        const totalInRoom = this.joinedEntries(ws).length;
        this.broadcastOthers(ws, { t: 'leave', id: att.id, totalInRoom });
      }
    }
  }

  private joinedEntries(exclude?: ManagedSocket): { ws: ManagedSocket; att: SocketAttachment }[] {
    const out: { ws: ManagedSocket; att: SocketAttachment }[] = [];
    const tNow = this.now();
    for (const ws of this.getSockets()) {
      if (ws === exclude) continue;
      const att = readAttachment(ws, tNow);
      if (att && att.joined) out.push({ ws, att });
    }
    return out;
  }

  private broadcastOthers(sender: ManagedSocket, packet: ServerPacket): void {
    const encoded = JSON.stringify(packet);
    for (const { ws } of this.joinedEntries(sender)) {
      try {
        ws.send(encoded);
      } catch {
        /* socket encerrado */
      }
    }
  }

  private send(ws: ManagedSocket, packet: ServerPacket): void {
    try {
      ws.send(JSON.stringify(packet));
    } catch {
      /* socket encerrado */
    }
  }
}
