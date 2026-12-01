import { Client, type Room } from 'colyseus.js';
import { createSigner } from 'fast-jwt';
import type { InternalReportRequest, ModerationStatus } from '@energia/contracts';
import {
  MSG,
  ROOMS,
  type JoinOptions,
  type OnlineUser,
  type RegionId,
  type ServerChatMsg,
  type ServerCoopProgressMsg,
  type ServerCorrectionMsg,
  type ServerSystemMsg,
} from '@energia/shared';
import { loadConfig, DEV_JWT_SECRET } from '../src/config';
import { startMultiplayer, type MultiplayerServer, type StartOptions } from '../src/server';
import { ApiUnavailableError, type ApiClient } from '../src/services/apiClient';
import { silentLogger } from '../src/services/logger';

/**
 * O Colyseus carrega @pm2/io dinamicamente e este envia mensagens 'axm:*' por process.send().
 * Dentro do worker (fork) do Vitest isso quebra o canal IPC do próprio Vitest; filtramos só essas mensagens.
 */
const realSend = process.send?.bind(process);
if (realSend) {
  process.send = ((message: unknown, ...rest: unknown[]) => {
    if (message && typeof message === 'object' && String((message as { type?: unknown }).type ?? '').startsWith('axm:')) return true;
    return (realSend as (...a: unknown[]) => boolean)(message, ...rest);
  }) as typeof process.send;
}

/** API interna falsa: status configuráveis, falha simulada e captura das denúncias. */
export class FakeApi implements ApiClient {
  statuses = new Map<string, ModerationStatus>();
  /** true → simula API fora do ar (getModerationStatus/createReport falham). */
  down = false;
  /** Usuários desconhecidos: true → ativos; false → 404. */
  unknownUsersExist = true;
  reports: InternalReportRequest[] = [];
  calls = 0;

  set(status: Partial<ModerationStatus> & { userId: string }): void {
    this.statuses.set(status.userId, { active: true, muted: false, mutedUntil: null, blocked: [], ...status });
  }

  async getModerationStatus(userId: string): Promise<ModerationStatus | null> {
    this.calls++;
    if (this.down) throw new ApiUnavailableError('API indisponível (simulada).');
    const s = this.statuses.get(userId);
    if (s) return s;
    return this.unknownUsersExist ? { userId, active: true, muted: false, mutedUntil: null, blocked: [] } : null;
  }

  async createReport(report: InternalReportRequest): Promise<void> {
    if (this.down) throw new ApiUnavailableError('API indisponível (simulada).');
    this.reports.push(report);
  }
}

export interface TestServer extends MultiplayerServer {
  api: FakeApi;
  url: string;
}

export async function startTestServer(opts: { env?: Record<string, string>; start?: StartOptions; api?: FakeApi } = {}): Promise<TestServer> {
  const config = loadConfig({ PORT_MULTIPLAYER: '0', LOG_LEVEL: 'silent', RECONNECT_WINDOW_SEC: '2', ...opts.env });
  const api = opts.api ?? new FakeApi();
  const server = await startMultiplayer(config, { api, logger: silentLogger, quiet: true, ...opts.start });
  return Object.assign(server, { api, url: `ws://127.0.0.1:${server.port}` });
}

export interface TokenOptions {
  role?: string;
  nick?: string;
  teamId?: string | null;
  secret?: string;
  /** ms; negativo gera token já expirado */
  expiresInMs?: number;
}

export function tokenFor(userId: string, o: TokenOptions = {}): string {
  const expiresIn = o.expiresInMs ?? 60_000;
  const payload = { sub: userId, role: o.role ?? 'COLABORADOR', nick: o.nick ?? userId, teamId: o.teamId === undefined ? null : o.teamId };
  if (expiresIn < 0) {
    const nowSec = Math.floor(Date.now() / 1000);
    return createSigner({ key: o.secret ?? DEV_JWT_SECRET, algorithm: 'HS256', noTimestamp: true })({ ...payload, iat: nowSec - 3600, exp: nowSec + Math.floor(expiresIn / 1000) });
  }
  return createSigner({ key: o.secret ?? DEV_JWT_SECRET, algorithm: 'HS256', expiresIn })(payload);
}

/** Cliente de teste: guarda tudo o que o servidor envia. */
export interface TestPlayer {
  userId: string;
  client?: Client;
  room: Room;
  chat: ServerChatMsg[];
  history: ServerChatMsg[][];
  system: ServerSystemMsg[];
  corrections: ServerCorrectionMsg[];
  coop: ServerCoopProgressMsg[];
  presence: OnlineUser[][];
  /** Estado do jogador (this) no estado sincronizado. */
  me: () => PlayerView | undefined;
  players: () => Map<string, PlayerView>;
}

export interface PlayerView {
  sessionId: string;
  userId: string;
  nickname: string;
  role: string;
  teamId: string;
  track: string;
  x: number;
  y: number;
  dir: string;
  moving: boolean;
  appearance: string;
  emote: string;
  emoteAt: number;
  vehicleId: string;
  connected: boolean;
}

export interface ConnectOptions extends TokenOptions {
  region?: RegionId;
  spawn?: string;
  title?: string;
  token?: string;
  /** Sala por id (treinamento). */
  roomId?: string;
  /** 'create' força client.create. */
  mode?: 'joinOrCreate' | 'create' | 'joinById';
  roomName?: string;
}

export function attach(userId: string, room: Room, client?: Client): TestPlayer {
  const p: TestPlayer = {
    userId,
    client,
    room,
    chat: [],
    history: [],
    system: [],
    corrections: [],
    coop: [],
    presence: [],
    me: () => (room.state as { players?: Map<string, PlayerView> } | undefined)?.players?.get(room.sessionId),
    players: () => (room.state as { players?: Map<string, PlayerView> } | undefined)?.players ?? new Map<string, PlayerView>(),
  };
  room.onMessage(MSG.chat, (m: ServerChatMsg) => p.chat.push(m));
  room.onMessage(MSG.chatHistory, (m: ServerChatMsg[]) => p.history.push(m));
  room.onMessage(MSG.system, (m: ServerSystemMsg) => p.system.push(m));
  room.onMessage(MSG.correction, (m: ServerCorrectionMsg) => p.corrections.push(m));
  room.onMessage(MSG.coopProgress, (m: ServerCoopProgressMsg) => p.coop.push(m));
  room.onMessage(MSG.presence, (m: OnlineUser[]) => p.presence.push(m));
  return p;
}

export async function connect(server: TestServer, userId: string, o: ConnectOptions = {}): Promise<TestPlayer> {
  const client = new Client(server.url);
  const options: JoinOptions = {
    token: o.token ?? tokenFor(userId, o),
    region: o.region ?? 'vila',
    ...(o.spawn ? { spawn: o.spawn } : {}),
    ...(o.title ? { title: o.title } : {}),
  };
  const roomName = o.roomName ?? ROOMS.region;
  let room: Room;
  if (o.mode === 'joinById') room = await client.joinById(o.roomId ?? '', options);
  else if (o.mode === 'create') room = await client.create(roomName, options);
  else room = await client.joinOrCreate(roomName, options);
  return attach(userId, room, client);
}

export async function waitFor<T>(fn: () => T | undefined | false | null, timeoutMs = 3000, label = 'condição'): Promise<T> {
  const t0 = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v as T;
    if (Date.now() - t0 > timeoutMs) throw new Error(`tempo esgotado esperando: ${label}`);
    await new Promise((r) => setTimeout(r, 15));
  }
}

/** Espera um intervalo fixo (para afirmar ausência de mensagens). */
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Mensagem de erro de uma promessa que deve ser rejeitada. */
export async function rejection(p: Promise<unknown>): Promise<{ code?: number; message: string }> {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: number; message?: string };
    return { code: err.code, message: err.message ?? String(e) };
  }
  throw new Error('esperava rejeição, mas a promessa foi resolvida');
}

export async function leaveAll(players: TestPlayer[]): Promise<void> {
  // room.leave() de um cliente já desconectado pode nunca resolver: limita a espera
  await Promise.all(players.map((p) => Promise.race([p.room.leave().catch(() => undefined), sleep(1500)])));
}

/** Derruba a conexão sem avisar o servidor (queda de rede): o servidor vê um fechamento NÃO consentido. */
export function dropConnection(p: TestPlayer): string {
  const token = p.room.reconnectionToken; // já no formato roomId:token
  const ws = (p.room.connection.transport as unknown as { ws: { terminate?: () => void; close(code?: number): void } }).ws;
  // código != 4000 (saída consentida) é visto pelo servidor como queda de conexão
  if (typeof ws.terminate === 'function') ws.terminate();
  else ws.close(4001);
  return token;
}
