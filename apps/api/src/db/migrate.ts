import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Db } from './types';

const MIGRATION_LOCK_KEY = 7_272_701;
const FILE_RE = /^\d{3}_[\w-]+\.sql$/;

/**
 * Aplica, em ordem, as migrations NNN_nome.sql ainda não registradas em schema_migrations.
 * Tudo roda numa única transação protegida por advisory lock (seguro com várias instâncias).
 * Retorna os nomes aplicados nesta execução.
 */
export async function runMigrations(db: Db, dir: string): Promise<string[]> {
  const files = (await readdir(dir)).filter((f) => FILE_RE.test(f)).sort();
  const sources = await Promise.all(files.map(async (f) => ({ name: f, sql: await readFile(path.join(dir, f), 'utf8') })));
  return db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_KEY]);
    await tx.exec(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const done = new Set((await tx.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    const applied: string[] = [];
    for (const m of sources) {
      if (done.has(m.name)) continue;
      await tx.exec(m.sql);
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [m.name]);
      applied.push(m.name);
    }
    return applied;
  });
}
