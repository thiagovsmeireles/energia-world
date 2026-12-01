import { DEMO_CONTENT_SEAL } from '@energia/shared';
import type { CategoryId, KnowledgeDoc } from './types';

/** Data-base determinística do conteúdo demonstrativo (seed e testes). */
export const SEED_T0 = '2026-11-01T12:00:00.000Z';
export const SEED_REVIEW_DUE = '2027-11-01T12:00:00.000Z';
export const DEMO_SOURCE = 'Conteúdo demonstrativo ENERGIA WORLD — sem valor normativo. Substituir por documento oficial aprovado.';

export interface DocRelated {
  missions?: string[];
  materials?: string[];
}

/**
 * Fábrica única dos documentos demonstrativos. Todo material nasce com o selo DEMO,
 * fonte explícita, versão 1 e histórico de publicação — sem parâmetros operacionais reais.
 */
export function makeDoc(
  id: string,
  category: CategoryId,
  title: string,
  summary: string,
  paragraphs: string[],
  tags: string[],
  related: DocRelated = {},
): KnowledgeDoc {
  const body = [DEMO_CONTENT_SEAL, '', ...paragraphs].join('\n\n');
  return {
    id,
    category,
    title,
    summary,
    body,
    tags,
    source: DEMO_SOURCE,
    demo: true,
    version: 1,
    versions: [{ version: 1, title, summary, body, changedBy: 'Sistema (seed)', changedAt: SEED_T0, note: 'Versão demonstrativa inicial' }],
    status: 'PUBLICADO',
    technicalOwner: 'A designar pela Construtora Energia',
    approvedAt: SEED_T0,
    reviewDueAt: SEED_REVIEW_DUE,
    history: [
      { at: SEED_T0, by: 'Sistema (seed)', from: null, to: 'RASCUNHO', note: 'Criação demonstrativa' },
      { at: SEED_T0, by: 'Sistema (seed)', from: 'RASCUNHO', to: 'PUBLICADO', note: 'Publicado apenas como demonstração da plataforma' },
    ],
    attachments: [],
    relatedMissions: related.missions ?? [],
    relatedMaterials: related.materials ?? [],
    createdAt: SEED_T0,
    updatedAt: SEED_T0,
  };
}
