import { randomUUID } from 'node:crypto';
import type {
  ActiveRunsResponse,
  FinishedRun,
  MissionStep,
  MissionSummary,
  PlayerMission,
  PlayerMissionNode,
  PlayerChoice,
  RunResponse,
  StartRunResponse,
  StepResponse,
} from '@energia/contracts';
import { applyOutcome } from '@energia/game-core';
import {
  MISSION_CATEGORIES,
  MissionError,
  advance,
  checkPrerequisites,
  choose,
  collectedClues,
  finalize,
  reportAction,
  startRun as engineStartRun,
  type Mission,
  type MissionRun,
  type PlayerContext,
} from '@energia/missions';
import type { Queryable } from '../db';
import { conflict, domainError, notFound } from '../lib/errors';
import { getMission, listMissions } from '../repos/missions';
import { getProfileRow } from '../repos/profiles';
import { getProgress, saveProgress } from '../repos/progress';
import { hasRead } from '../repos/docs';
import { insertResult, lastOutcomes } from '../repos/results';
import { abandonActiveRuns, findRunForUser, insertRun, listActiveRuns, saveRun } from '../repos/runs';
import { buildProgressView } from './progress';

const categoryLabel = (id: string): string => MISSION_CATEGORIES.find((c) => c.id === id)?.label ?? id;

async function playerContext(q: Queryable, userId: string, forUpdate = false): Promise<PlayerContext & { progress: NonNullable<Awaited<ReturnType<typeof getProgress>>> }> {
  const progress = await getProgress(q, userId, forUpdate);
  if (!progress) throw notFound('Progresso não encontrado.');
  const profile = await getProfileRow(q, userId);
  return {
    level: progress.progress.level,
    completedMissions: progress.progress.completedMissions,
    track: profile?.track ?? null,
    progress,
  };
}

/** GET /missions — somente PUBLICADO, com disponibilidade e último resultado do jogador. */
export async function listForPlayer(q: Queryable, userId: string): Promise<MissionSummary[]> {
  const ctx = await playerContext(q, userId);
  const outcomes = await lastOutcomes(q, userId);
  const missions = await listMissions(q, true);
  return missions.map((m) => {
    const pre = checkPrerequisites(m, ctx);
    return {
      id: m.id,
      name: m.name,
      description: m.description,
      category: m.category,
      categoryLabel: categoryLabel(m.category),
      difficulty: m.difficulty,
      region: m.region,
      giverNpc: m.giverNpc,
      xp: m.xp,
      coop: m.coop ?? null,
      demo: m.demo,
      competencies: m.competencies,
      available: pre.ok,
      missing: pre.missing,
      completed: ctx.completedMissions.includes(m.id),
      lastOutcome: outcomes.get(m.id) ?? null,
    };
  });
}

/**
 * Remove o gabarito da missão antes de enviá-la ao jogador: nas decisões, as opções ficam só com {id, text}
 * (sem safety/points/feedback/interrupt/reference/competency/next). O feedback chega depois da escolha, em StepResponse.log.
 */
export function toPlayerMission(m: Mission): PlayerMission {
  const ref = (c?: { id: string; title: string }) => (c ? { id: c.id, title: c.title } : undefined);
  const nodes: Record<string, PlayerMissionNode> = {};
  for (const [key, n] of Object.entries(m.nodes)) {
    if (n.type === 'decisao') {
      const node: PlayerMissionNode = {
        id: n.id, type: 'decisao', prompt: n.prompt,
        choices: n.choices.map((c) => {
          const out: PlayerChoice = { id: c.id, text: c.text };
          if (c.requiresClue) out.requiresClue = c.requiresClue;
          if (c.requiresFlag) out.requiresFlag = c.requiresFlag;
          return out;
        }),
      };
      if (n.speaker !== undefined) node.speaker = n.speaker;
      nodes[key] = node;
    } else if (n.type === 'quiz') {
      const node: PlayerMissionNode = { id: n.id, type: 'quiz', prompt: n.prompt, options: n.options.map((o) => ({ id: o.id, text: o.text })) };
      if (n.speaker !== undefined) node.speaker = n.speaker;
      nodes[key] = node;
    } else if (n.type === 'ramo') {
      nodes[key] = { id: n.id, type: 'ramo' };
    } else if (n.type === 'checklist') {
      nodes[key] = {
        ...n,
        items: n.items.map((i) => (i.clue ? { ...i, clue: ref(i.clue) } : { id: i.id, text: i.text, action: i.action })),
      };
    } else if (n.type === 'objetivo' && n.clue) {
      nodes[key] = { ...n, clue: ref(n.clue) };
    } else {
      nodes[key] = n;
    }
  }
  return { ...m, nodes };
}

export async function getPublished(q: Queryable, id: string): Promise<PlayerMission> {
  const m = await getMission(q, id);
  if (!m || m.status !== 'PUBLICADO') throw notFound('Missão não encontrada.');
  const { version: _version, ...mission } = m;
  return toPlayerMission(mission);
}

/** POST /missions/:id/runs — snapshot da missão publicada; abandona execução ATIVA anterior da mesma missão. */
export async function startRun(tx: Queryable, userId: string, missionId: string): Promise<StartRunResponse> {
  const stored = await getMission(tx, missionId);
  if (!stored || stored.status !== 'PUBLICADO') throw notFound('Missão não encontrada.');
  const { version: _version, ...mission } = stored;
  const ctx = await playerContext(tx, userId);
  const pre = checkPrerequisites(mission, ctx);
  if (!pre.ok) throw domainError(`Pré-requisitos pendentes: ${pre.missing.join('; ')}`, { missing: pre.missing });
  let run: MissionRun;
  try {
    run = engineStartRun(mission, ctx);
  } catch (e) {
    if (e instanceof MissionError) throw domainError(e.message);
    throw e;
  }
  await abandonActiveRuns(tx, userId, missionId);
  const runId = randomUUID();
  await insertRun(tx, { id: runId, userId, mission, run });
  return { runId, run, clues: collectedClues(mission, run) };
}

export async function getRun(q: Queryable, userId: string, runId: string): Promise<RunResponse> {
  const row = await findRunForUser(q, runId, userId);
  if (!row) throw notFound('Execução não encontrada.');
  return { runId: row.id, run: row.run, clues: collectedClues(row.mission_snapshot, row.run) };
}

export async function activeRuns(q: Queryable, userId: string): Promise<ActiveRunsResponse> {
  const rows = await listActiveRuns(q, userId);
  return { runs: rows.map((r) => ({ runId: r.id, run: r.run, clues: collectedClues(r.mission_snapshot, r.run) })) };
}

export async function abandonRun(tx: Queryable, userId: string, runId: string): Promise<void> {
  const row = await findRunForUser(tx, runId, userId, true);
  if (!row) throw notFound('Execução não encontrada.');
  if (row.status !== 'ATIVA') throw conflict('Esta execução já foi encerrada.');
  await saveRun(tx, runId, row.run, 'ABANDONADA');
}

/**
 * POST /runs/:id/steps — o servidor executa o motor; o cliente envia apenas a intenção do passo.
 * Ao sair de ATIVA: finalize + applyOutcome + resultado + progresso gravados na MESMA transação.
 */
export async function applyStep(tx: Queryable, userId: string, runId: string, step: MissionStep): Promise<StepResponse> {
  const row = await findRunForUser(tx, runId, userId, true);
  if (!row) throw notFound('Execução não encontrada.');
  if (row.status !== 'ATIVA') throw conflict('Esta execução já foi encerrada.');
  const mission = row.mission_snapshot;

  let run = row.run;
  let matched: boolean | undefined;
  let gained: StepResponse['gained'];
  let log: StepResponse['log'];
  try {
    if (step.type === 'advance') {
      run = advance(mission, run);
    } else if (step.type === 'action') {
      matched = false;
      // Objetivo de leitura só vale se o jogador JÁ registrou a leitura do documento (POST /library/docs/:id/read).
      const readOk = step.action.kind !== 'read' || (await hasRead(tx, userId, step.action.target));
      if (readOk) {
        const r = reportAction(mission, run, step.action);
        run = r.run;
        matched = r.matched;
        if (r.gained?.length) gained = r.gained;
      }
    } else {
      const r = choose(mission, run, step.choiceId);
      run = r.run;
      log = r.log;
    }
  } catch (e) {
    if (e instanceof MissionError) throw domainError(e.message);
    throw e;
  }

  await saveRun(tx, runId, run, run.status);
  const response: StepResponse = { runId, run, clues: collectedClues(mission, run) };
  if (gained) response.gained = gained;
  if (matched !== undefined) response.matched = matched;
  if (log) response.log = log;

  if (run.status !== 'ATIVA') response.finished = await finishRun(tx, userId, runId, mission, run);
  return response;
}

async function finishRun(tx: Queryable, userId: string, runId: string, mission: Mission, run: MissionRun): Promise<FinishedRun> {
  const outcome = finalize(mission, run);
  const rec = await getProgress(tx, userId, true);
  if (!rec) throw notFound('Progresso não encontrado.');
  const decisionIds = run.decisions.map((d) => `${d.nodeId}:${d.choiceId}`);
  const at = new Date();
  const applied = applyOutcome(rec.progress, outcome, decisionIds, at);
  // XP efetivamente creditado (repetição de missão concluída rende menos) fica no resultado persistido.
  const credited = applied.progress.results[applied.progress.results.length - 1]?.xp ?? 0;
  await insertResult(tx, { id: randomUUID(), runId, userId, outcome, xp: credited, decisions: run.decisions, at });
  await saveProgress(tx, applied.progress);
  return {
    outcome: { ...outcome, xp: credited },
    progress: await buildProgressView(tx, applied.progress),
    newAchievements: applied.newAchievements,
    leveledUp: applied.leveledUp,
  };
}
