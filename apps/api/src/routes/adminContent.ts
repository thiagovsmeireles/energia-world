import { randomUUID } from 'node:crypto';
import {
  API,
  type CreateTrainingRequest,
  type DocumentFileRow,
  type MissionStatusRequest,
  type UpdateTrainingRequest,
} from '@energia/contracts';
import { z } from 'zod';
import { actorOf } from '../context';
import type { Queryable } from '../db';
import { domainError, notFound } from '../lib/errors';
import { iso } from '../lib/sql';
import { parse, slugParam, uuidParam } from '../lib/validation';
import { existingDocIds } from '../repos/docs';
import { existingMissionIds, listMissions } from '../repos/missions';
import { existingTeamIds } from '../repos/teams';
import { findTraining, insertTraining, listTrainings, updateTraining } from '../repos/trainings';
import { contentStatus, isoDate, slugId, uuid } from '../schemas/common';
import { MissionBody, type MissionInput } from '../schemas/mission';
import { audit } from '../services/audit';
import { changeMissionStatus, createMission, saveMission } from '../services/missionsAdmin';
import type { RouteModule } from './types';

const TrainingFields = {
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000),
  missionIds: z.array(slugId).max(50),
  docIds: z.array(slugId).max(100),
  teamIds: z.array(uuid).max(100),
  dueAt: isoDate.nullable(),
};
const CreateTrainingBody = z.object({ ...TrainingFields, description: TrainingFields.description.default(''), dueAt: TrainingFields.dueAt.default(null) });
const UpdateTrainingBody = z.object(TrainingFields).partial().extend({ active: z.boolean().optional() });
const StatusBody = z.object({ to: contentStatus, note: z.string().trim().max(500).optional() });

async function assertTrainingRefs(q: Queryable, t: { missionIds?: string[]; docIds?: string[]; teamIds?: string[] }): Promise<void> {
  const problems: string[] = [];
  for (const [label, ids, lookup] of [
    ['missões', t.missionIds, existingMissionIds],
    ['documentos', t.docIds, existingDocIds],
    ['equipes', t.teamIds, existingTeamIds],
  ] as const) {
    if (!ids?.length) continue;
    const found = await lookup(q, ids);
    const missing = ids.filter((i) => !found.has(i));
    if (missing.length) problems.push(`${label} inexistentes: ${missing.join(', ')}`);
  }
  if (problems.length) throw domainError(problems.join(' | '));
}

export const registerAdminContentRoutes: RouteModule = (app, ctx, g) => {
  // ── Missões (editor) ──
  app.get(API.admin.missions, { preHandler: g.require('missions:view') }, async () => listMissions(ctx.db, false));

  app.post(API.admin.missions, { preHandler: g.require('missions:edit') }, async (req, reply) => {
    const body = parse(MissionBody, req.body) as MissionInput;
    const out = await ctx.db.transaction((tx) => createMission(tx, actorOf(req.auth), body));
    return reply.status(201).send(out);
  });

  app.put('/api/admin/missions/:id', { preHandler: g.require('missions:edit') }, async (req) => {
    const id = slugParam((req.params as { id: string }).id, 'Missão não encontrada.');
    const body = parse(MissionBody, req.body) as MissionInput;
    return ctx.db.transaction((tx) => saveMission(tx, actorOf(req.auth), id, body));
  });

  // A permissão depende do destino (publish para APROVADO/PUBLICADO; edit nos demais) e é verificada no serviço.
  app.post('/api/admin/missions/:id/status', { preHandler: g.require('missions:edit', 'missions:publish') }, async (req) => {
    const id = slugParam((req.params as { id: string }).id, 'Missão não encontrada.');
    const body = parse(StatusBody, req.body) as MissionStatusRequest;
    return ctx.db.transaction((tx) => changeMissionStatus(tx, actorOf(req.auth), id, body));
  });

  // ── Treinamentos ──
  app.get(API.admin.trainings, { preHandler: g.require('trainings:manage') }, async () => listTrainings(ctx.db));

  app.post(API.admin.trainings, { preHandler: g.require('trainings:manage') }, async (req, reply) => {
    const body = parse(CreateTrainingBody, req.body) as CreateTrainingRequest;
    const id = randomUUID();
    const created = await ctx.db.transaction(async (tx) => {
      await assertTrainingRefs(tx, body);
      await insertTraining(tx, id, { ...body, teamIds: body.teamIds.map((t) => t.toLowerCase()) }, req.auth.user.id);
      await audit(tx, actorOf(req.auth), 'training.create', `training:${id}`, { teams: body.teamIds.length });
      return (await findTraining(tx, id))!;
    });
    return reply.status(201).send(created);
  });

  app.patch('/api/admin/trainings/:id', { preHandler: g.require('trainings:manage') }, async (req) => {
    const id = uuidParam((req.params as { id: string }).id, 'Treinamento não encontrado.');
    const body = parse(UpdateTrainingBody, req.body) as UpdateTrainingRequest;
    return ctx.db.transaction(async (tx) => {
      if (!(await findTraining(tx, id))) throw notFound('Treinamento não encontrado.');
      await assertTrainingRefs(tx, body);
      await updateTraining(tx, id, { ...body, teamIds: body.teamIds?.map((t) => t.toLowerCase()) });
      await audit(tx, actorOf(req.auth), 'training.update', `training:${id}`, {
        fields: Object.keys(body).filter((k) => (body as Record<string, unknown>)[k] !== undefined),
      });
      return (await findTraining(tx, id))!;
    });
  });

  // ── Arquivos enviados à biblioteca ──
  app.get(API.admin.documents, { preHandler: g.require('library:edit') }, async (): Promise<DocumentFileRow[]> => {
    const r = await ctx.db.query<{
      id: string;
      doc_id: string;
      doc_title: string;
      filename: string;
      kind: 'pdf' | 'imagem';
      size_bytes: number;
      uploaded_at: Date;
      uploader: string | null;
    }>(
      `SELECT a.id, a.doc_id, d.data->>'title' AS doc_title, a.filename, a.kind, a.size_bytes, a.uploaded_at, u.name AS uploader
       FROM attachments a JOIN docs d ON d.id = a.doc_id LEFT JOIN users u ON u.id = a.uploaded_by
       ORDER BY a.uploaded_at DESC, a.id`,
    );
    return r.rows.map((x) => ({
      fileId: x.id,
      docId: x.doc_id,
      docTitle: x.doc_title,
      filename: x.filename,
      kind: x.kind,
      sizeBytes: x.size_bytes,
      uploadedAt: iso(x.uploaded_at),
      uploadedBy: x.uploader ?? 'Usuário removido',
    }));
  });
};
