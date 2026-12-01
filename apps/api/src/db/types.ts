/**
 * Abstração mínima de banco de dados. O MESMO SQL roda em PostgreSQL real (pg) e em PGlite
 * (PostgreSQL compilado para WASM). Convenções para portabilidade:
 *  - contagens com ::int e médias com ::float8 (pg devolve bigint/numeric como string);
 *  - parâmetros jsonb sempre enviados como JSON.stringify(...) com cast $n::jsonb;
 *  - UUIDs gerados em TypeScript (crypto.randomUUID()).
 */
export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

export type StorageKind = 'pglite' | 'postgres';

export interface Db extends Queryable {
  readonly kind: StorageKind;
  /** Executa fn dentro de BEGIN/COMMIT (ROLLBACK em erro). Dentro de fn use SOMENTE o `tx` recebido. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
