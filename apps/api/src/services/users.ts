import { randomUUID } from 'node:crypto';
import type { CreateUserRequest, UpdateUserRequest, UserAdminView } from '@energia/contracts';
import { DEFAULT_APPEARANCE } from '@energia/game-core';
import type { UserPublic } from '@energia/shared';
import type { Actor, AuthContext } from '../context';
import { hasPermission } from '../context';
import type { Queryable } from '../db';
import { conflict, domainError, notFound } from '../lib/errors';
import { isoOrNull, iso, json } from '../lib/sql';
import { clearExcerptsOf } from '../repos/reports';
import { mutedUserIds } from '../repos/sanctions';
import { deleteAllBlocks, deleteAllFriendships } from '../repos/social';
import { existingTeamIds } from '../repos/teams';
import { countActiveAdmins, emailTaken, findUserById, listUsers, toUserPublic, updateUser, type UserFilter } from '../repos/users';
import { audit } from './audit';
import { assertNicknameAvailable, createAccount, hashPassword } from './auth';

export async function listUsersAdmin(q: Queryable, auth: AuthContext, filter: UserFilter): Promise<UserAdminView[]> {
  const rows = await listUsers(q, filter);
  const individual = hasPermission(auth, 'indicators:individual');
  const progress = new Map<string, { xp: number; level: number }>();
  if (individual) {
    const r = await q.query<{ user_id: string; xp: number; level: number }>('SELECT user_id, xp, level FROM progress');
    for (const p of r.rows) progress.set(p.user_id, p);
  }
  const muted = await mutedUserIds(q);
  return rows.map((u) => ({
    ...toUserPublic(u),
    createdAt: iso(u.created_at),
    lastSeenAt: isoOrNull(u.last_seen_at),
    // Nível/XP são dados individuais de desempenho: só com indicators:individual.
    level: individual ? (progress.get(u.id)?.level ?? null) : null,
    xp: individual ? (progress.get(u.id)?.xp ?? null) : null,
    muted: muted.has(u.id),
  }));
}

async function assertTeam(q: Queryable, teamId: string | null | undefined): Promise<void> {
  if (!teamId) return;
  if (!(await existingTeamIds(q, [teamId])).size) throw domainError('Equipe inexistente.');
}

export async function createUserAdmin(q: Queryable, actor: Actor, input: CreateUserRequest): Promise<UserPublic> {
  const passwordHash = await hashPassword(input.password);
  if (await emailTaken(q, input.email)) throw conflict('Este e-mail já está cadastrado.');
  await assertNicknameAvailable(q, input.nickname);
  await assertTeam(q, input.teamId);
  const user = await createAccount(q, {
    email: input.email,
    name: input.name,
    nickname: input.nickname,
    role: input.role,
    teamId: input.teamId ?? null,
    passwordHash,
  });
  await audit(q, actor, 'user.create', `user:${user.id}`, { role: user.role, teamId: user.team_id });
  return toUserPublic(user);
}

export async function updateUserAdmin(
  q: Queryable,
  actor: Actor,
  id: string,
  input: UpdateUserRequest,
  newPasswordHash: string | null,
): Promise<UserPublic> {
  const current = await findUserById(q, id);
  if (!current) throw notFound('Usuário não encontrado.');
  if (current.anonymized_at) throw domainError('Conta anonimizada não pode ser alterada.');

  const losesAdmin = current.role === 'ADMIN' && ((input.role !== undefined && input.role !== 'ADMIN') || input.active === false);
  if (losesAdmin && (await countActiveAdmins(q, id)) === 0) throw domainError('É necessário manter ao menos um administrador ativo.');
  if (id === actor.id && input.active === false) throw domainError('Você não pode desativar a própria conta.');

  if (input.nickname !== undefined && input.nickname.trim().toLowerCase() !== current.nickname.toLowerCase()) {
    await assertNicknameAvailable(q, input.nickname, id);
  }
  if (input.teamId !== undefined) await assertTeam(q, input.teamId);

  const updated = await updateUser(q, id, {
    name: input.name?.trim(),
    nickname: input.nickname?.trim(),
    role: input.role,
    teamId: input.teamId,
    active: input.active,
    passwordHash: newPasswordHash ?? undefined,
    // Troca de senha invalida os tokens já emitidos.
    tokensValidAfter: newPasswordHash ? new Date() : undefined,
  });
  if (!updated) throw notFound('Usuário não encontrado.');
  // Detalhes: apenas nomes de campos e valores não pessoais (nunca a senha).
  const details: Record<string, unknown> = {
    fields: Object.keys(input).filter((k) => (input as Record<string, unknown>)[k] !== undefined),
  };
  if (input.role !== undefined && input.role !== current.role) details.role = { from: current.role, to: input.role };
  if (input.active !== undefined && input.active !== current.active) details.active = input.active;
  await audit(q, actor, 'user.update', `user:${id}`, details);
  return toUserPublic(updated);
}

/**
 * Anonimização (LGPD): substitui nome, e-mail e apelido por pseudônimos, desativa a conta, invalida o acesso e
 * remove vínculos sociais e trechos de denúncias. Progresso, resultados e leituras permanecem como agregados.
 */
export async function anonymizeUser(q: Queryable, actor: Actor, id: string): Promise<void> {
  const user = await findUserById(q, id);
  if (!user) throw notFound('Usuário não encontrado.');
  if (user.anonymized_at) return;
  if (user.role === 'ADMIN' && (await countActiveAdmins(q, id)) === 0) throw domainError('É necessário manter ao menos um administrador ativo.');
  const tag = randomUUID().replace(/-/g, '').slice(0, 12);
  const now = new Date();
  await updateUser(q, id, {
    name: `Usuário anonimizado ${tag.slice(0, 6)}`,
    email: `anon-${tag}@anonimizado.invalid`,
    nickname: `anon-${tag}`,
    // Hash inválido de propósito: nenhuma senha corresponde.
    passwordHash: '!anonimizado',
    active: false,
    teamId: null,
    tokensValidAfter: now,
    anonymizedAt: now,
  });
  await q.query('UPDATE profiles SET track = NULL, appearance = $2::jsonb, updated_at = now() WHERE user_id = $1', [id, json(DEFAULT_APPEARANCE)]);
  await deleteAllFriendships(q, id);
  await deleteAllBlocks(q, id);
  await clearExcerptsOf(q, id);
  await q.query(`UPDATE mission_runs SET status = 'ABANDONADA', finished_at = now() WHERE user_id = $1 AND status = 'ATIVA'`, [id]);
  await audit(q, actor, 'user.anonymize', `user:${id}`);
}
