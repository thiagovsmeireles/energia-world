import { API, type CreateReportRequest } from '@energia/contracts';
import { z } from 'zod';
import { parse, uuidParam } from '../lib/validation';
import { listBlocks, listFriends } from '../repos/social';
import { listTeamsPublic } from '../repos/teams';
import { uuid } from '../schemas/common';
import { acceptFriend, addBlock, createPlayerReport, removeBlock, removeFriend, requestFriend } from '../services/social';
import type { RouteModule } from './types';

const FriendBody = z.object({ nickname: z.string().trim().min(1).max(60) });
const BlockBody = z.object({ userId: uuid });
const ReportBody = z.object({
  targetUserId: uuid,
  reason: z.string().trim().min(3, 'Descreva o motivo.').max(500),
  messageId: z.string().trim().max(100).optional(),
  excerpt: z.string().max(240).optional(),
});

export const registerSocialRoutes: RouteModule = (app, ctx, g) => {
  const auth = { preHandler: g.authenticate };

  app.get(API.social.teams, auth, async () => listTeamsPublic(ctx.db));

  app.get(API.social.friends, auth, async (req) => listFriends(ctx.db, req.auth.user.id));

  app.post(API.social.friends, auth, async (req, reply) => {
    const { nickname } = parse(FriendBody, req.body);
    const out = await ctx.db.transaction((tx) => requestFriend(tx, req.auth.user.id, nickname));
    return reply.status(201).send(out);
  });

  app.delete('/api/friends/:userId', auth, async (req) => {
    const other = uuidParam((req.params as { userId: string }).userId, 'Amizade ou pedido não encontrado.');
    await ctx.db.transaction((tx) => removeFriend(tx, req.auth.user.id, other));
    return { ok: true };
  });

  app.post('/api/friends/:userId/accept', auth, async (req) => {
    const other = uuidParam((req.params as { userId: string }).userId, 'Pedido de amizade não encontrado.');
    return ctx.db.transaction((tx) => acceptFriend(tx, req.auth.user.id, other));
  });

  app.get(API.social.blocks, auth, async (req) => listBlocks(ctx.db, req.auth.user.id));

  app.post(API.social.blocks, auth, async (req, reply) => {
    const { userId } = parse(BlockBody, req.body);
    const out = await ctx.db.transaction((tx) => addBlock(tx, req.auth.user.id, userId.toLowerCase()));
    return reply.status(201).send(out);
  });

  app.delete('/api/blocks/:userId', auth, async (req) => {
    const other = uuidParam((req.params as { userId: string }).userId, 'Bloqueio não encontrado.');
    await ctx.db.transaction((tx) => removeBlock(tx, req.auth.user.id, other));
    return { ok: true };
  });

  app.post(API.social.reports, auth, async (req, reply) => {
    const body = parse(ReportBody, req.body) as CreateReportRequest;
    const out = await ctx.db.transaction((tx) =>
      createPlayerReport(tx, req.auth.user.id, { ...body, targetUserId: body.targetUserId.toLowerCase() }),
    );
    return reply.status(201).send(out);
  });
};
