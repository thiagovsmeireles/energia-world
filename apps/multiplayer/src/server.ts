import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { LocalPresence, RedisDriver, RedisPresence, Server, matchMaker, type Presence } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOMS, type HealthResponse } from '@energia/contracts';
import type { Config } from './config';
import { createContext, type ContextOverrides, type ServerContext } from './context';
import { createRegionRoom, createTrainingRoom } from './rooms/roomClasses';

export interface MultiplayerServer {
  ctx: ServerContext;
  gameServer: Server;
  httpServer: http.Server;
  /** Porta efetiva (útil quando PORT_MULTIPLAYER=0). */
  port: number;
  presenceKind: 'redis' | 'local';
  /** Encerra salas, transporte, presença e porta (não finaliza o processo). */
  stop(): Promise<void>;
}

export interface StartOptions extends ContextOverrides {
  /** Registra SIGINT/SIGTERM do Colyseus (index.ts); testes desligam. */
  gracefulSignals?: boolean;
  /** Presença injetada (testes). */
  presence?: Presence;
  quiet?: boolean;
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

/** Restringe CORS do matchmaking às origens configuradas (CORS_ORIGINS); sem lista, o Colyseus reflete a origem (dev). */
function applyCorsPolicy(origins: string[] | null): void {
  if (!origins) return;
  matchMaker.controller.getCorsHeaders = (req): Record<string, string> => {
    const origin = req.headers.origin;
    if (origin && origins.includes(origin)) return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
    return { 'Access-Control-Allow-Origin': 'null' };
  };
}

export async function startMultiplayer(config: Config, options: StartOptions = {}): Promise<MultiplayerServer> {
  const presenceKind: 'redis' | 'local' = config.redisUrl && !options.presence ? 'redis' : 'local';
  const presence: Presence = options.presence ?? (config.redisUrl ? new RedisPresence(config.redisUrl) : new LocalPresence());
  const driver = config.redisUrl && !options.presence ? new RedisDriver(config.redisUrl) : undefined;
  const ctx = createContext(config, presence, options);
  if (!options.quiet) for (const w of config.warnings) ctx.logger.warn(w);

  const httpServer = http.createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'method_not_allowed', message: 'Use GET.' });
      const body: HealthResponse = { ok: true, service: 'multiplayer', version: config.version, presence: presenceKind, time: new Date().toISOString() };
      return sendJson(res, 200, body);
    }
    return sendJson(res, 404, { error: 'not_found', message: 'Rota não encontrada.' });
  });

  const origins = config.corsOrigins;
  const transport = new WebSocketTransport({
    server: httpServer,
    // com CORS_ORIGINS definido, o upgrade WebSocket de navegadores só é aceito dessas origens
    verifyClient: origins
      ? (info: { origin?: string }, done: (ok: boolean, code?: number, message?: string) => void) => {
          if (!info.origin || origins.includes(info.origin)) done(true);
          else done(false, 403, 'Origem não permitida.');
        }
      : undefined,
  });

  const gameServer = new Server({ transport, presence, driver, gracefullyShutdown: options.gracefulSignals ?? false, greet: false, logger: undefined });
  applyCorsPolicy(origins);

  gameServer.define(ROOMS.region, createRegionRoom(ctx)).filterBy(['region']);
  gameServer.define(ROOMS.training, createTrainingRoom(ctx));
  await ctx.fanout.start();
  await ctx.presenceChanges.start();

  await gameServer.listen(config.port, config.host);
  const port = (httpServer.address() as AddressInfo).port;

  let stopped = false;
  return {
    ctx,
    gameServer,
    httpServer,
    port,
    presenceKind,
    async stop() {
      if (stopped) return;
      stopped = true;
      ctx.fanout.stop();
      ctx.presenceChanges.stop();
      await gameServer.gracefullyShutdown(false);
    },
  };
}
