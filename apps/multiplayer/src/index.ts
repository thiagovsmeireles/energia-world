import { ConfigError, loadConfig } from './config';
import { createLogger } from './services/logger';
import { startMultiplayer } from './server';

/**
 * Ponto de entrada do servidor multiplayer (ENERGIA WORLD).
 * Sobe HTTP (GET /health) + Colyseus na mesma porta (PORT_MULTIPLAYER, padrão 2567).
 */
async function main(): Promise<void> {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      createLogger('error').error(`Configuração inválida: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }
  const logger = createLogger(config.logLevel);
  const app = await startMultiplayer(config, { gracefulSignals: true });
  logger.info(`Servidor multiplayer em http://${config.host}:${app.port} (presença: ${app.presenceKind}, ambiente: ${config.nodeEnv})`);
}

main().catch((err: unknown) => {
  createLogger('error').error('Falha ao iniciar o servidor multiplayer.', { reason: (err as Error).message });
  process.exit(1);
});
