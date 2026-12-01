import type { BlockView, FriendView } from '@energia/contracts';
import type { Queryable } from '../db';
import { iso } from '../lib/sql';

export interface FriendshipRow {
  requester_id: string;
  addressee_id: string;
  status: 'PENDENTE' | 'ACEITO';
  created_at: Date;
  updated_at: Date;
}

/** Amizade entre dois usuários, em qualquer direção. */
export async function findFriendship(q: Queryable, a: string, b: string): Promise<FriendshipRow | null> {
  const r = await q.query<FriendshipRow>(
    `SELECT requester_id, addressee_id, status, created_at, updated_at FROM friendships
     WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
    [a, b],
  );
  return r.rows[0] ?? null;
}

export async function insertFriendRequest(q: Queryable, requester: string, addressee: string): Promise<void> {
  await q.query(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'PENDENTE')`, [requester, addressee]);
}

export async function acceptFriendship(q: Queryable, requester: string, addressee: string): Promise<void> {
  await q.query(`UPDATE friendships SET status = 'ACEITO', updated_at = now() WHERE requester_id = $1 AND addressee_id = $2`, [
    requester,
    addressee,
  ]);
}

export async function deleteFriendship(q: Queryable, a: string, b: string): Promise<number> {
  const r = await q.query(
    `DELETE FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
    [a, b],
  );
  return r.rowCount;
}

export function toFriendView(me: string, f: FriendshipRow, nickname: string): FriendView {
  const other = f.requester_id === me ? f.addressee_id : f.requester_id;
  const status: FriendView['status'] =
    f.status === 'ACEITO' ? 'ACEITO' : f.requester_id === me ? 'PENDENTE_ENVIADO' : 'PENDENTE_RECEBIDO';
  return { userId: other, nickname, status, since: iso(f.status === 'ACEITO' ? f.updated_at : f.created_at) };
}

/** Amizades e pedidos do usuário com contas utilizáveis. */
export async function listFriends(q: Queryable, me: string): Promise<FriendView[]> {
  const r = await q.query<FriendshipRow & { nickname: string }>(
    `SELECT f.requester_id, f.addressee_id, f.status, f.created_at, f.updated_at, u.nickname
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
     WHERE (f.requester_id = $1 OR f.addressee_id = $1) AND u.active AND u.anonymized_at IS NULL
     ORDER BY lower(u.nickname)`,
    [me],
  );
  return r.rows.map((row) => toFriendView(me, row, row.nickname));
}

export async function deleteAllFriendships(q: Queryable, userId: string): Promise<void> {
  await q.query('DELETE FROM friendships WHERE requester_id = $1 OR addressee_id = $1', [userId]);
}

// ── Bloqueios ──

export async function insertBlock(q: Queryable, blocker: string, blocked: string): Promise<void> {
  await q.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [blocker, blocked]);
}

export async function deleteBlock(q: Queryable, blocker: string, blocked: string): Promise<number> {
  return (await q.query('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [blocker, blocked])).rowCount;
}

export async function isBlockedEitherWay(q: Queryable, a: string, b: string): Promise<boolean> {
  const r = await q.query(
    'SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)',
    [a, b],
  );
  return r.rows.length > 0;
}

export async function listBlocks(q: Queryable, me: string): Promise<BlockView[]> {
  const r = await q.query<{ blocked_id: string; nickname: string }>(
    `SELECT b.blocked_id, u.nickname FROM blocks b JOIN users u ON u.id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY lower(u.nickname)`,
    [me],
  );
  return r.rows.map((x) => ({ userId: x.blocked_id, nickname: x.nickname }));
}

export async function blockedIds(q: Queryable, me: string): Promise<string[]> {
  const r = await q.query<{ blocked_id: string }>('SELECT blocked_id FROM blocks WHERE blocker_id = $1 ORDER BY blocked_id', [me]);
  return r.rows.map((x) => x.blocked_id);
}

export async function deleteAllBlocks(q: Queryable, userId: string): Promise<void> {
  await q.query('DELETE FROM blocks WHERE blocker_id = $1 OR blocked_id = $1', [userId]);
}
