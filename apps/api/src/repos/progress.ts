import { normalizeProgress } from '@energia/game-core';
import type { PlayerProgress } from '@energia/shared';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

export interface ProgressRecord {
  progress: PlayerProgress;
  kitClaimedAt: Date | null;
}

interface Row {
  data: PlayerProgress;
  kit_claimed_at: Date | null;
}

/** forUpdate=true bloqueia a linha até o fim da transação (atualizações concorrentes de XP). */
export async function getProgress(q: Queryable, userId: string, forUpdate = false): Promise<ProgressRecord | null> {
  const r = await q.query<Row>(
    `SELECT data, kit_claimed_at FROM progress WHERE user_id = $1${forUpdate ? ' FOR UPDATE' : ''}`,
    [userId],
  );
  const row = r.rows[0];
  return row ? { progress: normalizeProgress({ ...row.data, userId }), kitClaimedAt: row.kit_claimed_at } : null;
}

export async function insertProgress(q: Queryable, p: PlayerProgress): Promise<void> {
  await q.query('INSERT INTO progress (user_id, xp, level, data) VALUES ($1, $2, $3, $4::jsonb)', [p.userId, p.xp, p.level, json(p)]);
}

export async function saveProgress(q: Queryable, p: PlayerProgress, opts: { kitClaimedAt?: Date } = {}): Promise<void> {
  await q.query(
    `UPDATE progress SET xp = $2, level = $3, data = $4::jsonb, updated_at = now(),
       kit_claimed_at = COALESCE($5, kit_claimed_at)
     WHERE user_id = $1`,
    [p.userId, p.xp, p.level, json(p), opts.kitClaimedAt ?? null],
  );
}

export interface ProgressWithUser {
  userId: string;
  teamId: string | null;
  progress: PlayerProgress;
}

/** Progresso de todas as contas utilizáveis (indicadores agregados). */
export async function listActiveProgress(q: Queryable): Promise<ProgressWithUser[]> {
  const r = await q.query<{ user_id: string; team_id: string | null; data: PlayerProgress }>(
    `SELECT p.user_id, u.team_id, p.data FROM progress p JOIN users u ON u.id = p.user_id
     WHERE u.active AND u.anonymized_at IS NULL`,
  );
  return r.rows.map((x) => ({ userId: x.user_id, teamId: x.team_id, progress: normalizeProgress({ ...x.data, userId: x.user_id }) }));
}
