import type { AppConfig } from '../config';
import { createPgliteDb } from './pglite';
import { createPostgresDb } from './postgres';
import type { Db } from './types';

export type { Db, Queryable, QueryResult, StorageKind } from './types';

/** PostgreSQL quando DATABASE_URL existir; caso contrário PGlite em DATA_DIR. */
export function createDb(config: Pick<AppConfig, 'databaseUrl' | 'dataDir'>): Promise<Db> {
  return config.databaseUrl ? createPostgresDb(config.databaseUrl) : createPgliteDb(config.dataDir);
}
