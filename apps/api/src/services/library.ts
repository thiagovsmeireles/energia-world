import { randomUUID } from 'node:crypto';
import {
  UPLOAD_LIMITS,
  type CreateDocRequest,
  type DocQuery,
  type DocSummary,
  type ReadDocResponse,
  type TransitionRequest,
  type UpdateDocRequest,
} from '@energia/contracts';
import { registerDocRead } from '@energia/game-core';
import {
  WorkflowError,
  editDoc,
  searchDocs,
  transition,
  type DocAttachment,
  type KnowledgeDoc,
} from '@energia/knowledge';
import { can, type ContentStatus } from '@energia/shared';
import type { Actor, AuthContext } from '../context';
import { hasPermission } from '../context';
import type { Queryable } from '../db';
import { conflict, domainError, forbidden, invalidFile, notFound } from '../lib/errors';
import { detectMime, isAllowedMime, kindOf, MIME_EXTENSION, sanitizeDisplayName } from '../lib/files';
import {
  attachmentCounts,
  deleteAttachment,
  findAttachment,
  insertAttachment,
  listAttachments,
  toDocAttachment,
  type AttachmentRow,
} from '../repos/attachments';
import { existingDocIds, getDoc, insertDocIfAbsent, listDocs, registerRead, saveDoc } from '../repos/docs';
import { existingMissionIds } from '../repos/missions';
import { getProgress, saveProgress } from '../repos/progress';
import { audit } from './audit';
import { buildProgressView } from './progress';
import type { UploadStore } from './storage';

export const MAX_ATTACHMENTS_PER_DOC = 20;

const canEdit = (a: AuthContext): boolean => hasPermission(a, 'library:edit');

/** Jogadores veem apenas PUBLICADO; quem tem library:edit vê tudo. Para os demais o histórico editorial é omitido (minimização). */
function present(doc: KnowledgeDoc, attachments: AttachmentRow[], editor: boolean): KnowledgeDoc {
  return {
    ...doc,
    attachments: attachments.map(toDocAttachment),
    versions: editor ? doc.versions : [],
    history: editor ? doc.history : [],
  };
}

function toSummary(d: KnowledgeDoc, count: number): DocSummary {
  return {
    id: d.id,
    category: d.category,
    title: d.title,
    summary: d.summary,
    tags: d.tags,
    status: d.status,
    version: d.version,
    demo: d.demo,
    source: d.source,
    technicalOwner: d.technicalOwner,
    approvedAt: d.approvedAt,
    reviewDueAt: d.reviewDueAt,
    updatedAt: d.updatedAt,
    relatedMissions: d.relatedMissions,
    attachmentCount: count,
  };
}

export async function listForUser(q: Queryable, auth: AuthContext, query: DocQuery): Promise<DocSummary[]> {
  const includeAll = query.all === '1';
  if (includeAll && !canEdit(auth)) throw forbidden('Listar documentos não publicados exige permissão de edição da biblioteca.');
  const docs = await listDocs(q, !includeAll);
  const found = searchDocs(docs, query.q ?? '', { category: query.category, tag: query.tag, onlyPublished: !includeAll });
  const counts = await attachmentCounts(q);
  return found.filter((d) => !query.status || d.status === query.status).map((d) => toSummary(d, counts.get(d.id) ?? 0));
}

export async function getForUser(q: Queryable, auth: AuthContext, id: string): Promise<KnowledgeDoc> {
  const doc = await getDoc(q, id);
  const editor = canEdit(auth);
  // Não publicado → 404 para quem não edita (não revela a existência).
  if (!doc || (doc.status !== 'PUBLICADO' && !editor)) throw notFound('Documento não encontrado.');
  return present(doc, await listAttachments(q, id), editor);
}

const slug = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'documento';

async function assertRelatedMissions(q: Queryable, ids: string[] | undefined): Promise<void> {
  if (!ids?.length) return;
  const found = await existingMissionIds(q, ids);
  const missing = ids.filter((i) => !found.has(i));
  if (missing.length) throw domainError(`Missões relacionadas inexistentes: ${missing.join(', ')}`);
}

const requireSource = (source: string | undefined): string => {
  const s = source?.trim();
  if (!s) throw domainError('Informe a fonte/procedência do conteúdo (obrigatória).');
  return s;
};

export async function createDoc(tx: Queryable, actor: Actor, input: CreateDocRequest): Promise<KnowledgeDoc> {
  const source = requireSource(input.source);
  await assertRelatedMissions(tx, input.relatedMissions);
  const now = new Date().toISOString();
  let id = `doc-${slug(input.title)}`;
  if ((await existingDocIds(tx, [id])).size) id = `${id}-${randomUUID().slice(0, 6)}`;
  const doc: KnowledgeDoc = {
    id,
    category: input.category,
    title: input.title.trim(),
    summary: input.summary.trim(),
    body: input.body,
    tags: input.tags.map((t) => t.trim()).filter(Boolean),
    source,
    demo: input.demo ?? false,
    version: 1,
    versions: [{ version: 1, title: input.title.trim(), summary: input.summary.trim(), body: input.body, changedBy: actor.name, changedAt: now, note: 'Criação' }],
    status: 'RASCUNHO',
    technicalOwner: null,
    approvedAt: null,
    reviewDueAt: null,
    history: [{ at: now, by: actor.name, from: null, to: 'RASCUNHO', note: 'Criação' }],
    attachments: [],
    relatedMissions: input.relatedMissions ?? [],
    relatedMaterials: input.relatedMaterials ?? [],
    createdAt: now,
    updatedAt: now,
  };
  await insertDocIfAbsent(tx, doc);
  await audit(tx, actor, 'library.create', `doc:${id}`, { category: doc.category });
  return doc;
}

export async function updateDocContent(tx: Queryable, actor: Actor, id: string, input: UpdateDocRequest): Promise<KnowledgeDoc> {
  const current = await getDoc(tx, id, true);
  if (!current) throw notFound('Documento não encontrado.');
  const { note, demo, ...fields } = input;
  if (fields.source !== undefined) fields.source = requireSource(fields.source);
  await assertRelatedMissions(tx, fields.relatedMissions);
  const edited = editDoc(current, fields, actor.name, note?.trim() || 'Edição');
  if (demo !== undefined) edited.demo = demo;
  await saveDoc(tx, edited);
  await audit(tx, actor, 'library.edit', `doc:${id}`, { version: edited.version, fields: Object.keys(fields) });
  return present(edited, await listAttachments(tx, id), true);
}

/** Mesmas regras de @energia/knowledge, avaliadas antes para devolver 403 (permissão) separado de 422 (regra). */
const PERMISSION_FOR: Record<ContentStatus, 'library:edit' | 'library:approve' | 'library:publish' | 'library:review'> = {
  RASCUNHO: 'library:edit',
  REVISAO_TECNICA: 'library:edit',
  APROVADO: 'library:approve',
  PUBLICADO: 'library:publish',
  REVISAO_ARQUIVADO: 'library:review',
};

export async function transitionDoc(tx: Queryable, actor: Actor, id: string, input: TransitionRequest): Promise<KnowledgeDoc> {
  if (!can(actor.role, PERMISSION_FOR[input.to])) throw forbidden(`Seu perfil não pode mover o documento para "${input.to}".`);
  const current = await getDoc(tx, id, true);
  if (!current) throw notFound('Documento não encontrado.');
  let next: KnowledgeDoc;
  try {
    next = transition(current, {
      to: input.to,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      note: input.note,
      technicalOwner: input.technicalOwner,
      reviewDueAt: input.reviewDueAt,
    });
  } catch (e) {
    if (e instanceof WorkflowError) throw domainError(e.message);
    throw e;
  }
  await saveDoc(tx, next);
  await audit(tx, actor, 'library.transition', `doc:${id}`, { from: current.status, to: next.status });
  return present(next, await listAttachments(tx, id), true);
}

/** POST /library/docs/:id/read — registra consulta (doc_reads + progresso). Só documentos PUBLICADOS. */
export async function readDoc(tx: Queryable, userId: string, id: string): Promise<ReadDocResponse> {
  const doc = await getDoc(tx, id);
  if (!doc || doc.status !== 'PUBLICADO') throw notFound('Documento não encontrado.');
  await registerRead(tx, userId, id);
  const rec = await getProgress(tx, userId, true);
  if (!rec) throw notFound('Progresso não encontrado.');
  const { progress, newAchievements } = registerDocRead(rec.progress, id);
  if (progress !== rec.progress) await saveProgress(tx, progress);
  return { progress: await buildProgressView(tx, progress), newAchievements };
}

// ───────────────────────────── Anexos ─────────────────────────────

export interface IncomingFile {
  buffer: Buffer;
  declaredMime: string;
  filename: string | undefined;
}

/** Valida tamanho, MIME declarado E assinatura mágica; grava com chave aleatória; registra no banco e na auditoria. */
export async function addAttachment(
  tx: Queryable,
  store: UploadStore,
  actor: Actor,
  docId: string,
  file: IncomingFile,
): Promise<DocAttachment> {
  if (file.buffer.length === 0) throw invalidFile('Arquivo vazio.');
  if (file.buffer.length > UPLOAD_LIMITS.maxBytes) throw invalidFile('Arquivo acima do limite de 10 MB.');
  const declared = file.declaredMime.toLowerCase().split(';')[0]!.trim();
  if (!isAllowedMime(declared)) throw invalidFile('Tipo de arquivo não permitido. Envie PDF, PNG, JPEG ou WEBP.');
  const real = detectMime(file.buffer);
  if (!real || real !== declared) throw invalidFile('O conteúdo do arquivo não corresponde ao tipo informado.');

  const doc = await getDoc(tx, docId, true);
  if (!doc) throw notFound('Documento não encontrado.');
  if ((await listAttachments(tx, docId)).length >= MAX_ATTACHMENTS_PER_DOC) {
    throw conflict(`Limite de ${MAX_ATTACHMENTS_PER_DOC} anexos por documento atingido.`);
  }

  const key = store.newKey(MIME_EXTENSION[real]);
  await store.save(key, file.buffer);
  try {
    const row = await insertAttachment(tx, {
      id: randomUUID(),
      doc_id: docId,
      filename: sanitizeDisplayName(file.filename, real),
      mime: real,
      kind: kindOf(real),
      size_bytes: file.buffer.length,
      storage_key: key,
      uploaded_by: actor.id,
    });
    await audit(tx, actor, 'library.attachment.add', `doc:${docId}`, { attachmentId: row.id, kind: row.kind, sizeBytes: row.size_bytes });
    return toDocAttachment(row);
  } catch (err) {
    await store.remove(key).catch(() => undefined);
    throw err;
  }
}

/** Remove o registro (na transação) e devolve a chave para apagar o arquivo DEPOIS do commit. */
export async function removeAttachment(tx: Queryable, actor: Actor, docId: string, attachmentId: string): Promise<string> {
  const row = await findAttachment(tx, attachmentId);
  if (!row || row.doc_id !== docId) throw notFound('Anexo não encontrado.');
  await deleteAttachment(tx, attachmentId);
  await audit(tx, actor, 'library.attachment.remove', `doc:${docId}`, { attachmentId });
  return row.storage_key;
}

/** Anexo visível ao usuário: de documento PUBLICADO ou, para library:edit, de qualquer documento. */
export async function attachmentForDownload(q: Queryable, auth: AuthContext, fileId: string): Promise<AttachmentRow> {
  const row = await findAttachment(q, fileId);
  if (!row) throw notFound('Arquivo não encontrado.');
  if (!canEdit(auth)) {
    const doc = await getDoc(q, row.doc_id);
    if (!doc || doc.status !== 'PUBLICADO') throw notFound('Arquivo não encontrado.');
  }
  return row;
}
