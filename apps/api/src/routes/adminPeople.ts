import { randomUUID } from 'node:crypto';
import { API, type CreateTeamRequest, type CreateUserRequest, type UpdateTeamRequest, type UpdateUserRequest } from '@energia/contracts';
import { z } from 'zod';
import { actorOf, type AuthContext } from '../context';
import { conflict, domainError, isUniqueViolation, notFound } from '../lib/errors';
import { parse, uuidParam } from '../lib/validation';
import { findTeam, findTeamByName, insertTeam, listTeams, setTeamMembers, updateTeam } from '../repos/teams';
import { listUsersByIds, isUsable } from '../repos/users';
import { email, hexColor, password, personName, role, track, uuid } from '../schemas/common';
import { audit } from '../services/audit';
import { hashPassword } from '../services/auth';
import { anonymizeUser, createUserAdmin, listUsersAdmin, updateUserAdmin } from '../services/users';
import type { RouteModule } from './types';

const nickname = z.string().trim().min(1).max(60);
const UserQuery = z.object({ role: role.optional(), teamId: uuid.optional(), q: z.string().trim().max(100).optional() });
const CreateUserBody = z.object({ email, name: personName, nickname, role, teamId: uuid.nullable().optional(), password });
const UpdateUserBody = z
  .object({ name: personName, nickname, role, teamId: uuid.nullable(), active: z.boolean(), password })
  .partial();
const CreateTeamBody = z.object({ name: z.string().trim().min(2).max(80), track, badgeColor: hexColor });
const UpdateTeamBody = CreateTeamBody.partial().extend({ members: z.array(uuid).max(500).optional() });

export const registerAdminPeopleRoutes: RouteModule = (app, ctx, g) => {
  // ── Usuários ──
  app.get(API.admin.users, { preHandler: g.require('users:view') }, async (req) => {
    const f = parse(UserQuery, req.query);
    return listUsersAdmin(ctx.db, req.auth as AuthContext, f);
  });

  app.post(API.admin.users, { preHandler: g.require('users:manage') }, async (req, reply) => {
    const body = parse(CreateUserBody, req.body) as CreateUserRequest;
    try {
      const user = await ctx.db.transaction((tx) => createUserAdmin(tx, actorOf(req.auth), body));
      return await reply.status(201).send(user);
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict('E-mail ou apelido já cadastrado.');
      throw err;
    }
  });

  app.patch('/api/admin/users/:id', { preHandler: g.require('users:manage') }, async (req) => {
    const id = uuidParam((req.params as { id: string }).id, 'Usuário não encontrado.');
    const body = parse(UpdateUserBody, req.body) as UpdateUserRequest;
    const hash = body.password ? await hashPassword(body.password) : null;
    try {
      return await ctx.db.transaction((tx) => updateUserAdmin(tx, actorOf(req.auth), id, body, hash));
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict('Apelido já está em uso.');
      throw err;
    }
  });

  app.post('/api/admin/users/:id/anonymize', { preHandler: g.require('users:manage') }, async (req) => {
    const id = uuidParam((req.params as { id: string }).id, 'Usuário não encontrado.');
    await ctx.db.transaction((tx) => anonymizeUser(tx, actorOf(req.auth), id));
    return { ok: true };
  });

  // ── Equipes ──
  app.get(API.admin.teams, { preHandler: g.require('users:view', 'teams:manage') }, async () => listTeams(ctx.db));

  app.post(API.admin.teams, { preHandler: g.require('teams:manage') }, async (req, reply) => {
    const body = parse(CreateTeamBody, req.body) as CreateTeamRequest;
    const id = randomUUID();
    try {
      await ctx.db.transaction(async (tx) => {
        if (await findTeamByName(tx, body.name)) throw conflict('Já existe uma equipe com esse nome.');
        await insertTeam(tx, { id, ...body });
        await audit(tx, actorOf(req.auth), 'team.create', `team:${id}`, { track: body.track });
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict('Já existe uma equipe com esse nome.');
      throw err;
    }
    return reply.status(201).send(await findTeam(ctx.db, id));
  });

  app.patch('/api/admin/teams/:id', { preHandler: g.require('teams:manage') }, async (req) => {
    const id = uuidParam((req.params as { id: string }).id, 'Equipe não encontrada.');
    const body = parse(UpdateTeamBody, req.body) as UpdateTeamRequest;
    try {
      return await ctx.db.transaction(async (tx) => {
        if (!(await findTeam(tx, id))) throw notFound('Equipe não encontrada.');
        if (body.name !== undefined) {
          const same = await findTeamByName(tx, body.name);
          if (same && same.id !== id) throw conflict('Já existe uma equipe com esse nome.');
        }
        if (body.members) {
          const members = [...new Set(body.members.map((m) => m.toLowerCase()))];
          const users = await listUsersByIds(tx, members);
          if (users.length !== members.length || users.some((u) => !isUsable(u))) {
            throw domainError('Há membros inexistentes ou com conta inativa.');
          }
          await setTeamMembers(tx, id, members);
        }
        await updateTeam(tx, id, body);
        await audit(tx, actorOf(req.auth), 'team.update', `team:${id}`, {
          fields: Object.keys(body).filter((k) => (body as Record<string, unknown>)[k] !== undefined),
          members: body.members?.length,
        });
        return (await findTeam(tx, id))!;
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict('Já existe uma equipe com esse nome.');
      throw err;
    }
  });
};
