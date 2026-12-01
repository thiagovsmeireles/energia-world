/**
 * CLI: aplica as migrations no banco configurado (DATABASE_URL ou PGlite em DATA_DIR).
 * Uso: npm run migrate -w @energia/api
 */
import { ConfigError, loadConfig } from '../config';
import { migrationsDir } from '../paths';
import { createDb } from './index';
import { runMigrations } from './migrate';

async function main(): Promise<void> {
  const config = loadConfig();
  const db = await createDb(config);
  try {
    const applied = await runMigrations(db, migrationsDir());
    process.stdout.write(
      applied.length ? `Migrations aplicadas (${db.kind}): ${applied.join(', ')}\n` : `Nenhuma migration pendente (${db.kind}).\n`,
    );
  } finally {
    await db.close();
  }
}

main().catch((err: unknown) => {
  const msg = err instanceof ConfigError ? err.message : err instanceof Error ? err.message : String(err);
  process.stderr.write(`Falha ao aplicar migrations: ${msg}\n`);
  process.exit(1);
});
