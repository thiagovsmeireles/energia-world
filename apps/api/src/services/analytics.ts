import {
  MIN_GROUP_SIZE,
  type AssessmentRow,
  type DashboardView,
  type IndicatorsView,
  type UserIndicatorRow,
} from '@energia/contracts';
import { competencyRatio } from '@energia/game-core';
import type { Mission } from '@energia/missions';
import { COMPETENCIES, type Competency, type PlayerProgress } from '@energia/shared';
import type { Queryable } from '../db';
import { daysAgo, isoOrNull } from '../lib/sql';
import { countDocsByStatus, topDocs } from '../repos/docs';
import { countMissionsByStatus, listMissions } from '../repos/missions';
import { listActiveProgress } from '../repos/progress';
import { countOpenReports } from '../repos/reports';
import { listResults, type ResultRow } from '../repos/results';
import { listTeams } from '../repos/teams';
import { listTrainings } from '../repos/trainings';

/**
 * Indicadores AGREGADOS. Regra de k-anonimato (MIN_GROUP_SIZE): uma métrica calculada a partir de menos de
 * MIN_GROUP_SIZE pessoas distintas é suprimida (null/omitida), pois equivaleria a um dado individual.
 * Contagens simples (usuários, missões concluídas) não são suprimidas. Dados individuais só em
 * indicatorsUsers (permissão indicators:individual + auditoria).
 */

type Rows = Awaited<ReturnType<typeof loadBase>>;

async function loadBase(q: Queryable) {
  const [results, progress, missions] = await Promise.all([listResults(q), listActiveProgress(q), listMissions(q, false)]);
  return { results, progress, missions };
}

const round = (n: number, digits = 3): number => Math.round(n * 10 ** digits) / 10 ** digits;
const ratioOf = (r: ResultRow): number | null => (r.max_score > 0 ? Math.min(1, r.score / r.max_score) : null);

function avgScoreRatio(results: ResultRow[]): number | null {
  const ratios = results.map((r) => ({ u: r.user_id, v: ratioOf(r) })).filter((x): x is { u: string; v: number } => x.v !== null);
  if (new Set(ratios.map((x) => x.u)).size < MIN_GROUP_SIZE) return null;
  return round(ratios.reduce((s, x) => s + x.v, 0) / ratios.length);
}

function competencyStats(progress: Rows['progress']): DashboardView['competencies'] {
  return COMPETENCIES.map((c) => {
    let correct = 0;
    let total = 0;
    let contributors = 0;
    for (const p of progress) {
      const s = p.progress.competencies[c.id];
      if (s && s.total > 0) {
        correct += s.correct;
        total += s.total;
        contributors++;
      }
    }
    return { competency: c.id, label: c.label, avgRatio: contributors >= MIN_GROUP_SIZE && total > 0 ? round(correct / total) : null, samples: total };
  });
}

function recurringDifficulties(results: ResultRow[], missions: Mission[], limit: number): DashboardView['recurringDifficulties'] {
  const byMission = new Map(missions.map((m) => [m.id, m]));
  const agg = new Map<string, { missionId: string; nodeId: string; attempts: number; wrong: number; users: Set<string> }>();
  for (const r of results) {
    for (const d of r.decisions) {
      const key = `${r.mission_id}\u0000${d.nodeId}`;
      const a = agg.get(key) ?? { missionId: r.mission_id, nodeId: d.nodeId, attempts: 0, wrong: 0, users: new Set<string>() };
      a.attempts++;
      if (!d.correct) a.wrong++;
      a.users.add(r.user_id);
      agg.set(key, a);
    }
  }
  return [...agg.values()]
    .filter((a) => a.wrong > 0 && a.users.size >= MIN_GROUP_SIZE)
    .map((a) => {
      const m = byMission.get(a.missionId);
      const node = m?.nodes[a.nodeId];
      return {
        missionId: a.missionId,
        missionName: m?.name ?? a.missionId,
        nodeId: a.nodeId,
        prompt: node?.type === 'decisao' ? node.prompt : '',
        attempts: a.attempts,
        errorRate: round(a.wrong / a.attempts),
      };
    })
    .sort((x, y) => y.errorRate - x.errorRate || y.attempts - x.attempts || x.missionId.localeCompare(y.missionId))
    .slice(0, limit);
}

/** Missões concluídas = pares (usuário, missão) com ao menos um resultado SUCESSO/PARCIAL. */
function completedPairs(results: ResultRow[]): number {
  return new Set(results.filter((r) => r.outcome !== 'INTERROMPIDA').map((r) => `${r.user_id}|${r.mission_id}`)).size;
}

async function countActiveSince(q: Queryable, days: number | null): Promise<number> {
  const r = days === null
    ? await q.query<{ n: number }>('SELECT count(*)::int AS n FROM users WHERE active AND anonymized_at IS NULL')
    : await q.query<{ n: number }>('SELECT count(*)::int AS n FROM users WHERE active AND anonymized_at IS NULL AND last_seen_at >= $1', [daysAgo(days)]);
  return r.rows[0]?.n ?? 0;
}

async function pendingTrainingsCount(q: Queryable): Promise<number> {
  const now = Date.now();
  return (await listTrainings(q, true)).filter((t) => t.dueAt === null || Date.parse(t.dueAt) >= now).length;
}

export async function buildDashboard(q: Queryable): Promise<DashboardView> {
  const { results, progress, missions } = await loadBase(q);
  return {
    generatedAt: new Date().toISOString(),
    totalUsers: await countActiveSince(q, null),
    activeUsers7d: await countActiveSince(q, 7),
    missionsCompleted: completedPairs(results),
    avgScoreRatio: avgScoreRatio(results),
    openReports: await countOpenReports(q),
    contentPendingReview: (await countDocsByStatus(q, 'REVISAO_TECNICA')) + (await countMissionsByStatus(q, 'REVISAO_TECNICA')),
    pendingTrainings: await pendingTrainingsCount(q),
    competencies: competencyStats(progress),
    recurringDifficulties: recurringDifficulties(results, missions, 5),
    topDocs: await topDocs(q, 5),
  };
}

export async function buildIndicators(q: Queryable): Promise<IndicatorsView> {
  const { results, progress, missions } = await loadBase(q);
  const teams = await listTeams(q);
  const byTeam: IndicatorsView['byTeam'] = [];
  for (const t of teams) {
    // k-anonimato: equipes com menos de MIN_GROUP_SIZE membros são omitidas.
    if (t.members.length < MIN_GROUP_SIZE) continue;
    const members = progress.filter((p) => p.teamId === t.id);
    byTeam.push({
      teamId: t.id,
      teamName: t.name,
      members: t.members.length,
      avgLevel: members.length ? round(members.reduce((s, p) => s + p.progress.level, 0) / members.length, 1) : 0,
      missionsCompleted: members.reduce((s, p) => s + p.progress.completedMissions.length, 0),
    });
  }
  return {
    generatedAt: new Date().toISOString(),
    activeUsers: { d1: await countActiveSince(q, 1), d7: await countActiveSince(q, 7), d30: await countActiveSince(q, 30) },
    missionsCompleted: completedPairs(results),
    avgScoreRatio: avgScoreRatio(results),
    completionByMission: missions.map((m) => {
      const rs = results.filter((r) => r.mission_id === m.id);
      return { missionId: m.id, name: m.name, attempts: rs.length, completions: rs.filter((r) => r.outcome !== 'INTERROMPIDA').length };
    }),
    competencies: competencyStats(progress),
    byTeam,
    topDocs: await topDocs(q, 10),
    recurringDifficulties: recurringDifficulties(results, missions, 10),
    pendingTrainings: await pendingTrainingsCount(q),
  };
}

export async function buildAssessments(q: Queryable): Promise<AssessmentRow[]> {
  const { results, missions } = await loadBase(q);
  return missions.map((m) => {
    const rs = results.filter((r) => r.mission_id === m.id);
    const decisions = rs.flatMap((r) => r.decisions);
    const enough = new Set(rs.map((r) => r.user_id)).size >= MIN_GROUP_SIZE;
    return {
      missionId: m.id,
      name: m.name,
      category: m.category,
      attempts: rs.length,
      successes: rs.filter((r) => r.outcome === 'SUCESSO').length,
      partials: rs.filter((r) => r.outcome === 'PARCIAL').length,
      interruptions: rs.filter((r) => r.outcome === 'INTERROMPIDA').length,
      avgScoreRatio: enough ? avgScoreRatio(rs) : null,
      unsafeDecisionRate: enough && decisions.length ? round(decisions.filter((d) => d.safety === 'insegura').length / decisions.length) : null,
    };
  });
}

/** Dados INDIVIDUAIS — somente com indicators:individual; o chamador registra a consulta em auditoria. */
export async function buildUserIndicators(q: Queryable): Promise<UserIndicatorRow[]> {
  const r = await q.query<{ id: string; name: string; nickname: string; team_id: string | null; last_seen_at: Date | null; data: PlayerProgress }>(
    `SELECT u.id, u.name, u.nickname, u.team_id, u.last_seen_at, p.data
     FROM users u JOIN progress p ON p.user_id = u.id
     WHERE u.active AND u.anonymized_at IS NULL ORDER BY lower(u.name), u.id`,
  );
  return r.rows.map((x) => ({
    userId: x.id,
    name: x.name,
    nickname: x.nickname,
    teamId: x.team_id,
    level: x.data.level,
    xp: x.data.xp,
    missionsCompleted: x.data.completedMissions.length,
    competencies: Object.fromEntries(
      COMPETENCIES.map((c) => [c.id, ((v) => (v === null ? null : round(v)))(competencyRatio(x.data, c.id as Competency))]),
    ) as UserIndicatorRow['competencies'],
    lastSeenAt: isoOrNull(x.last_seen_at),
  }));
}
