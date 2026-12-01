import { randomUUID } from 'node:crypto';
import type { BlockView, CreateReportRequest, FriendView } from '@energia/contracts';
import type { Report } from '@energia/shared';
import type { Queryable } from '../db';
import { conflict, domainError, notFound } from '../lib/errors';
import { insertReport } from '../repos/reports';
import {
  acceptFriendship,
  deleteBlock,
  deleteFriendship,
  findFriendship,
  insertBlock,
  insertFriendRequest,
  isBlockedEitherWay,
  toFriendView,
} from '../repos/social';
import { findUserById, findUserByNickname, isUsable, type UserRow } from '../repos/users';

async function usableUser(q: Queryable, id: string): Promise<UserRow> {
  const u = await findUserById(q, id);
  if (!u || !isUsable(u)) throw notFound('Usuário não encontrado.');
  return u;
}

/** POST /friends — pedido por apelido. Se o outro já tinha pedido a você, vira amizade aceita. */
export async function requestFriend(tx: Queryable, meId: string, nickname: string): Promise<FriendView> {
  const other = await findUserByNickname(tx, nickname);
  if (!other || !isUsable(other)) throw notFound('Nenhum jogador encontrado com esse apelido.');
  if (other.id === meId) throw domainError('Você não pode adicionar a si mesmo.');
  if (await isBlockedEitherWay(tx, meId, other.id)) throw domainError('Não é possível enviar pedido de amizade a este jogador.');
  const existing = await findFriendship(tx, meId, other.id);
  if (existing) {
    if (existing.status === 'ACEITO') throw conflict('Vocês já são amigos.');
    if (existing.requester_id === meId) throw conflict('Pedido de amizade já enviado.');
    await acceptFriendship(tx, other.id, meId);
  } else {
    await insertFriendRequest(tx, meId, other.id);
  }
  const f = (await findFriendship(tx, meId, other.id))!;
  return toFriendView(meId, f, other.nickname);
}

export async function acceptFriend(tx: Queryable, meId: string, requesterId: string): Promise<FriendView> {
  const f = await findFriendship(tx, meId, requesterId);
  if (!f || f.status !== 'PENDENTE' || f.requester_id !== requesterId) throw notFound('Pedido de amizade não encontrado.');
  const other = await usableUser(tx, requesterId);
  await acceptFriendship(tx, requesterId, meId);
  return toFriendView(meId, (await findFriendship(tx, meId, requesterId))!, other.nickname);
}

export async function removeFriend(tx: Queryable, meId: string, otherId: string): Promise<void> {
  if ((await deleteFriendship(tx, meId, otherId)) === 0) throw notFound('Amizade ou pedido não encontrado.');
}

export async function addBlock(tx: Queryable, meId: string, targetId: string): Promise<BlockView> {
  if (meId === targetId) throw domainError('Você não pode bloquear a si mesmo.');
  const target = await usableUser(tx, targetId);
  await insertBlock(tx, meId, targetId);
  // Bloquear desfaz amizade/pedido pendente.
  await deleteFriendship(tx, meId, targetId);
  return { userId: target.id, nickname: target.nickname };
}

export async function removeBlock(tx: Queryable, meId: string, targetId: string): Promise<void> {
  if ((await deleteBlock(tx, meId, targetId)) === 0) throw notFound('Bloqueio não encontrado.');
}

export async function createPlayerReport(tx: Queryable, reporterId: string, input: CreateReportRequest): Promise<Report> {
  if (input.targetUserId === reporterId) throw domainError('Você não pode denunciar a si mesmo.');
  await usableUser(tx, input.targetUserId);
  return insertReport(tx, {
    id: randomUUID(),
    reporterId,
    targetId: input.targetUserId,
    messageId: input.messageId,
    // Minimização: no máximo 240 caracteres do trecho denunciado.
    excerpt: input.excerpt?.slice(0, 240),
    reason: input.reason,
    source: 'jogador',
  });
}
