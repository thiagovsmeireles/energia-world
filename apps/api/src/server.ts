import { buildApp } from './app';
import { ConfigError, insecureDefaultsInUse, loadConfig } from './config';

/** Ponto de entrada: valida a configuração, sobe a API e encerra de forma graciosa em SIGINT/SIGTERM. */
async function main(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp({ config });

  const insecure = insecureDefaultsInUse(config);
  if (insecure.length) {
    app.log.warn({ insecure }, 'Usando valores padrão INSEGUROS de desenvolvimento. Nunca use em produção.');
  }

  let closing = false;
  const shutdown = (signal: string): void => {
    if (closing) return;
    closing = true;
    app.log.info({ signal }, 'encerrando a API');
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();
    app
      .close()
      .then(() => process.exit(0))
      .catch((err: unknown) => {
        app.log.error({ err }, 'falha ao encerrar');
        process.exit(1);
      });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  await app.listen({ port: config.port, host: config.host });
}

main().catch((err: unknown) => {
  const msg = err instanceof ConfigError ? err.message : err instanceof Error ? err.stack ?? err.message : String(err);
  process.stderr.write(`Falha ao iniciar a API: ${msg}\n`);
  process.exit(1);
});
