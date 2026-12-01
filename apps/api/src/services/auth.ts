import { randomUUID } from 'node:crypto';
import type { AuthResponse, JwtClaims, LoginRequest, MeResponse, RegisterRequest } from '@energia/contracts';
import { DEFAULT_APPEARANCE, newProgress, validateNickname } from '@energia/game-core';
import { ROLE_PERMISSIONS, type Role } from '@energia/shared';
import bcrypt from 'bcryptjs';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import type { Queryable } from '../db';
import { badRequest, conflict, forbidden, isUniqueViolation, unauthorized } from '../lib/errors';
import { getProfileRow, insertProfile, toPlayerProfile } from '../repos/profiles';
import { insertProgress } from '../repos/progress';
import { getSettings, defaultSettings } from '../repos/settings';
import {
  emailTaken,
  findUserById,
  findUserByLogin,
  insertUser,
  nicknameTaken,
  touchLastSeen,
  toUserPublic,
  usernameTaken,
  isUsable,
  type UserRow,
} from '../repos/users';
import { loadProgressView } from './progress';

export const BCRYPT_COST = 10;

export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, BCRYPT_COST);

let dummyHash: Promise<string> | null = null;

/** Hash descartável: igualar o tempo de resposta quando o e-mail não existe (evita enumeração por tempo). */
const getDummyHash = (): Promise<string> => (dummyHash ??= bcrypt.hash('senha-inexistente-0', BCRYPT_COST));

export async function issueToken(app: FastifyInstance, user: UserRow): Promise<AuthResponse> {
  const claims: JwtClaims = { sub: user.id, role: user.role, nick: user.nickname, teamId: user.team_id };
  const token = app.jwt.sign(claims);
  const decoded = app.jwt.decode<{ exp?: number }>(token);
  const expiresAt = new Date((decoded?.exp ?? Math.floor(Date.now() / 1000)) * 1000).toISOString();
  return { token, expiresAt, user: toUserPublic(user) };
}

/** Cria conta + perfil + progresso de forma atômica (usado por cadastro, admin, seed e bootstrap). */
export async function createAccount(
  q: Queryable,
  a: { email: string; username?: string | null; name: string; nickname: string; role: Role; teamId: string | null; passwordHash: string },
): Promise<UserRow> {
  const id = randomUUID();
  const user = await insertUser(q, { id, ...a });
  await insertProfile(q, id, DEFAULT_APPEARANCE);
  await insertProgress(q, newProgress(id));
  return user;
}

/** Valida apelido (regras do jogo) e unicidade; lança 400/409 em português. */
export async function assertNicknameAvailable(q: Queryable, nickname: string, exceptId?: string): Promise<void> {
  const problem = validateNickname(nickname);
  if (problem) throw badRequest(problem, [{ path: 'nickname', message: problem }]);
  if (await nicknameTaken(q, nickname, exceptId)) throw conflict('Este apelido já está em uso.');
}

export async function register(app: FastifyInstance, ctx: AppContext, input: RegisterRequest): Promise<AuthResponse> {
  const settings = await getSettings(ctx.db, defaultSettings(ctx.config.env === 'production'));
  if (!settings.allowSelfSignup) throw forbidden('O cadastro autônomo está desativado. Solicite sua conta a um administrador.');
  const username = input.username.trim();
  const name = input.name?.trim() || username;
  const nickname = input.nickname?.trim() || username;
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await ctx.db.transaction(async (tx) => {
      if (await usernameTaken(tx, username)) throw conflict('Este usuário já está em uso.');
      // Contas do jogo não pedem e-mail: o banco mantém a coluna preenchida com um endereço interno reservado.
      const email = input.email?.trim() || `${username.toLowerCase()}@jogador.energiaworld.local`;
      if (await emailTaken(tx, email)) throw conflict('Este e-mail já está cadastrado.');
      await assertNicknameAvailable(tx, nickname);
      return createAccount(tx, {
        email,
        username,
        name,
        nickname,
        role: 'COLABORADOR',
        teamId: null,
        passwordHash,
      });
    });
    return await issueToken(app, user);
  } catch (err) {
    // Corrida entre dois cadastros simultâneos: o índice único vence.
    if (isUniqueViolation(err)) throw conflict('Usuário, e-mail ou apelido já cadastrado.');
    throw err;
  }
}

const GENERIC_LOGIN_ERROR = 'Usuário ou senha inválidos.';

export async function login(app: FastifyInstance, ctx: AppContext, input: LoginRequest): Promise<AuthResponse> {
  const identifier = (input.identifier ?? input.email ?? '').trim();
  const user = identifier ? await findUserByLogin(ctx.db, identifier) : null;
  const ok = await bcrypt.compare(input.password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !ok || !isUsable(user)) throw unauthorized(GENERIC_LOGIN_ERROR);
  await touchLastSeen(ctx.db, user.id);
  return issueToken(app, user);
}

export async function me(ctx: AppContext, userId: string): Promise<MeResponse> {
  const user = await findUserById(ctx.db, userId);
  if (!user || !isUsable(user)) throw unauthorized();
  await touchLastSeen(ctx.db, userId);
  const profileRow = await getProfileRow(ctx.db, userId);
  if (!profileRow) throw unauthorized();
  return {
    user: toUserPublic(user),
    profile: toPlayerProfile(user, profileRow),
    progress: await loadProgressView(ctx.db, userId),
    permissions: ROLE_PERMISSIONS[user.role],
  };
}
