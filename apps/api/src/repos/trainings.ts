import type { Training } from '@energia/contracts';
import type { Queryable } from '../db';
import { buildSet, iso, isoOrNull, json } from '../lib/sql';

interface Row {
  id: string;
  title: string;
  description: string;
  mission_ids: string[];
  doc_ids: string[];
  team_ids: string[];
  due_at: Date | null;
  active: boolean;
  created_by: string | null;
  creator_name: string | null;
  created_at: Date;
}

const SELECT = `SELECT t.id, t.title, t.description, t.mission_ids, t.doc_ids, t.team_ids, t.due_at, t.active, t.created_by,
  u.name AS creator_name, t.created_at FROM trainings t LEFT JOIN users u ON u.id = t.created_by`;

const toTraining = (r: Row): Training => ({
  id: r.id,
  title: r.title,
  description: r.description,
  missionIds: r.mission_ids,
  docIds: r.doc_ids,
  teamIds: r.team_ids,
  dueAt: isoOrNull(r.due_at),
  active: r.active,
  createdBy: r.creator_name ?? 'Usuário removido',
  createdAt: iso(r.created_at),
});

export async function listTrainings(q: Queryable, onlyActive = false): Promise<Training[]> {
  const r = await q.query<Row>(`${SELECT} ${onlyActive ? 'WHERE t.active' : ''} ORDER BY t.created_at DESC, t.id`);
  return r.rows.map(toTraining);
}

export async function findTraining(q: Queryable, id: string): Promise<Training | null> {
  const r = await q.query<Row>(`${SELECT} WHERE t.id = $1`, [id]);
  return r.rows[0] ? toTraining(r.rows[0]) : null;
}

export interface TrainingData {
  title: string;
  description: string;
  missionIds: string[];
  docIds: string[];
  teamIds: string[];
  dueAt: string | null;
}

export async function insertTraining(q: Queryable, id: string, t: TrainingData, createdBy: string): Promise<void> {
  await q.query(
    `INSERT INTO trainings (id, title, description, mission_ids, doc_ids, team_ids, due_at, created_by)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8)`,
    [id, t.title, t.description, json(t.missionIds), json(t.docIds), json(t.teamIds), t.dueAt, createdBy],
  );
}

export async function updateTraining(q: Queryable, id: string, patch: Partial<TrainingData> & { active?: boolean }): Promise<void> {
  const { clause, values } = buildSet(
    {
      title: patch.title,
      description: patch.description,
      mission_ids: patch.missionIds && json(patch.missionIds),
      doc_ids: patch.docIds && json(patch.docIds),
      team_ids: patch.teamIds && json(patch.teamIds),
      due_at: patch.dueAt,
      active: patch.active,
    },
    2,
  );
  if (!clause) return;
  // Colunas jsonb recebem texto JSON; o cast explícito garante o tipo nos dois motores.
  const typed = clause.replace(/(mission_ids|doc_ids|team_ids) = (\$\d+)/g, '$1 = $2::jsonb');
  await q.query(`UPDATE trainings SET ${typed}, updated_at = now() WHERE id = $1`, [id, ...values]);
}
