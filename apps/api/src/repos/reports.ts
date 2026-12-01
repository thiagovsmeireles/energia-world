import type { Report } from '@energia/shared';
import type { Queryable } from '../db';
import { iso } from '../lib/sql';

interface Row {
  id: string;
  created_at: Date;
  reporter_id: string;
  target_id: string;
  message_id: string | null;
  message_excerpt: string | null;
  reason: string;
  status: Report['status'];
}

const COLS = 'id, created_at, reporter_id, target_id, message_id, message_excerpt, reason, status';

export function toReport(r: Row): Report {
  const out: Report = { id: r.id, at: iso(r.created_at), reporterId: r.reporter_id, targetId: r.target_id, reason: r.reason, status: r.status };
  if (r.message_id) out.messageId = r.message_id;
  if (r.message_excerpt) out.messageExcerpt = r.message_excerpt;
  return out;
}

export interface NewReport {
  id: string;
  reporterId: string;
  targetId: string;
  messageId?: string;
  excerpt?: string;
  reason: string;
  source: 'jogador' | 'chat';
}

export async function insertReport(q: Queryable, n: NewReport): Promise<Report> {
  const r = await q.query<Row>(
    `INSERT INTO reports (id, reporter_id, target_id, message_id, message_excerpt, reason, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLS}`,
    [n.id, n.reporterId, n.targetId, n.messageId ?? null, n.excerpt ?? null, n.reason, n.source],
  );
  return toReport(r.rows[0]!);
}

export async function listReports(q: Queryable, status?: Report['status']): Promise<Report[]> {
  const r = status
    ? await q.query<Row>(`SELECT ${COLS} FROM reports WHERE status = $1 ORDER BY created_at DESC, id LIMIT 1000`, [status])
    : await q.query<Row>(`SELECT ${COLS} FROM reports ORDER BY created_at DESC, id LIMIT 1000`);
  return r.rows.map(toReport);
}

export async function listReportsByReporter(q: Queryable, reporterId: string): Promise<Report[]> {
  const r = await q.query<Row>(`SELECT ${COLS} FROM reports WHERE reporter_id = $1 ORDER BY created_at DESC, id`, [reporterId]);
  return r.rows.map(toReport);
}

export async function findReport(q: Queryable, id: string, forUpdate = false): Promise<Report | null> {
  const r = await q.query<Row>(`SELECT ${COLS} FROM reports WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  return r.rows[0] ? toReport(r.rows[0]) : null;
}

export async function resolveReport(q: Queryable, id: string, status: Report['status'], note: string | null, by: string): Promise<Report> {
  const closed = status === 'PROCEDENTE' || status === 'IMPROCEDENTE';
  const r = await q.query<Row>(
    `UPDATE reports SET status = $2, resolution_note = COALESCE($3, resolution_note), resolved_by = $4,
       resolved_at = CASE WHEN $5 THEN now() ELSE NULL END
     WHERE id = $1 RETURNING ${COLS}`,
    [id, status, note, by, closed],
  );
  return toReport(r.rows[0]!);
}

export async function countOpenReports(q: Queryable): Promise<number> {
  const r = await q.query<{ n: number }>(`SELECT count(*)::int AS n FROM reports WHERE status IN ('ABERTA', 'EM_ANALISE')`);
  return r.rows[0]?.n ?? 0;
}

/** Minimização na anonimização: remove trechos de mensagens que envolvam o titular. */
export async function clearExcerptsOf(q: Queryable, userId: string): Promise<void> {
  await q.query('UPDATE reports SET message_excerpt = NULL WHERE reporter_id = $1 OR target_id = $1', [userId]);
}

/** Retenção: denúncias encerradas (PROCEDENTE/IMPROCEDENTE) resolvidas antes de `before`. */
export async function deleteClosedReports(q: Queryable, before: Date): Promise<number> {
  const r = await q.query(
    `DELETE FROM reports WHERE status IN ('PROCEDENTE', 'IMPROCEDENTE') AND COALESCE(resolved_at, created_at) < $1`,
    [before],
  );
  return r.rowCount;
}
