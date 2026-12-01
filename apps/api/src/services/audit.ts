import type { Actor } from '../context';
import type { Queryable } from '../db';
import { insertAudit } from '../repos/audit';

/** Atalho para registrar uma ação administrativa do ator autenticado. */
export function audit(q: Queryable, actor: Actor, action: string, target: string, details?: Record<string, unknown>): Promise<void> {
  return insertAudit(q, { actorId: actor.id, actorRole: actor.role, action, target, details });
}
