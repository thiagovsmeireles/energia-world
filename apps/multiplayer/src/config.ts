import { DEFAULT_PORTS, DEFAULT_URLS } from '@energia/contracts';
import { PRODUCT_VERSION } from '@energia/shared';
import { parseLogLevel, type LogLevel } from './services/logger';

/**
 * Configuração do servidor multiplayer (variáveis de ambiente).
 *
 * Os valores padrão de desenvolvimento abaixo são PROPOSITALMENTE inseguros e iguais aos da API
 * (para que o JWT emitido pela API em dev seja aceito aqui). Em NODE_ENV=production eles são RECUSADOS.
 */
export const DEV_JWT_SECRET = 'dev-only-insecure-jwt-secret-change-me-0000000000';
export const DEV_INTERNAL_API_KEY = 'dev-only-insecure-internal-key';

/** Marcadores de valores de exemplo/placeholder que nunca podem ir para produção. */
const PLACEHOLDER_RE = /(dev-only|insecure|change-?me|substitua|example|exemplo)/i;
const MIN_JWT_SECRET_LENGTH = 32;
const MIN_INTERNAL_KEY_LENGTH = 24;

export interface Config {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  host: string;
  jwtSecret: string;
  internalApiKey: string;
  apiUrl: string;
  apiTimeoutMs: number;
  /** null → presença local (processo único). */
  redisUrl: string | null;
  /** null → reflete a origem da requisição (padrão do Colyseus; adequado para desenvolvimento). */
  corsOrigins: string[] | null;
  reconnectWindowSec: number;
  logLevel: LogLevel;
  version: string;
  /** Avisos não fatais gerados ao carregar a configuração (ex.: segredo de dev em uso). */
  warnings: string[];
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

type Env = Record<string, string | undefined>;

function intFrom(env: Env, key: string, fallback: number, min: number, max: number): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ConfigError(`${key} inválido: use um inteiro entre ${min} e ${max}.`);
  }
  return n;
}

function secretFrom(env: Env, key: string, devDefault: string, minLength: number, isProduction: boolean, warnings: string[]): string {
  const raw = env[key]?.trim();
  if (isProduction) {
    if (!raw) throw new ConfigError(`${key} é obrigatório em produção.`);
    if (raw === devDefault || PLACEHOLDER_RE.test(raw)) {
      throw new ConfigError(`${key} contém um valor de desenvolvimento/exemplo e é recusado em produção.`);
    }
    if (raw.length < minLength) throw new ConfigError(`${key} deve ter pelo menos ${minLength} caracteres em produção.`);
    return raw;
  }
  if (!raw) {
    warnings.push(`${key} não definido: usando valor INSEGURO de desenvolvimento.`);
    return devDefault;
  }
  return raw;
}

function urlFrom(env: Env, key: string, fallback: string, protocols: string[]): string {
  const raw = env[key]?.trim() || fallback;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new ConfigError(`${key} não é uma URL válida.`);
  }
  if (!protocols.includes(parsed.protocol)) throw new ConfigError(`${key} deve usar ${protocols.join(' ou ')}.`);
  return raw.replace(/\/+$/, '');
}

export function loadConfig(env: Env = process.env): Config {
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  const isProduction = nodeEnv === 'production';
  const warnings: string[] = [];

  const redisRaw = env.REDIS_URL?.trim();
  const corsRaw = env.CORS_ORIGINS?.trim();
  const corsOrigins = corsRaw ? corsRaw.split(',').map((o) => o.trim()).filter(Boolean) : null;
  if (isProduction && !corsOrigins) warnings.push('CORS_ORIGINS não definido: o matchmaking aceitará qualquer origem.');

  return {
    nodeEnv,
    isProduction,
    port: intFrom(env, 'PORT_MULTIPLAYER', DEFAULT_PORTS.multiplayer, 0, 65535),
    host: env.HOST?.trim() || '127.0.0.1',
    jwtSecret: secretFrom(env, 'JWT_SECRET', DEV_JWT_SECRET, MIN_JWT_SECRET_LENGTH, isProduction, warnings),
    internalApiKey: secretFrom(env, 'INTERNAL_API_KEY', DEV_INTERNAL_API_KEY, MIN_INTERNAL_KEY_LENGTH, isProduction, warnings),
    apiUrl: urlFrom(env, 'API_URL', DEFAULT_URLS.api, ['http:', 'https:']),
    apiTimeoutMs: intFrom(env, 'API_TIMEOUT_MS', 2500, 200, 30_000),
    redisUrl: redisRaw ? urlFrom(env, 'REDIS_URL', redisRaw, ['redis:', 'rediss:']) : null,
    corsOrigins,
    reconnectWindowSec: intFrom(env, 'RECONNECT_WINDOW_SEC', 20, 1, 300),
    logLevel: parseLogLevel(env.LOG_LEVEL?.trim(), 'info'),
    version: PRODUCT_VERSION,
    warnings,
  };
}
