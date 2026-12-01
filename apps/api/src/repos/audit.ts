import { randomUUID } from 'node:crypto';
import type { AuditEntry, Role } from '@energia/shared';
import type { Queryable } from '../db';
import { iso, json } from '../lib/sql';

interface Row {
  id: string;
  created_at: Date;
  actor_id: string;
  actor_role: Role;
  action: string;
  target: string;
  details: Record<string, unknown> | null;
}

/**
 * Registra uma ação administrativa. Os detalhes devem conter apenas ids e nomes de campos
 * (nunca senhas, tokens ou dados pessoais desnecessários).
 */
export async function insertAudit(
  q: Queryable,
  e: { actorId: string; actorRole: Role; action: string; target: string; details?: Record<string, unknown> },
): Promise<void> {
  await q.query(
    'INSERT INTO audit_log (id, actor_id, actor_role, action, target, details) VALUES ($1, $2, $3, $4, $5, $6::jsonb)',
    [randomUUID(), e.actorId, e.actorRole, e.action, e.target, e.details ? json(e.details) : null],
  );
}

export interface AuditFilter {
  limit: number;
  action?: string;
  actorId?: string;
}

export async function listAudit(q: Queryable, f: AuditFilter): Promise<AuditEntry[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.action) {
    // 'library' casa 'library' e 'library.*' (a validação de entrada impede curingas do LIKE).
    params.push(f.action);
    where.push(`(action = $${params.length} OR action LIKE $${params.length} || '.%')`);
  }
  if (f.actorId) {
    params.push(f.actorId);
    where.push(`actor_id = $${params.length}`);
  }
  params.push(f.limit);
  const r = await q.query<Row>(
    `SELECT id, created_at, actor_id, actor_role, action, target, details FROM audit_log
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC, id LIMIT $${params.length}`,
    params,
  );
  return r.rows.map((x) => {
    const entry: AuditEntry = { id: x.id, at: iso(x.created_at), actorId: x.actor_id, actorRole: x.actor_role, action: x.action, target: x.target };
    if (x.details) entry.details = x.details;
    return entry;
  });
}

export async function deleteOldAudit(q: Queryable, before: Date): Promise<number> {
  return (await q.query('DELETE FROM audit_log WHERE created_at < $1', [before])).rowCount;
}
