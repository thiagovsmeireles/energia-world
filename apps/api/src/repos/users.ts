import type { Role, UserPublic } from '@energia/shared';
import type { Queryable } from '../db';
import { buildSet, json } from '../lib/sql';

export interface UserRow {
  id: string;
  /** Login do jogador (null em contas antigas criadas apenas com e-mail). */
  username: string | null;
  email: string;
  password_hash: string;
  name: string;
  nickname: string;
  role: Role;
  team_id: string | null;
  active: boolean;
  tokens_valid_after: Date | null;
  created_at: Date;
  last_seen_at: Date | null;
  anonymized_at: Date | null;
}

const COLS =
  'id, username, email, password_hash, name, nickname, role, team_id, active, tokens_valid_after, created_at, last_seen_at, anonymized_at';

export function toUserPublic(u: UserRow): UserPublic {
  return { id: u.id, username: u.username, email: u.email, name: u.name, nickname: u.nickname, role: u.role, teamId: u.team_id, active: u.active };
}

/** Conta utilizável: ativa e não anonimizada. */
export const isUsable = (u: UserRow): boolean => u.active && !u.anonymized_at;

export async function findUserById(q: Queryable, id: string): Promise<UserRow | null> {
  const r = await q.query<UserRow>(`SELECT ${COLS} FROM users WHERE id = $1`, [id]);
  return r.rows[0] ?? null;
}

export async function findUserByEmail(q: Queryable, email: string): Promise<UserRow | null> {
  const r = await q.query<UserRow>(`SELECT ${COLS} FROM users WHERE lower(email) = lower($1)`, [email.trim()]);
  return r.rows[0] ?? null;
}

/** Login por usuário, e-mail ou apelido (prioriza usuário, depois e-mail, depois apelido). */
export async function findUserByLogin(q: Queryable, identifier: string): Promise<UserRow | null> {
  const r = await q.query<UserRow>(
    `SELECT ${COLS} FROM users
     WHERE lower(username) = lower($1) OR lower(email) = lower($1) OR lower(nickname) = lower($1)
     ORDER BY CASE WHEN lower(username) = lower($1) THEN 0 WHEN lower(email) = lower($1) THEN 1 ELSE 2 END
     LIMIT 1`,
    [identifier.trim()],
  );
  return r.rows[0] ?? null;
}

export async function usernameTaken(q: Queryable, username: string, exceptId?: string): Promise<boolean> {
  const r = await q.query(`SELECT 1 FROM users WHERE lower(username) = lower($1) AND id <> $2`, [
    username.trim(),
    exceptId ?? '00000000-0000-0000-0000-000000000000',
  ]);
  return r.rows.length > 0;
}

export async function findUserByNickname(q: Queryable, nickname: string): Promise<UserRow | null> {
  const r = await q.query<UserRow>(`SELECT ${COLS} FROM users WHERE lower(nickname) = lower($1)`, [nickname.trim()]);
  return r.rows[0] ?? null;
}

export async function emailTaken(q: Queryable, email: string, exceptId?: string): Promise<boolean> {
  const r = await q.query(`SELECT 1 FROM users WHERE lower(email) = lower($1) AND id <> $2`, [
    email.trim(),
    exceptId ?? '00000000-0000-0000-0000-000000000000',
  ]);
  return r.rows.length > 0;
}

export async function nicknameTaken(q: Queryable, nickname: string, exceptId?: string): Promise<boolean> {
  const r = await q.query(`SELECT 1 FROM users WHERE lower(nickname) = lower($1) AND id <> $2`, [
    nickname.trim(),
    exceptId ?? '00000000-0000-0000-0000-000000000000',
  ]);
  return r.rows.length > 0;
}

export interface NewUser {
  id: string;
  username?: string | null;
  email: string;
  passwordHash: string;
  name: string;
  nickname: string;
  role: Role;
  teamId: string | null;
}

export async function insertUser(q: Queryable, u: NewUser): Promise<UserRow> {
  const r = await q.query<UserRow>(
    `INSERT INTO users (id, username, email, password_hash, name, nickname, role, team_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLS}`,
    [u.id, u.username?.trim() ?? null, u.email.trim(), u.passwordHash, u.name.trim(), u.nickname.trim(), u.role, u.teamId],
  );
  return r.rows[0]!;
}

export interface UserPatch {
  username?: string | null;
  email?: string;
  name?: string;
  nickname?: string;
  role?: Role;
  teamId?: string | null;
  active?: boolean;
  passwordHash?: string;
  tokensValidAfter?: Date;
  anonymizedAt?: Date;
}

export async function updateUser(q: Queryable, id: string, patch: UserPatch): Promise<UserRow | null> {
  const { clause, values } = buildSet(
    {
      username: patch.username,
      email: patch.email,
      name: patch.name,
      nickname: patch.nickname,
      role: patch.role,
      team_id: patch.teamId,
      active: patch.active,
      password_hash: patch.passwordHash,
      tokens_valid_after: patch.tokensValidAfter,
      anonymized_at: patch.anonymizedAt,
    },
    2,
  );
  if (!clause) return findUserById(q, id);
  const r = await q.query<UserRow>(`UPDATE users SET ${clause} WHERE id = $1 RETURNING ${COLS}`, [id, ...values]);
  return r.rows[0] ?? null;
}

export async function touchLastSeen(q: Queryable, id: string, at = new Date()): Promise<void> {
  await q.query('UPDATE users SET last_seen_at = $2 WHERE id = $1', [id, at]);
}

export interface UserFilter {
  role?: Role;
  teamId?: string;
  q?: string;
}

export async function listUsers(q: Queryable, f: UserFilter = {}): Promise<UserRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.role) {
    params.push(f.role);
    where.push(`role = $${params.length}`);
  }
  if (f.teamId) {
    params.push(f.teamId);
    where.push(`team_id = $${params.length}`);
  }
  if (f.q) {
    // Escapa curingas do LIKE vindos do usuário.
    params.push(`%${f.q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
    const p = `$${params.length}`;
    where.push(`(lower(name) LIKE ${p} OR lower(email) LIKE ${p} OR lower(nickname) LIKE ${p} OR lower(username) LIKE ${p})`);
  }
  const sql = `SELECT ${COLS} FROM users ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY lower(name), id LIMIT 1000`;
  return (await q.query<UserRow>(sql, params)).rows;
}

export async function listUsersByIds(q: Queryable, ids: string[]): Promise<UserRow[]> {
  if (!ids.length) return [];
  // Lista enviada como jsonb (portável entre pg e PGlite).
  const r = await q.query<UserRow>(
    `SELECT ${COLS} FROM users WHERE id::text IN (SELECT jsonb_array_elements_text($1::jsonb))`,
    [json(ids)],
  );
  return r.rows;
}

export async function countActiveAdmins(q: Queryable, exceptId: string): Promise<number> {
  const r = await q.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM users WHERE role = 'ADMIN' AND active AND anonymized_at IS NULL AND id <> $1`,
    [exceptId],
  );
  return r.rows[0]?.n ?? 0;
}

/** Nomes de exibição por id (para campos como "criado por"); ids desconhecidos são ignorados. */
export async function namesByIds(q: Queryable, ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const rows = await listUsersByIds(q, unique);
  return new Map(rows.map((u) => [u.id, u.name]));
}
