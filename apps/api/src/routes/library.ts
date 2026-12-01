import { API, type CreateDocRequest, type DocQuery, type TransitionRequest, type UpdateDocRequest } from '@energia/contracts';
import { CATEGORIES, STRUCTURES } from '@energia/knowledge';
import { z } from 'zod';
import { actorOf } from '../context';
import { badRequest, notFound } from '../lib/errors';
import { contentDisposition } from '../lib/files';
import { parse, slugParam, uuidParam } from '../lib/validation';
import { contentStatus, isoDate, slugId } from '../schemas/common';
import {
  addAttachment,
  attachmentForDownload,
  createDoc,
  getForUser,
  listForUser,
  readDoc,
  removeAttachment,
  transitionDoc,
  updateDocContent,
} from '../services/library';
import type { RouteModule } from './types';

const categoryIds = CATEGORIES.map((c) => c.id) as [string, ...string[]];

const DocQueryZ = z.object({
  q: z.string().trim().max(200).optional(),
  category: z.enum(categoryIds).optional(),
  tag: z.string().trim().max(60).optional(),
  status: contentStatus.optional(),
  all: z.literal('1').optional(),
});

const tags = z.array(z.string().trim().min(1).max(40)).max(20);
const DocFields = {
  category: z.enum(categoryIds),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(1).max(600),
  body: z.string().min(1).max(100_000),
  tags,
  // Obrigatória no serviço (422 "sem procedência"); aceita vazio aqui para devolver a mensagem de domínio.
  source: z.string().trim().max(500),
  demo: z.boolean(),
  relatedMissions: z.array(slugId).max(50),
  relatedMaterials: z.array(z.string().trim().min(1).max(60)).max(50),
};

const CreateBody = z.object({
  ...DocFields,
  source: DocFields.source.default(''),
  demo: DocFields.demo.optional(),
  relatedMissions: DocFields.relatedMissions.optional(),
  relatedMaterials: DocFields.relatedMaterials.optional(),
});
const UpdateBody = z.object(DocFields).partial().extend({ note: z.string().trim().max(300).optional() });
const TransitionBody = z.object({
  to: contentStatus,
  note: z.string().trim().max(500).optional(),
  technicalOwner: z.string().trim().min(2).max(120).optional(),
  reviewDueAt: isoDate.optional(),
});

export const registerLibraryRoutes: RouteModule = (app, ctx, g) => {
  const auth = { preHandler: g.authenticate };
  const editor = { preHandler: g.require('library:edit') };

  app.get(API.library.categories, auth, async () => CATEGORIES.map((c) => ({ id: c.id, label: c.label })));
  app.get(API.library.structures, auth, async () => STRUCTURES);

  app.get(API.library.docs, auth, async (req) => listForUser(ctx.db, req.auth, parse(DocQueryZ, req.query) as DocQuery));

  app.post(API.library.docs, editor, async (req, reply) => {
    const body = parse(CreateBody, req.body) as CreateDocRequest;
    const doc = await ctx.db.transaction((tx) => createDoc(tx, actorOf(req.auth), body));
    return reply.status(201).send(doc);
  });

  app.get('/api/library/docs/:id', auth, async (req) =>
    getForUser(ctx.db, req.auth, slugParam((req.params as { id: string }).id, 'Documento não encontrado.')),
  );

  app.put('/api/library/docs/:id', editor, async (req) => {
    const id = slugParam((req.params as { id: string }).id, 'Documento não encontrado.');
    const body = parse(UpdateBody, req.body) as UpdateDocRequest;
    return ctx.db.transaction((tx) => updateDocContent(tx, actorOf(req.auth), id, body));
  });

  app.post('/api/library/docs/:id/read', auth, async (req) => {
    const id = slugParam((req.params as { id: string }).id, 'Documento não encontrado.');
    return ctx.db.transaction((tx) => readDoc(tx, req.auth.user.id, id));
  });

  // A permissão depende do destino (edit/approve/publish/review) e é verificada no serviço.
  app.post('/api/library/docs/:id/transition', auth, async (req) => {
    const id = slugParam((req.params as { id: string }).id, 'Documento não encontrado.');
    const body = parse(TransitionBody, req.body) as TransitionRequest;
    return ctx.db.transaction((tx) => transitionDoc(tx, actorOf(req.auth), id, body));
  });

  app.post('/api/library/docs/:id/attachments', editor, async (req, reply) => {
    const id = slugParam((req.params as { id: string }).id, 'Documento não encontrado.');
    const part = await req.file();
    if (!part) throw badRequest('Envie o arquivo no campo "file" (multipart/form-data).');
    if (part.fieldname !== 'file') throw badRequest('Envie o arquivo no campo "file".');
    const buffer = await part.toBuffer(); // lança 413 acima do limite (throwFileSizeLimit)
    const att = await ctx.db.transaction((tx) =>
      addAttachment(tx, ctx.storage, actorOf(req.auth), id, { buffer, declaredMime: part.mimetype, filename: part.filename }),
    );
    return reply.status(201).send(att);
  });

  app.delete('/api/library/docs/:id/attachments/:attachmentId', editor, async (req) => {
    const p = req.params as { id: string; attachmentId: string };
    const id = slugParam(p.id, 'Documento não encontrado.');
    const attachmentId = uuidParam(p.attachmentId, 'Anexo não encontrado.');
    const key = await ctx.db.transaction((tx) => removeAttachment(tx, actorOf(req.auth), id, attachmentId));
    await ctx.storage.remove(key); // após o commit; arquivo órfão é inofensivo, registro sem arquivo não
    return { ok: true };
  });

  app.get('/api/library/files/:fileId', auth, async (req, reply) => {
    const fileId = uuidParam((req.params as { fileId: string }).fileId, 'Arquivo não encontrado.');
    const row = await attachmentForDownload(ctx.db, req.auth, fileId);
    if (!(await ctx.storage.exists(row.storage_key))) throw notFound('Arquivo não encontrado.');
    return reply
      .header('Content-Type', row.mime)
      .header('Content-Length', row.size_bytes)
      .header('Content-Disposition', contentDisposition(row.filename, 'inline'))
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'private, no-store')
      .send(ctx.storage.open(row.storage_key));
  });
};
