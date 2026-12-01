/**
 * Logger mínimo do servidor multiplayer.
 *
 * Regras de LGPD/segurança: nunca registrar tokens, senhas, chaves internas nem o
 * conteúdo de mensagens de chat. Registre apenas eventos operacionais.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

export function parseLogLevel(raw: string | undefined, fallback: LogLevel): LogLevel {
  return raw && raw in ORDER ? (raw as LogLevel) : fallback;
}

export function createLogger(level: LogLevel = 'info', scope = 'multiplayer'): Logger {
  const min = ORDER[level];
  const write = (lvl: Exclude<LogLevel, 'silent'>, message: string, meta?: Record<string, unknown>) => {
    if (ORDER[lvl] < min) return;
    const line = `${new Date().toISOString()} [${scope}] ${lvl.toUpperCase()} ${message}${meta ? ' ' + JSON.stringify(meta) : ''}`;
    if (lvl === 'error') console.error(line);
    else if (lvl === 'warn') console.warn(line);
    else console.info(line);
  };
  return {
    debug: (m, meta) => write('debug', m, meta),
    info: (m, meta) => write('info', m, meta),
    warn: (m, meta) => write('warn', m, meta),
    error: (m, meta) => write('error', m, meta),
  };
}

/** Logger que descarta tudo (testes). */
export const silentLogger: Logger = createLogger('silent');
