import type { Sanction } from '@energia/contracts';
import type { Queryable } from '../db';
import { iso } from '../lib/sql';

interface Row {
  user_id: string;
  nickname: string;
  ends_at: Date;
  reason: string;
  by_name: string | null;
  created_at: Date;
}

export async function insertSanction(
  q: Queryable,
  s: { id: string; userId: string; endsAt: Date; reason: string; createdBy: string; reportId?: string },
): Promise<void> {
  await q.query(
    `INSERT INTO sanctions (id, user_id, type, ends_at, reason, created_by, report_id) VALUES ($1, $2, 'mute', $3, $4, $5, $6)`,
    [s.id, s.userId, s.endsAt, s.reason, s.createdBy, s.reportId ?? null],
  );
}

/** Sanções vigentes (não revogadas e ainda dentro do prazo). */
export async function listActiveSanctions(q: Queryable, now = new Date(), userId?: string): Promise<Sanction[]> {
  const params: unknown[] = [now];
  if (userId) params.push(userId);
  const r = await q.query<Row>(
    `SELECT s.user_id, u.nickname, s.ends_at, s.reason, c.name AS by_name, s.created_at
     FROM sanctions s JOIN users u ON u.id = s.user_id LEFT JOIN users c ON c.id = s.created_by
     WHERE s.revoked_at IS NULL AND s.ends_at > $1 ${userId ? 'AND s.user_id = $2' : ''}
     ORDER BY s.ends_at DESC`,
    params,
  );
  return r.rows.map((x) => ({
    userId: x.user_id,
    nickname: x.nickname,
    type: 'mute',
    until: iso(x.ends_at),
    reason: x.reason,
    by: x.by_name ?? 'Usuário removido',
    createdAt: iso(x.created_at),
  }));
}

export async function mutedUntil(q: Queryable, userId: string, now = new Date()): Promise<Date | null> {
  const r = await q.query<{ until: Date | null }>(
    'SELECT max(ends_at) AS until FROM sanctions WHERE user_id = $1 AND revoked_at IS NULL AND ends_at > $2',
    [userId, now],
  );
  return r.rows[0]?.until ?? null;
}

export async function mutedUserIds(q: Queryable, now = new Date()): Promise<Set<string>> {
  const r = await q.query<{ user_id: string }>('SELECT DISTINCT user_id FROM sanctions WHERE revoked_at IS NULL AND ends_at > $1', [now]);
  return new Set(r.rows.map((x) => x.user_id));
}

export async function revokeSanctions(q: Queryable, userId: string, by: string, now = new Date()): Promise<number> {
  const r = await q.query(
    'UPDATE sanctions SET revoked_at = $3, revoked_by = $2 WHERE user_id = $1 AND revoked_at IS NULL AND ends_at > $3',
    [userId, by, now],
  );
  return r.rowCount;
}

/** Retenção: sanções encerradas (vencidas ou revogadas) antes de `before`. */
export async function deleteOldSanctions(q: Queryable, before: Date): Promise<number> {
  const r = await q.query('DELETE FROM sanctions WHERE COALESCE(revoked_at, ends_at) < $1', [before]);
  return r.rowCount;
}
