import { API, type InternalReportRequest, type ModerationStatus } from '@energia/contracts';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { domainError } from '../lib/errors';
import { isUuid, parse } from '../lib/validation';
import { insertReport } from '../repos/reports';
import { mutedUntil } from '../repos/sanctions';
import { blockedIds } from '../repos/social';
import { findUserById, isUsable } from '../repos/users';
import { uuid } from '../schemas/common';
import type { RouteModule } from './types';

const InternalReportBody = z.object({
  reporterId: uuid,
  targetUserId: uuid,
  messageId: z.string().trim().min(1).max(100),
  excerpt: z.string().max(2000),
  reason: z.string().trim().min(1).max(500),
});

/** Rotas servidor-a-servidor (multiplayer → API). Protegidas por x-internal-key; fora do rate limit por IP. */
export const registerInternalRoutes: RouteModule = (app, ctx, g) => {
  const opts = { preHandler: g.internal, config: { rateLimit: false as const } };

  app.get('/api/internal/users/:userId/moderation', opts, async (req): Promise<ModerationStatus> => {
    const userId = (req.params as { userId: string }).userId;
    const inactive: ModerationStatus = { userId, active: false, muted: false, mutedUntil: null, blocked: [] };
    if (!isUuid(userId)) return inactive;
    const user = await findUserById(ctx.db, userId.toLowerCase());
    if (!user || !isUsable(user)) return inactive;
    const until = await mutedUntil(ctx.db, user.id);
    return { userId: user.id, active: true, muted: until !== null, mutedUntil: until ? until.toISOString() : null, blocked: await blockedIds(ctx.db, user.id) };
  });

  app.post(API.internal.reports, opts, async (req, reply) => {
    const b = parse(InternalReportBody, req.body) as InternalReportRequest;
    const report = await ctx.db.transaction(async (tx) => {
      const reporter = await findUserById(tx, b.reporterId.toLowerCase());
      const target = await findUserById(tx, b.targetUserId.toLowerCase());
      if (!reporter || !target) throw domainError('Denunciante ou denunciado inexistente.');
      if (reporter.id === target.id) throw domainError('Denunciante e denunciado são o mesmo usuário.');
      return insertReport(tx, {
        id: randomUUID(),
        reporterId: reporter.id,
        targetId: target.id,
        messageId: b.messageId,
        // O trecho vem capturado pelo servidor multiplayer; mesmo assim limitamos a 240 (minimização).
        excerpt: b.excerpt.slice(0, 240),
        reason: b.reason,
        source: 'chat',
      });
    });
    return reply.status(201).send(report);
  });
};
