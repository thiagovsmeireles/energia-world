import type { Track } from '@energia/shared';
import type { DecisionLog, Mission, MissionNode, MissionOutcome, MissionRun, WorldAction } from './types';

export class MissionError extends Error {}

export interface PlayerContext {
  level: number;
  completedMissions: string[];
  track: Track | null;
}

export function checkPrerequisites(m: Mission, ctx: PlayerContext): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (m.status !== 'PUBLICADO') missing.push('Missão não publicada');
  for (const req of m.prerequisites.missions ?? []) if (!ctx.completedMissions.includes(req)) missing.push(`Concluir missão ${req}`);
  if (m.prerequisites.minLevel && ctx.level < m.prerequisites.minLevel) missing.push(`Nível mínimo ${m.prerequisites.minLevel}`);
  if (m.prerequisites.track && ctx.track !== m.prerequisites.track) missing.push(`Trilha ${m.prerequisites.track === 'LINHA_VIVA' ? 'Linha Viva' : 'Linha Morta'}`);
  return { ok: missing.length === 0, missing };
}

/** Pontuação máxima = soma do melhor caminho seguro (DFS por maior soma de pontos). */
export function computeMaxScore(m: Mission): number {
  const memo = new Map<string, number>();
  const visit = (id: string, stack: Set<string>): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (stack.has(id)) return 0;
    const n = m.nodes[id];
    if (!n) return 0;
    stack.add(id);
    let v = 0;
    if (n.type === 'decisao') v = Math.max(0, ...n.choices.filter((c) => !c.interrupt).map((c) => c.points + visit(c.next, stack)));
    else if (n.type !== 'fim') v = visit(n.next, stack);
    stack.delete(id);
    memo.set(id, v);
    return v;
  };
  return visit(m.start, new Set());
}

export function startRun(m: Mission, ctx: PlayerContext, now = Date.now()): MissionRun {
  const pre = checkPrerequisites(m, ctx);
  if (!pre.ok) throw new MissionError(`Pré-requisitos pendentes: ${pre.missing.join('; ')}`);
  return { missionId: m.id, nodeId: m.start, status: 'ATIVA', score: 0, maxScore: computeMaxScore(m), decisions: [], completedObjectives: [], startedAt: now };
}

export function currentNode(m: Mission, run: MissionRun): MissionNode {
  const n = m.nodes[run.nodeId];
  if (!n) throw new MissionError(`Nó inexistente: ${run.nodeId}`);
  return n;
}

function moveTo(m: Mission, run: MissionRun, next: string): MissionRun {
  const n = m.nodes[next];
  if (!n) throw new MissionError(`Nó inexistente: ${next}`);
  const r = { ...run, nodeId: next };
  if (n.type === 'fim') r.status = n.outcome;
  return r;
}

/** Avança diálogo. */
export function advance(m: Mission, run: MissionRun): MissionRun {
  if (run.status !== 'ATIVA') throw new MissionError('Missão encerrada');
  const n = currentNode(m, run);
  if (n.type !== 'dialogo') throw new MissionError('O nó atual não é um diálogo');
  return moveTo(m, run, n.next);
}

/** Registra uma ação do mundo; avança somente se corresponder ao objetivo atual. */
export function reportAction(m: Mission, run: MissionRun, action: WorldAction): { run: MissionRun; matched: boolean } {
  if (run.status !== 'ATIVA') return { run, matched: false };
  const n = currentNode(m, run);
  if (n.type !== 'objetivo') return { run, matched: false };
  if (n.action.kind !== action.kind || n.action.target !== action.target) return { run, matched: false };
  const r = moveTo(m, { ...run, completedObjectives: [...run.completedObjectives, n.id] }, n.next);
  return { run: r, matched: true };
}

/** Aplica uma decisão. Decisões inseguras com interrupt encerram a simulação com explicação. */
export function choose(m: Mission, run: MissionRun, choiceId: string): { run: MissionRun; log: DecisionLog } {
  if (run.status !== 'ATIVA') throw new MissionError('Missão encerrada');
  const n = currentNode(m, run);
  if (n.type !== 'decisao') throw new MissionError('O nó atual não é uma decisão');
  const c = n.choices.find((x) => x.id === choiceId);
  if (!c) throw new MissionError('Opção inválida');
  const correct = c.safety !== 'insegura' && c.points > 0;
  const log: DecisionLog = { nodeId: n.id, choiceId: c.id, safety: c.safety, points: c.points, feedback: c.feedback, competency: c.competency, correct };
  const base: MissionRun = { ...run, score: run.score + Math.max(0, c.points), decisions: [...run.decisions, log] };
  if (c.interrupt) {
    return { run: { ...base, score: run.score, status: 'INTERROMPIDA', interruption: { reason: c.feedback, reference: c.reference } }, log };
  }
  return { run: moveTo(m, base, c.next), log };
}

/**
 * Calcula o resultado. XP depende apenas da qualidade das decisões — o tempo
 * NUNCA é considerado (não se recompensa pressa). Interrupção por insegurança = 0 XP.
 */
export function finalize(m: Mission, run: MissionRun): MissionOutcome {
  if (run.status === 'ATIVA') throw new MissionError('Missão ainda ativa');
  const ratio = run.maxScore > 0 ? Math.min(1, run.score / run.maxScore) : 1;
  const anyUnsafe = run.decisions.some((d) => d.safety === 'insegura');
  let xp = 0;
  if (run.status === 'SUCESSO') xp = Math.round(m.xp * (anyUnsafe ? Math.min(ratio, 0.5) : ratio));
  else if (run.status === 'PARCIAL') xp = Math.round(m.xp * 0.4 * ratio);
  const wrongRefs = run.decisions.filter((d) => !d.correct).map((d) => {
    const node = m.nodes[d.nodeId];
    return node?.type === 'decisao' ? node.choices.find((c) => c.id === d.choiceId)?.reference : undefined;
  });
  const recommended = [...new Set([...(run.interruption?.reference ? [run.interruption.reference] : []), ...wrongRefs.filter((x): x is string => !!x)])];
  return {
    missionId: m.id,
    outcome: run.status,
    score: run.score,
    maxScore: run.maxScore,
    xp,
    competencyDeltas: run.decisions.filter((d) => d.competency).map((d) => ({ competency: d.competency!, correct: d.correct })),
    feedback: run.decisions.map((d) => d.feedback),
    recommendedDocs: recommended.length ? recommended : run.status === 'SUCESSO' ? [] : m.references,
  };
}

/** Repete um caminho de decisões no servidor (validação autoritativa). */
export function replay(m: Mission, ctx: PlayerContext, steps: Array<{ type: 'advance' } | { type: 'action'; action: WorldAction } | { type: 'choose'; choiceId: string }>): MissionRun {
  let run = startRun(m, ctx);
  for (const s of steps) {
    if (run.status !== 'ATIVA') break;
    if (s.type === 'advance') run = advance(m, run);
    else if (s.type === 'action') run = reportAction(m, run, s.action).run;
    else run = choose(m, run, s.choiceId).run;
  }
  return run;
}
