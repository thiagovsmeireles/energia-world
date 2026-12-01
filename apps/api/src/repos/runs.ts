import type { Mission, MissionRun } from '@energia/missions';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

/** ABANDONADA é um estado interno da tabela (o MissionRun permanece como estava). */
export type RunRowStatus = MissionRun['status'] | 'ABANDONADA';

export interface RunRow {
  id: string;
  user_id: string;
  mission_id: string;
  mission_snapshot: Mission;
  run: MissionRun;
  status: RunRowStatus;
}

const COLS = 'id, user_id, mission_id, mission_snapshot, run, status';

export async function insertRun(q: Queryable, r: { id: string; userId: string; mission: Mission; run: MissionRun }): Promise<void> {
  await q.query(
    `INSERT INTO mission_runs (id, user_id, mission_id, mission_snapshot, run, status) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)`,
    [r.id, r.userId, r.mission.id, json(r.mission), json(r.run), r.run.status],
  );
}

/** Busca sempre restrita ao dono (proteção contra IDOR). */
export async function findRunForUser(q: Queryable, id: string, userId: string, forUpdate = false): Promise<RunRow | null> {
  const r = await q.query<RunRow>(
    `SELECT ${COLS} FROM mission_runs WHERE id = $1 AND user_id = $2${forUpdate ? ' FOR UPDATE' : ''}`,
    [id, userId],
  );
  return r.rows[0] ?? null;
}

export async function listActiveRuns(q: Queryable, userId: string): Promise<RunRow[]> {
  const r = await q.query<RunRow>(`SELECT ${COLS} FROM mission_runs WHERE user_id = $1 AND status = 'ATIVA' ORDER BY started_at`, [userId]);
  return r.rows;
}

export async function abandonActiveRuns(q: Queryable, userId: string, missionId: string): Promise<number> {
  const r = await q.query(
    `UPDATE mission_runs SET status = 'ABANDONADA', updated_at = now(), finished_at = now()
     WHERE user_id = $1 AND mission_id = $2 AND status = 'ATIVA'`,
    [userId, missionId],
  );
  return r.rowCount;
}

export async function saveRun(q: Queryable, id: string, run: MissionRun, status: RunRowStatus): Promise<void> {
  const finished = status !== 'ATIVA';
  await q.query(
    `UPDATE mission_runs SET run = $2::jsonb, status = $3, updated_at = now(), finished_at = CASE WHEN $4 THEN now() ELSE finished_at END
     WHERE id = $1`,
    [id, json(run), status, finished],
  );
}

/** Retenção: remove execuções ATIVAS/ABANDONADAS sem atividade desde `before`. */
export async function deleteStaleRuns(q: Queryable, before: Date): Promise<number> {
  const r = await q.query(`DELETE FROM mission_runs WHERE status IN ('ATIVA', 'ABANDONADA') AND updated_at < $1`, [before]);
  return r.rowCount;
}
