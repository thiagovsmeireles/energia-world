import pg from 'pg';
import type { Db, Queryable } from './types';

type PgTarget = Pick<pg.Pool, 'query'> | Pick<pg.PoolClient, 'query'>;

function wrap(target: PgTarget): Queryable {
  return {
    async query<T>(sql: string, params: readonly unknown[] = []) {
      const r = await target.query(sql, [...params]);
      return { rows: r.rows as T[], rowCount: r.rowCount ?? r.rows.length };
    },
    async exec(sql: string) {
      // Sem parâmetros o pg usa o protocolo simples, que aceita múltiplos comandos (migrations).
      await target.query(sql);
    },
  };
}

/** PostgreSQL real via pool `pg` (usado quando DATABASE_URL está definido). */
export async function createPostgresDb(connectionString: string): Promise<Db> {
  const pool = new pg.Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 });
  // Falha cedo se o banco estiver inacessível.
  await pool.query('SELECT 1');
  const base = wrap(pool);
  return {
    kind: 'postgres',
    query: base.query,
    exec: base.exec,
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrap(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
