import { mkdir } from 'node:fs/promises';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import type { Db, Queryable } from './types';

type PgliteTarget = Pick<PGlite, 'query' | 'exec'> | Transaction;

function wrap(target: PgliteTarget): Queryable {
  return {
    async query<T>(sql: string, params: readonly unknown[] = []) {
      const r = await target.query<T>(sql, [...params]);
      return { rows: r.rows, rowCount: r.rowCount ?? r.affectedRows ?? r.rows.length };
    },
    async exec(sql: string) {
      await target.exec(sql);
    },
  };
}

/**
 * PGlite (PostgreSQL em WASM) — persistência local sem servidor externo.
 * dataDir = diretório em disco, ou 'memory://' para banco efêmero (testes).
 * Atenção: um diretório PGlite só pode ser aberto por UM processo por vez.
 */
export async function createPgliteDb(dataDir: string): Promise<Db> {
  const memory = dataDir === 'memory://';
  if (!memory) await mkdir(dataDir, { recursive: true });
  const pg = memory ? new PGlite() : new PGlite(dataDir);
  await pg.waitReady;
  const base = wrap(pg);
  return {
    kind: 'pglite',
    query: base.query,
    exec: base.exec,
    transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))),
    close: async () => {
      if (!pg.closed) await pg.close();
    },
  };
}
