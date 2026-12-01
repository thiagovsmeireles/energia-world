import type { Mission } from '@energia/missions';
import type { ContentStatus } from '@energia/shared';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

interface Row {
  id: string;
  data: Mission;
  status: ContentStatus;
  version: number;
}

/** O status autoritativo é a coluna; o JSON é sobreposto para manter coerência. */
const toMission = (r: Row): Mission => ({ ...r.data, id: r.id, status: r.status });

export async function listMissions(q: Queryable, onlyPublished: boolean): Promise<Mission[]> {
  const r = await q.query<Row>(
    `SELECT id, data, status, version FROM missions ${onlyPublished ? `WHERE status = 'PUBLICADO'` : ''} ORDER BY id`,
  );
  return r.rows.map(toMission);
}

export async function getMission(q: Queryable, id: string, forUpdate = false): Promise<(Mission & { version: number }) | null> {
  const r = await q.query<Row>(`SELECT id, data, status, version FROM missions WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  const row = r.rows[0];
  return row ? { ...toMission(row), version: row.version } : null;
}

/** Insere se não existir (seed idempotente nunca sobrescreve edições). Retorna true se inseriu. */
export async function insertMissionIfAbsent(q: Queryable, m: Mission, userId: string | null): Promise<boolean> {
  const r = await q.query(
    `INSERT INTO missions (id, data, status, updated_by) VALUES ($1, $2::jsonb, $3, $4) ON CONFLICT (id) DO NOTHING`,
    [m.id, json(m), m.status, userId],
  );
  return r.rowCount > 0;
}

export async function updateMission(q: Queryable, m: Mission, userId: string): Promise<number> {
  const r = await q.query<{ version: number }>(
    `UPDATE missions SET data = $2::jsonb, status = $3, version = version + 1, updated_by = $4, updated_at = now()
     WHERE id = $1 RETURNING version`,
    [m.id, json(m), m.status, userId],
  );
  return r.rows[0]?.version ?? 0;
}

export async function setMissionStatus(q: Queryable, id: string, status: ContentStatus, userId: string): Promise<void> {
  await q.query(
    `UPDATE missions SET status = $2, data = jsonb_set(data, '{status}', to_jsonb($2::text)), updated_by = $3, updated_at = now()
     WHERE id = $1`,
    [id, status, userId],
  );
}

export async function existingMissionIds(q: Queryable, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const r = await q.query<{ id: string }>(`SELECT id FROM missions WHERE id IN (SELECT jsonb_array_elements_text($1::jsonb))`, [json(ids)]);
  return new Set(r.rows.map((x) => x.id));
}

export async function countMissionsByStatus(q: Queryable, status: ContentStatus): Promise<number> {
  const r = await q.query<{ n: number }>('SELECT count(*)::int AS n FROM missions WHERE status = $1', [status]);
  return r.rows[0]?.n ?? 0;
}
