import path from 'node:path';
import { z } from 'zod';
import { findAppRoot } from './paths';

/**
 * Defaults de DESENVOLVIMENTO compartilhados com o servidor multiplayer.
 * São inseguros por definição e RECUSADOS quando NODE_ENV=production.
 */
export const DEV_JWT_SECRET = 'dev-only-insecure-jwt-secret-change-me-0000000000';
export const DEV_INTERNAL_API_KEY = 'dev-only-insecure-internal-key';
export const DEV_SEED_PASSWORD = 'Energia@2026';

export const DEFAULT_CORS_ORIGINS = [
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
];

/** Intervalo do job de retenção (6 horas). */
export const RETENTION_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type NodeEnv = 'development' | 'production' | 'test';
export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';

export interface AppConfig {
  env: NodeEnv;
  port: number;
  host: string;
  jwtSecret: string;
  internalApiKey: string;
  jwtExpires: string;
  /** Quando presente, usa PostgreSQL real (pg); caso contrário PGlite em dataDir. */
  databaseUrl: string | null;
  /** Diretório do PGlite ou 'memory://' (testes). */
  dataDir: string;
  uploadDir: string;
  corsOrigins: string[];
  seedDemo: boolean;
  seedDemoPassword: string;
  logLevel: LogLevel;
  rateLimitMax: number;
  authRateLimitMax: number;
  trustProxy: boolean;
  bootstrapAdmin: { email: string; password: string; name: string } | null;
}

export class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Configuração inválida: ${problems.join(' | ')}`);
    this.name = 'ConfigError';
  }
}

const bool = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.enum(['true', 'false', '1', '0', 'yes', 'no', 'sim', 'nao']))
  .transform((v) => ['true', '1', 'yes', 'sim'].includes(v));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT_API: z.coerce.number().int().min(1).max(65535).default(3333),
  HOST: z.string().min(1).default('127.0.0.1'),
  JWT_SECRET: z.string().optional(),
  INTERNAL_API_KEY: z.string().optional(),
  JWT_EXPIRES: z.string().regex(/^\d+[smhd]$/, 'use o formato 30m, 12h ou 7d').default('12h'),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'deve começar com postgres:// ou postgresql://').optional(),
  DATA_DIR: z.string().optional(),
  UPLOAD_DIR: z.string().optional(),
  CORS_ORIGINS: z.string().optional(),
  SEED_DEMO: bool.optional(),
  SEED_DEMO_PASSWORD: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(600),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  TRUST_PROXY: bool.default('false'),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().optional(),
  BOOTSTRAP_ADMIN_NAME: z.string().min(2).max(80).optional(),
});

type Env = Record<string, string | undefined>;

/** Lê e valida a configuração a partir de variáveis de ambiente. Lança ConfigError com a lista de problemas. */
export function loadConfig(env: Env = process.env, appRoot = findAppRoot()): AppConfig {
  const clean = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v.trim() !== ''));
  const parsed = EnvSchema.safeParse(clean);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  }
  const e = parsed.data;
  const prod = e.NODE_ENV === 'production';
  const problems: string[] = [];

  const secret = (name: string, value: string | undefined, devDefault: string): string => {
    if (!prod) return value ?? devDefault;
    if (!value) problems.push(`${name} é obrigatório em produção`);
    else if (value === devDefault) problems.push(`${name} não pode usar o valor padrão de desenvolvimento em produção`);
    else if (value.length < 32) problems.push(`${name} precisa ter ao menos 32 caracteres em produção`);
    return value ?? '';
  };
  const jwtSecret = secret('JWT_SECRET', e.JWT_SECRET, DEV_JWT_SECRET);
  const internalApiKey = secret('INTERNAL_API_KEY', e.INTERNAL_API_KEY, DEV_INTERNAL_API_KEY);
  if (!prod && jwtSecret.length < 32) problems.push('JWT_SECRET precisa ter ao menos 32 caracteres');

  const seedDemo = e.SEED_DEMO ?? !prod;
  const seedDemoPassword = e.SEED_DEMO_PASSWORD ?? DEV_SEED_PASSWORD;
  if (seedDemoPassword.length < 8) problems.push('SEED_DEMO_PASSWORD precisa ter ao menos 8 caracteres');
  if (prod && seedDemo && (!e.SEED_DEMO_PASSWORD || e.SEED_DEMO_PASSWORD === DEV_SEED_PASSWORD || e.SEED_DEMO_PASSWORD.length < 12)) {
    problems.push('SEED_DEMO=true em produção exige SEED_DEMO_PASSWORD própria com ao menos 12 caracteres');
  }

  let bootstrapAdmin: AppConfig['bootstrapAdmin'] = null;
  if (e.BOOTSTRAP_ADMIN_EMAIL || e.BOOTSTRAP_ADMIN_PASSWORD) {
    if (!e.BOOTSTRAP_ADMIN_EMAIL || !e.BOOTSTRAP_ADMIN_PASSWORD) {
      problems.push('BOOTSTRAP_ADMIN_EMAIL e BOOTSTRAP_ADMIN_PASSWORD devem ser informados juntos');
    } else if (e.BOOTSTRAP_ADMIN_PASSWORD.length < 12) {
      problems.push('BOOTSTRAP_ADMIN_PASSWORD precisa ter ao menos 12 caracteres');
    } else {
      bootstrapAdmin = {
        email: e.BOOTSTRAP_ADMIN_EMAIL,
        password: e.BOOTSTRAP_ADMIN_PASSWORD,
        name: e.BOOTSTRAP_ADMIN_NAME ?? 'Administrador',
      };
    }
  }

  const corsOrigins = e.CORS_ORIGINS
    ? e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : DEFAULT_CORS_ORIGINS;
  for (const origin of corsOrigins) {
    if (!/^https?:\/\/[^/\s]+$/.test(origin)) problems.push(`CORS_ORIGINS: origem inválida "${origin}"`);
  }

  if (problems.length) throw new ConfigError(problems);

  const dataDir = e.DATA_DIR === 'memory://' ? 'memory://' : e.DATA_DIR ? path.resolve(e.DATA_DIR) : path.join(appRoot, 'data', 'pglite');
  const uploadDir = e.UPLOAD_DIR ? path.resolve(e.UPLOAD_DIR) : path.join(appRoot, 'uploads');

  return {
    env: e.NODE_ENV,
    port: e.PORT_API,
    host: e.HOST,
    jwtSecret,
    internalApiKey,
    jwtExpires: e.JWT_EXPIRES,
    databaseUrl: e.DATABASE_URL ?? null,
    dataDir,
    uploadDir,
    corsOrigins,
    seedDemo,
    seedDemoPassword,
    logLevel: e.LOG_LEVEL,
    rateLimitMax: e.RATE_LIMIT_MAX,
    authRateLimitMax: e.AUTH_RATE_LIMIT_MAX,
    trustProxy: e.TRUST_PROXY,
    bootstrapAdmin,
  };
}

/** Lista quais segredos estão usando os defaults inseguros de desenvolvimento (para aviso no log). */
export function insecureDefaultsInUse(c: AppConfig): string[] {
  const out: string[] = [];
  if (c.jwtSecret === DEV_JWT_SECRET) out.push('JWT_SECRET');
  if (c.internalApiKey === DEV_INTERNAL_API_KEY) out.push('INTERNAL_API_KEY');
  if (c.seedDemo && c.seedDemoPassword === DEV_SEED_PASSWORD) out.push('SEED_DEMO_PASSWORD');
  return out;
}
