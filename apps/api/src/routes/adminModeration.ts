import { randomUUID } from 'node:crypto';
import { API, type CreateSanctionRequest, type ResolveReportRequest, type Sanction, type Settings } from '@energia/contracts';
import { z } from 'zod';
import { actorOf } from '../context';
import type { Queryable } from '../db';
import { conflict, domainError, notFound } from '../lib/errors';
import { parse, uuidParam } from '../lib/validation';
import { listAudit } from '../repos/audit';
import { findReport, listReports, resolveReport } from '../repos/reports';
import { insertSanction, listActiveSanctions, revokeSanctions } from '../repos/sanctions';
import { defaultSettings, getSettings, saveSettings } from '../repos/settings';
import { findUserById, isUsable } from '../repos/users';
import { uuid } from '../schemas/common';
import { audit } from '../services/audit';
import type { RouteModule } from './types';

/** 30 dias, no máximo. */
const MAX_MUTE_MINUTES = 30 * 24 * 60;

const ReportQuery = z.object({ status: z.enum(['ABERTA', 'EM_ANALISE', 'PROCEDENTE', 'IMPROCEDENTE']).optional() });
const ResolveBody = z.object({
  status: z.enum(['EM_ANALISE', 'PROCEDENTE', 'IMPROCEDENTE']),
  note: z.string().trim().max(1000).optional(),
  sanction: z.object({ type: z.literal('mute'), minutes: z.number().int().min(1).max(MAX_MUTE_MINUTES) }).optional(),
});
const SanctionBody = z.object({
  userId: uuid,
  minutes: z.number().int().min(1).max(MAX_MUTE_MINUTES),
  reason: z.string().trim().min(3).max(300),
});
const AuditQueryZ = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(100),
  action: z.string().regex(/^[a-z0-9._-]{1,60}$/i, 'Filtro de ação inválido.').optional(),
  actorId: z.string().trim().min(1).max(64).optional(),
});
const SettingsBody = z
  .object({
    allowSelfSignup: z.boolean(),
    reportRetentionDays: z.number().int().min(1).max(3650),
    auditRetentionDays: z.number().int().min(1).max(3650),
    staleRunRetentionDays: z.number().int().min(1).max(3650),
    maintenanceMessage: z.string().trim().max(280).nullable(),
  })
  .partial();

async function muteUser(tx: Queryable, actorId: string, userId: string, minutes: number, reason: string, reportId?: string): Promise<void> {
  const target = await findUserById(tx, userId);
  if (!target || !isUsable(target)) throw domainError('Usuário inexistente ou inativo.');
  if (target.id === actorId) throw domainError('Você não pode silenciar a si mesmo.');
  await insertSanction(tx, { id: randomUUID(), userId, endsAt: new Date(Date.now() + minutes * 60_000), reason, createdBy: actorId, reportId });
}

export const registerAdminModerationRoutes: RouteModule = (app, ctx, g) => {
  const production = ctx.config.env === 'production';

  // ── Denúncias ──
  app.get(API.admin.reports, { preHandler: g.require('reports:view') }, async (req) => listReports(ctx.db, parse(ReportQuery, req.query).status));

  app.post('/api/admin/reports/:id/resolve', { preHandler: g.require('moderation:act') }, async (req) => {
    const id = uuidParam((req.params as { id: string }).id, 'Denúncia não encontrada.');
    const body = parse(ResolveBody, req.body) as ResolveReportRequest;
    const actor = actorOf(req.auth);
    return ctx.db.transaction(async (tx) => {
      const report = await findReport(tx, id, true);
      if (!report) throw notFound('Denúncia não encontrada.');
      if (report.status === 'PROCEDENTE' || report.status === 'IMPROCEDENTE') throw conflict('Esta denúncia já foi encerrada.');
      if (body.sanction && body.status !== 'PROCEDENTE') throw domainError('Só é possível aplicar sanção quando a denúncia é procedente.');
      const updated = await resolveReport(tx, id, body.status, body.note ?? null, actor.id);
      await audit(tx, actor, 'report.resolve', `report:${id}`, { status: body.status, sanction: body.sanction?.minutes });
      if (body.sanction) {
        await muteUser(tx, actor.id, report.targetId, body.sanction.minutes, `Denúncia ${id.slice(0, 8)} procedente`, id);
        await audit(tx, actor, 'sanction.create', `user:${report.targetId}`, { minutes: body.sanction.minutes, reportId: id });
      }
      return updated;
    });
  });

  // ── Sanções ──
  app.get(API.admin.sanctions, { preHandler: g.require('moderation:act') }, async () => listActiveSanctions(ctx.db));

  app.post(API.admin.sanctions, { preHandler: g.require('moderation:act') }, async (req, reply) => {
    const body = parse(SanctionBody, req.body) as CreateSanctionRequest;
    const userId = body.userId.toLowerCase();
    const actor = actorOf(req.auth);
    const created = await ctx.db.transaction(async (tx) => {
      await muteUser(tx, actor.id, userId, body.minutes, body.reason);
      await audit(tx, actor, 'sanction.create', `user:${userId}`, { minutes: body.minutes });
      // A sanção recém-criada é a de maior prazo do usuário.
      return (await listActiveSanctions(tx, new Date(), userId))[0] as Sanction;
    });
    return reply.status(201).send(created);
  });

  app.delete('/api/admin/moderation/sanctions/:userId', { preHandler: g.require('moderation:act') }, async (req) => {
    const userId = uuidParam((req.params as { userId: string }).userId, 'Nenhuma sanção vigente para este usuário.');
    const actor = actorOf(req.auth);
    await ctx.db.transaction(async (tx) => {
      if ((await revokeSanctions(tx, userId, actor.id)) === 0) throw notFound('Nenhuma sanção vigente para este usuário.');
      await audit(tx, actor, 'sanction.revoke', `user:${userId}`);
    });
    return { ok: true };
  });

  // ── Auditoria ──
  app.get(API.admin.audit, { preHandler: g.require('audit:view') }, async (req) => listAudit(ctx.db, parse(AuditQueryZ, req.query)));

  // ── Configurações ──
  app.get(API.admin.settings, { preHandler: g.require('settings:manage') }, async (): Promise<Settings> => getSettings(ctx.db, defaultSettings(production)));

  app.put(API.admin.settings, { preHandler: g.require('settings:manage') }, async (req): Promise<Settings> => {
    const patch = parse(SettingsBody, req.body) as Partial<Settings>;
    return ctx.db.transaction(async (tx) => {
      const current = await getSettings(tx, defaultSettings(production));
      const next: Settings = { ...current, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
      await saveSettings(tx, next);
      await audit(tx, actorOf(req.auth), 'settings.update', 'settings', {
        fields: Object.keys(patch).filter((k) => (patch as Record<string, unknown>)[k] !== undefined),
      });
      return next;
    });
  });
};
