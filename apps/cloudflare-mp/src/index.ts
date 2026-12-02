import { DurableObject } from 'cloudflare:workers';
import {
  MAX_HISTORY,
  isValidRegion,
  normalizeCfRoomCode,
  type CfTournamentGameId,
  type ChatMessageSnapshot,
  type TournamentEntrySnapshot,
} from './protocol';
import { RoomEngine, type HistoryStore, type ManagedSocket, type TournamentStore } from './roomLogic';

export interface Env {
  WORLD_ROOM: DurableObjectNamespace;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Upgrade, Connection, Sec-WebSocket-Key, Sec-WebSocket-Version',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

export class WorldRoom extends DurableObject<Env> {
  private roomName = 'vila-publica';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_history (
          seq INTEGER PRIMARY KEY AUTOINCREMENT,
          id TEXT NOT NULL,
          channel TEXT NOT NULL,
          from_id TEXT NOT NULL,
          from_name TEXT NOT NULL,
          text TEXT NOT NULL,
          at INTEGER NOT NULL,
          region TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS tournament_scores (
          window_key TEXT NOT NULL,
          game_id TEXT NOT NULL,
          player_id TEXT NOT NULL,
          nickname TEXT NOT NULL,
          score INTEGER NOT NULL,
          time_ms INTEGER NOT NULL,
          official INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (window_key, game_id, player_id)
        );
      `);
      const metaRows = this.ctx.storage.sql
        .exec<{ value: string }>('SELECT value FROM room_meta WHERE key = ?', 'room_name')
        .toArray();
      if (metaRows[0]?.value) this.roomName = metaRows[0].value;
    });
    // Responde 'ping' -> 'pong' sem acordar o Durable Object da hibernação.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private historyStore(): HistoryStore {
    return {
      recent: (limit: number) => {
        const rows = this.ctx.storage.sql
          .exec<{
            id: string;
            channel: string;
            from_id: string;
            from_name: string;
            text: string;
            at: number;
            region: string;
          }>('SELECT id, channel, from_id, from_name, text, at, region FROM chat_history ORDER BY seq DESC LIMIT ?', limit)
          .toArray();
        return rows.reverse().map((r) => ({
          id: r.id,
          channel: r.channel === 'global' || r.channel === 'equipe' ? r.channel : 'sala',
          from: r.from_id,
          fromName: r.from_name,
          text: r.text,
          at: r.at,
          region: isValidRegion(r.region) ? r.region : 'vila',
        }));
      },
      append: (msg: ChatMessageSnapshot) => {
        this.ctx.storage.sql.exec(
          'INSERT INTO chat_history (id, channel, from_id, from_name, text, at, region) VALUES (?, ?, ?, ?, ?, ?, ?)',
          msg.id,
          msg.channel,
          msg.from,
          msg.fromName,
          msg.text,
          msg.at,
          msg.region,
        );
        this.ctx.storage.sql.exec(
          'DELETE FROM chat_history WHERE seq NOT IN (SELECT seq FROM chat_history ORDER BY seq DESC LIMIT ?)',
          MAX_HISTORY,
        );
      },
    };
  }

  private tournamentStore(): TournamentStore {
    const queryList = (windowKey: string): TournamentEntrySnapshot[] =>
      this.ctx.storage.sql
        .exec<{
          window_key: string;
          game_id: string;
          player_id: string;
          nickname: string;
          score: number;
          time_ms: number;
          official: number;
          updated_at: number;
        }>(
          'SELECT window_key, game_id, player_id, nickname, score, time_ms, official, updated_at FROM tournament_scores WHERE window_key = ? ORDER BY score DESC, time_ms ASC LIMIT 60',
          windowKey,
        )
        .toArray()
        .map((r) => ({
          windowKey: r.window_key,
          gameId: (r.game_id === 'manutencao' || r.game_id === 'corrida' ? r.game_id : 'estruturas') as CfTournamentGameId,
          playerId: r.player_id,
          nickname: r.nickname,
          score: r.score,
          timeMs: r.time_ms,
          official: r.official === 1,
          updatedAt: r.updated_at,
        }));

    return {
      list: queryList,
      upsert: (entry) => {
        const cur = this.ctx.storage.sql
          .exec<{ score: number; time_ms: number }>(
            'SELECT score, time_ms FROM tournament_scores WHERE window_key = ? AND game_id = ? AND player_id = ?',
            entry.windowKey,
            entry.gameId,
            entry.playerId,
          )
          .toArray()[0];
        if (!cur || entry.score > cur.score || (entry.score === cur.score && entry.timeMs < cur.time_ms)) {
          this.ctx.storage.sql.exec(
            'INSERT OR REPLACE INTO tournament_scores (window_key, game_id, player_id, nickname, score, time_ms, official, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            entry.windowKey,
            entry.gameId,
            entry.playerId,
            entry.nickname,
            entry.score,
            entry.timeMs,
            entry.official ? 1 : 0,
            entry.updatedAt,
          );
        }
        return queryList(entry.windowKey);
      },
    };
  }

  private engine(): RoomEngine {
    return new RoomEngine(
      this.roomName,
      () => this.ctx.getWebSockets() as unknown as ManagedSocket[],
      this.historyStore(),
      () => Date.now(),
      () => crypto.randomUUID().slice(0, 12),
      this.tournamentStore(),
    );
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const paramRoom = url.searchParams.get('room');
    if (paramRoom) {
      this.roomName = normalizeCfRoomCode(paramRoom);
      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO room_meta (key, value) VALUES (?, ?)',
        'room_name',
        this.roomName,
      );
    }

    if (url.pathname.endsWith('/stats')) {
      return jsonResponse(this.engine().getStats());
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return jsonResponse({ error: 'Upgrade: websocket obrigatório nesta rota.' }, 426);
    }

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    this.engine().onConnect(server as unknown as ManagedSocket);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    this.engine().onMessage(ws as unknown as ManagedSocket, message);
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    this.engine().onClose(ws as unknown as ManagedSocket);
    try {
      ws.close(code, reason);
    } catch {
      /* já fechado */
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.engine().onClose(ws as unknown as ManagedSocket);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === '/' || url.pathname === '/health') {
      return jsonResponse({
        ok: true,
        service: 'energia-world-mp',
        engine: 'cloudflare-durable-objects',
        protocol: 'ws-v1',
        endpoints: {
          websocket: '/ws/:sala',
          stats: '/rooms/:sala/stats',
        },
      });
    }

    const statsMatch = url.pathname.match(/^\/rooms\/([^/]+)\/stats$/);
    if (statsMatch) {
      const code = normalizeCfRoomCode(decodeURIComponent(statsMatch[1]!));
      const stub = env.WORLD_ROOM.get(env.WORLD_ROOM.idFromName(code));
      return stub.fetch(`https://room.internal/stats?room=${encodeURIComponent(code)}`);
    }

    if (url.pathname === '/ws' || url.pathname.startsWith('/ws/')) {
      const rawCode = url.pathname === '/ws'
        ? url.searchParams.get('room')
        : decodeURIComponent(url.pathname.slice('/ws/'.length));
      const code = normalizeCfRoomCode(rawCode);
      const stub = env.WORLD_ROOM.get(env.WORLD_ROOM.idFromName(code));
      const forward = new URL(request.url);
      forward.pathname = '/ws';
      forward.searchParams.set('room', code);
      return stub.fetch(new Request(forward.toString(), request));
    }

    return jsonResponse({ error: 'Rota não encontrada.' }, 404);
  },
};
