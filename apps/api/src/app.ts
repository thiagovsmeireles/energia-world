import { API, type HealthResponse } from '@energia/contracts';
import { PRODUCT_VERSION } from '@energia/shared';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from './config';
import type { AppContext } from './context';
import { createDb, type Db } from './db';
import { runMigrations } from './db/migrate';
import { startRetentionJob } from './jobs/retention';
import { migrationsDir } from './paths';
import { registerErrorHandling } from './plugins/errors';
import { createGuards } from './plugins/guards';
import { registerAdminContentRoutes } from './routes/adminContent';
import { registerAdminInsightRoutes } from './routes/adminInsights';
import { registerAdminModerationRoutes } from './routes/adminModeration';
import { registerAdminPeopleRoutes } from './routes/adminPeople';
import { registerAuthRoutes } from './routes/auth';
import { registerInternalRoutes } from './routes/internal';
import { registerLibraryRoutes } from './routes/library';
import { registerMissionRoutes } from './routes/missions';
import { registerPlayerRoutes } from './routes/player';
import { registerShopRoutes } from './routes/shop';
import { registerSocialRoutes } from './routes/social';
import { seedDatabase } from './seed';
import { UploadStore } from './services/storage';

export interface BuildOptions {
  config: AppConfig;
  /** Banco já aberto (testes). Se omitido, é criado a partir da configuração e fechado junto com o app. */
  db?: Db;
  /** Liga o job de retenção (padrão: desligado em NODE_ENV=test). */
  runJobs?: boolean;
}

const BODY_LIMIT_BYTES = 1024 * 1024;

/** Monta a aplicação: banco, migrations, seed, plugins de segurança e todas as rotas do contrato. */
export async function buildApp(opts: BuildOptions): Promise<FastifyInstance> {
  const { config } = opts;
  const production = config.env === 'production';

  const db = opts.db ?? (await createDb(config));
  const ownsDb = !opts.db;
  const storage = new UploadStore(config.uploadDir);
  await storage.init();
  await runMigrations(db, migrationsDir());

  const app = Fastify({
    logger:
      config.logLevel === 'silent'
        ? false
        : {
            level: config.logLevel,
            // Nunca registrar credenciais, tokens ou senhas.
            redact: { paths: ['req.headers.authorization', 'req.headers["x-internal-key"]', 'req.headers.cookie', '*.password', '*.token'], censor: '[REDACTED]' },
          },
    bodyLimit: BODY_LIMIT_BYTES,
    trustProxy: config.trustProxy,
  });

  const ctx: AppContext = { config, db, storage };

  registerErrorHandling(app, production);
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    // Arquivos da biblioteca são buscados pelo jogo/portal (outra origem) via fetch com Authorization.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
  await app.register(cors, {
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Content-Disposition'],
    maxAge: 600,
  });
  await app.register(rateLimit, { global: true, max: config.rateLimitMax, timeWindow: '1 minute' });
  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { algorithm: 'HS256', expiresIn: config.jwtExpires },
    verify: { algorithms: ['HS256'] },
  });
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 5, parts: 8 }, throwFileSizeLimit: true });
  app.decorateRequest('auth', null as never);

  app.get(API.health, { config: { rateLimit: false } }, async (_req, reply): Promise<HealthResponse> => {
    let ok = true;
    try {
      await db.query('SELECT 1');
    } catch {
      ok = false;
      reply.status(503);
    }
    return { ok, service: 'api', version: PRODUCT_VERSION, storage: db.kind, time: new Date().toISOString() };
  });

  const guards = createGuards(app, ctx);
  registerAuthRoutes(app, ctx, guards);
  registerPlayerRoutes(app, ctx, guards);
registerShopRoutes(app, ctx, guards);
  registerMissionRoutes(app, ctx, guards);
  registerLibraryRoutes(app, ctx, guards);
  registerSocialRoutes(app, ctx, guards);
  registerAdminPeopleRoutes(app, ctx, guards);
  registerAdminContentRoutes(app, ctx, guards);
  registerAdminInsightRoutes(app, ctx, guards);
  registerAdminModerationRoutes(app, ctx, guards);
  registerInternalRoutes(app, ctx, guards);

  const seed = await seedDatabase(db, config);
  app.log.info({ seed }, 'seed concluído');

  let stopJob: (() => void) | null = null;
  if (opts.runJobs ?? config.env !== 'test') stopJob = startRetentionJob(db, production, app.log);

  app.addHook('onClose', async () => {
    stopJob?.();
    if (ownsDb) await db.close();
  });

  return app;
}
