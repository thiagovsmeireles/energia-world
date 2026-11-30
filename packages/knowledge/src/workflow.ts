import { can, type ContentStatus, type Role } from '@energia/shared';
import type { KnowledgeDoc } from './types';

/** Transições permitidas: RASCUNHO → REVISÃO TÉCNICA → APROVADO → PUBLICADO → REVISÃO/ARQUIVADO */
export const TRANSITIONS: Record<ContentStatus, ContentStatus[]> = {
  RASCUNHO: ['REVISAO_TECNICA'],
  REVISAO_TECNICA: ['APROVADO', 'RASCUNHO'],
  APROVADO: ['PUBLICADO', 'RASCUNHO'],
  PUBLICADO: ['REVISAO_ARQUIVADO'],
  REVISAO_ARQUIVADO: ['RASCUNHO'],
};

export const STATUS_LABELS: Record<ContentStatus, string> = {
  RASCUNHO: 'Rascunho',
  REVISAO_TECNICA: 'Revisão técnica',
  APROVADO: 'Aprovado',
  PUBLICADO: 'Publicado',
  REVISAO_ARQUIVADO: 'Revisão/Arquivado',
};

export class WorkflowError extends Error {}

function requiredPermission(to: ContentStatus) {
  switch (to) {
    case 'REVISAO_TECNICA':
    case 'RASCUNHO':
      return 'library:edit' as const;
    case 'APROVADO':
      return 'library:approve' as const;
    case 'PUBLICADO':
      return 'library:publish' as const;
    case 'REVISAO_ARQUIVADO':
      return 'library:review' as const;
  }
}

export interface TransitionInput {
  to: ContentStatus;
  actorId: string;
  actorName: string;
  actorRole: Role;
  note?: string;
  technicalOwner?: string;
  reviewDueAt?: string;
  now?: Date;
}

/** Aplica uma transição validando RBAC e regras de procedência. Retorna novo documento (imutável). */
export function transition(doc: KnowledgeDoc, input: TransitionInput): KnowledgeDoc {
  const allowed = TRANSITIONS[doc.status];
  if (!allowed.includes(input.to)) {
    throw new WorkflowError(`Transição inválida: ${doc.status} → ${input.to}`);
  }
  const perm = requiredPermission(input.to);
  if (!can(input.actorRole, perm)) {
    throw new WorkflowError(`Perfil ${input.actorRole} não possui permissão ${perm}`);
  }
  if (!doc.source?.trim()) throw new WorkflowError('Conteúdo sem fonte/procedência identificada não pode avançar.');

  const now = (input.now ?? new Date()).toISOString();
  const next: KnowledgeDoc = { ...doc, history: [...doc.history], updatedAt: now };

  if (input.to === 'APROVADO') {
    const owner = input.technicalOwner ?? doc.technicalOwner;
    if (!owner) throw new WorkflowError('Aprovação exige responsável técnico designado.');
    next.technicalOwner = owner;
    next.approvedAt = now;
    next.reviewDueAt =
      input.reviewDueAt ?? new Date(Date.parse(now) + 365 * 24 * 3600 * 1000).toISOString();
  }
  if (input.to === 'PUBLICADO' && !next.approvedAt) {
    throw new WorkflowError('Publicação exige aprovação prévia.');
  }
  if (input.to === 'RASCUNHO') {
    next.approvedAt = null;
  }
  next.status = input.to;
  next.history.push({ at: now, by: input.actorName, from: doc.status, to: input.to, note: input.note });
  return next;
}

/** Cria uma nova versão editorial: volta para RASCUNHO e registra versão anterior. */
export function editDoc(
  doc: KnowledgeDoc,
  changes: Partial<Pick<KnowledgeDoc, 'title' | 'summary' | 'body' | 'tags' | 'category' | 'source' | 'relatedMissions' | 'relatedMaterials'>>,
  by: string,
  note = 'Edição',
  now = new Date(),
): KnowledgeDoc {
  const at = now.toISOString();
  const merged = { ...doc, ...changes };
  const newVersion = doc.version + 1;
  return {
    ...merged,
    version: newVersion,
    versions: [
      ...doc.versions,
      { version: newVersion, title: merged.title, summary: merged.summary, body: merged.body, changedBy: by, changedAt: at, note },
    ],
    status: 'RASCUNHO',
    approvedAt: null,
    history: [...doc.history, { at, by, from: doc.status, to: 'RASCUNHO', note: `Nova versão v${newVersion}: ${note}` }],
    updatedAt: at,
  };
}

export function isVisibleToPlayers(doc: KnowledgeDoc): boolean {
  return doc.status === 'PUBLICADO';
}
