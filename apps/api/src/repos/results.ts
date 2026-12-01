import type { DecisionLog, MissionOutcome } from '@energia/missions';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

export interface ResultRow {
  user_id: string;
  mission_id: string;
  outcome: MissionOutcome['outcome'];
  score: number;
  max_score: number;
  xp: number;
  decisions: DecisionLog[];
  completed_at: Date;
}

export async function insertResult(
  q: Queryable,
  r: { id: string; runId: string; userId: string; outcome: MissionOutcome; xp: number; decisions: DecisionLog[]; at: Date },
): Promise<void> {
  await q.query(
    `INSERT INTO mission_results (id, run_id, user_id, mission_id, outcome, score, max_score, xp, decisions, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)`,
    [r.id, r.runId, r.userId, r.outcome.missionId, r.outcome.outcome, r.outcome.score, r.outcome.maxScore, r.xp, json(r.decisions), r.at],
  );
}

/** Último resultado por missão do jogador. */
export async function lastOutcomes(q: Queryable, userId: string): Promise<Map<string, MissionOutcome['outcome']>> {
  const r = await q.query<{ mission_id: string; outcome: MissionOutcome['outcome'] }>(
    `SELECT DISTINCT ON (mission_id) mission_id, outcome FROM mission_results
     WHERE user_id = $1 ORDER BY mission_id, completed_at DESC, id`,
    [userId],
  );
  return new Map(r.rows.map((x) => [x.mission_id, x.outcome]));
}

/** Todos os resultados, inclusive de contas anonimizadas (agregados são preservados). */
export async function listResults(q: Queryable): Promise<(ResultRow & { team_id: string | null })[]> {
  const r = await q.query<ResultRow & { team_id: string | null }>(
    `SELECT r.user_id, r.mission_id, r.outcome, r.score, r.max_score, r.xp, r.decisions, r.completed_at, u.team_id
     FROM mission_results r JOIN users u ON u.id = r.user_id`,
  );
  return r.rows;
}
