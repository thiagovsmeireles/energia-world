import type { ProgressView } from '@energia/contracts';
import { levelProgress, recommendContent } from '@energia/game-core';
import type { Competency, PlayerProgress } from '@energia/shared';
import type { Queryable } from '../db';
import { notFound } from '../lib/errors';
import { publishedDocIds } from '../repos/docs';
import { getProgress } from '../repos/progress';

/** Visão de progresso: nível, recomendações (somente documentos PUBLICADOS) e competências fracas. */
export function toProgressView(p: PlayerProgress, published: Set<string>): ProgressView {
  const { weak, recs } = recommendContent(p, 12);
  return {
    ...p,
    levelInfo: levelProgress(p.xp),
    recommendations: recs.filter((r) => published.has(r.docId)).slice(0, 4),
    weakCompetencies: weak.map((w) => ({ id: w.id as Competency, label: w.label, ratio: w.ratio })),
  };
}

export async function buildProgressView(q: Queryable, p: PlayerProgress): Promise<ProgressView> {
  return toProgressView(p, await publishedDocIds(q));
}

export async function loadProgressView(q: Queryable, userId: string): Promise<ProgressView> {
  const rec = await getProgress(q, userId);
  if (!rec) throw notFound('Progresso não encontrado.');
  return buildProgressView(q, rec.progress);
}
