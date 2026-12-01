import type { TrainingView } from '@energia/contracts';
import type { Queryable } from '../db';
import { json } from '../lib/sql';
import { getProgress } from '../repos/progress';
import { listTrainings } from '../repos/trainings';

/** Treinamentos ativos atribuídos à equipe do jogador, com o progresso dele (missões concluídas e documentos lidos). */
export async function trainingsForUser(q: Queryable, userId: string, teamId: string | null): Promise<TrainingView[]> {
  if (!teamId) return [];
  const mine = (await listTrainings(q, true)).filter((t) => t.teamIds.includes(teamId));
  if (!mine.length) return [];
  const rec = await getProgress(q, userId);
  const done = new Set(rec?.progress.completedMissions ?? []);
  const reads = await q.query<{ doc_id: string }>(
    `SELECT doc_id FROM doc_reads WHERE user_id = $1 AND doc_id IN (SELECT jsonb_array_elements_text($2::jsonb))`,
    [userId, json([...new Set(mine.flatMap((t) => t.docIds))])],
  );
  const read = new Set(reads.rows.map((r) => r.doc_id));
  const now = Date.now();
  return mine.map((t) => {
    const progress = {
      missionsDone: t.missionIds.filter((m) => done.has(m)).length,
      missionsTotal: t.missionIds.length,
      docsRead: t.docIds.filter((d) => read.has(d)).length,
      docsTotal: t.docIds.length,
    };
    const completed = progress.missionsDone === progress.missionsTotal && progress.docsRead === progress.docsTotal;
    return { ...t, progress, completed, overdue: !completed && t.dueAt !== null && Date.parse(t.dueAt) < now };
  });
}
