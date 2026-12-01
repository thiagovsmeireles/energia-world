import type { Track } from '@energia/shared';
import type { Choice, Clue, DecisionLog, Mission, MissionNode, MissionOutcome, MissionRun, WorldAction } from './types';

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

/** Pistas e flags da execução (execuções antigas não têm os campos). */
export const runClues = (run: MissionRun): string[] => run.clues ?? [];
export const runFlags = (run: MissionRun): string[] => run.flags ?? [];

/** A opção está disponível para esta execução? (requisito de pista/flag cumprido) */
export function choiceAvailable(c: Pick<Choice, 'requiresClue' | 'requiresFlag'>, run: MissionRun): boolean {
  if (c.requiresClue && !runClues(run).includes(c.requiresClue)) return false;
  if (c.requiresFlag && !runFlags(run).includes(c.requiresFlag)) return false;
  return true;
}

/** Todas as pistas definidas na missão (objetivos e itens de checklist). */
export function missionClues(m: Mission): Clue[] {
  const out: Clue[] = [];
  for (const n of Object.values(m.nodes)) {
    if (n.type === 'objetivo' && n.clue) out.push(n.clue);
    else if (n.type === 'checklist') for (const i of n.items) if (i.clue) out.push(i.clue);
  }
  return out;
}

/** Pistas já coletadas, com o texto completo (usado pelo servidor; o PlayerMission só leva id/título). */
export function collectedClues(m: Mission, run: MissionRun): Clue[] {
  const have = new Set(runClues(run));
  return missionClues(m).filter((c) => have.has(c.id));
}

/** Resolve a fala de um diálogo conforme as flags de consequência ativas. */
export function resolveDialogue(node: Extract<MissionNode, { type: 'dialogo' }>, run: MissionRun): { speaker: string; text: string } {
  const flags = runFlags(run);
  const v = node.when?.find((w) => flags.includes(w.flag));
  return { speaker: v?.speaker ?? node.speaker, text: v?.text ?? node.text };
}

/** Progresso de um nó checklist: itens concluídos, total e quantos são exigidos para seguir. */
export function checklistProgress(
  node: Extract<MissionNode, { type: 'checklist' }>,
  run: MissionRun,
): { done: string[]; total: number; required: number } {
  const done = (run.checklist?.[node.id] ?? []).filter((id) => node.items.some((i) => i.id === id));
  const required = Math.min(node.items.length, Math.max(1, node.required ?? node.items.length));
  return { done, total: node.items.length, required };
}

/**
 * Pontuação máxima = soma do melhor caminho seguro (DFS por maior soma de pontos).
 * Assume que todas as pistas podem ser coletadas: quem não investiga não alcança 100%.
 */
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
    else if (n.type === 'quiz') v = Math.max(0, n.points) + visit(n.next, stack);
    else if (n.type === 'ramo') v = Math.max(visit(n.next, stack), ...n.cases.map((c) => visit(c.next, stack)));
    else if (n.type !== 'fim') v = visit(n.next, stack);
    stack.delete(id);
    memo.set(id, v);
    return v;
  };
  return visit(m.start, new Set());
}

const MAX_AUTO_HOPS = 50;

/** Resolve nós automáticos (ramo) a partir do nó atual e atualiza o status em nós finais. */
function settle(m: Mission, run: MissionRun): MissionRun {
  let r = run;
  for (let hops = 0; hops < MAX_AUTO_HOPS; hops++) {
    const n = m.nodes[r.nodeId];
    if (!n) throw new MissionError(`Nó inexistente: ${r.nodeId}`);
    if (n.type === 'ramo') {
      const flags = runFlags(r);
      const hit = n.cases.find((c) => (c.absent ? !flags.includes(c.flag) : flags.includes(c.flag)));
      r = { ...r, nodeId: hit?.next ?? n.next };
      continue;
    }
    if (n.type === 'fim') r = { ...r, status: n.outcome };
    return r;
  }
  throw new MissionError('Ramificação em ciclo');
}

function moveTo(m: Mission, run: MissionRun, next: string): MissionRun {
  if (!m.nodes[next]) throw new MissionError(`Nó inexistente: ${next}`);
  return settle(m, { ...run, nodeId: next });
}

const addUnique = (list: string[] | undefined, ...ids: string[]): string[] => [...new Set([...(list ?? []), ...ids])];

export function startRun(m: Mission, ctx: PlayerContext, now = Date.now()): MissionRun {
  const pre = checkPrerequisites(m, ctx);
  if (!pre.ok) throw new MissionError(`Pré-requisitos pendentes: ${pre.missing.join('; ')}`);
  const run: MissionRun = {
    missionId: m.id, nodeId: m.start, status: 'ATIVA', score: 0, maxScore: computeMaxScore(m),
    decisions: [], completedObjectives: [], clues: [], flags: [], checklist: {}, startedAt: now,
  };
  return settle(m, run);
}

export function currentNode(m: Mission, run: MissionRun): MissionNode {
  const n = m.nodes[run.nodeId];
  if (!n) throw new MissionError(`Nó inexistente: ${run.nodeId}`);
  return n;
}

/** Avança diálogo — ou conclui uma investigação (checklist com `required` atingido). */
export function advance(m: Mission, run: MissionRun): MissionRun {
  if (run.status !== 'ATIVA') throw new MissionError('Missão encerrada');
  const n = currentNode(m, run);
  if (n.type === 'checklist') {
    const p = checklistProgress(n, run);
    if (p.done.length < p.required) throw new MissionError(`Conclua ao menos ${p.required} item(ns) do checklist (${p.done.length}/${p.required}).`);
    return moveTo(m, run, n.next);
  }
  if (n.type !== 'dialogo') throw new MissionError('O nó atual não é um diálogo');
  return moveTo(m, run, n.next);
}

const sameAction = (a: WorldAction, b: WorldAction) => a.kind === b.kind && a.target === b.target;

/**
 * Registra uma ação do mundo; avança somente se corresponder ao objetivo atual (ou a um item ainda
 * pendente do checklist atual). `gained` traz as pistas coletadas neste passo.
 */
export function reportAction(m: Mission, run: MissionRun, action: WorldAction): { run: MissionRun; matched: boolean; gained?: Clue[] } {
  if (run.status !== 'ATIVA') return { run, matched: false };
  const n = currentNode(m, run);
  if (n.type === 'objetivo') {
    if (!sameAction(n.action, action)) return { run, matched: false };
    const withClue: MissionRun = {
      ...run,
      completedObjectives: [...run.completedObjectives, n.id],
      clues: n.clue ? addUnique(run.clues, n.clue.id) : run.clues,
    };
    const r = moveTo(m, withClue, n.next);
    return n.clue ? { run: r, matched: true, gained: [n.clue] } : { run: r, matched: true };
  }
  if (n.type === 'checklist') {
    const p = checklistProgress(n, run);
    const item = n.items.find((i) => !p.done.includes(i.id) && sameAction(i.action, action));
    if (!item) return { run, matched: false };
    const done = [...p.done, item.id];
    let r: MissionRun = {
      ...run,
      completedObjectives: [...run.completedObjectives, `${n.id}/${item.id}`],
      checklist: { ...(run.checklist ?? {}), [n.id]: done },
      clues: item.clue ? addUnique(run.clues, item.clue.id) : run.clues,
    };
    if (done.length >= n.items.length) r = moveTo(m, r, n.next);
    return item.clue ? { run: r, matched: true, gained: [item.clue] } : { run: r, matched: true };
  }
  return { run, matched: false };
}

/** Aplica uma decisão (ou resposta de quiz). Decisões inseguras com interrupt encerram a simulação com explicação. */
export function choose(m: Mission, run: MissionRun, choiceId: string): { run: MissionRun; log: DecisionLog } {
  if (run.status !== 'ATIVA') throw new MissionError('Missão encerrada');
  const n = currentNode(m, run);
  if (n.type === 'quiz') {
    const o = n.options.find((x) => x.id === choiceId);
    if (!o) throw new MissionError('Opção inválida');
    const correct = o.id === n.answer;
    const points = correct ? Math.max(0, n.points) : 0;
    const log: DecisionLog = {
      nodeId: n.id, choiceId: o.id, safety: correct ? 'segura' : 'neutra', points,
      feedback: `${correct ? 'Correto. ' : 'Ainda não. '}${n.explanation}`, competency: n.competency, correct,
    };
    const base: MissionRun = { ...run, score: run.score + points, decisions: [...run.decisions, log] };
    return { run: moveTo(m, base, n.next), log };
  }
  if (n.type !== 'decisao') throw new MissionError('O nó atual não é uma decisão');
  const c = n.choices.find((x) => x.id === choiceId);
  if (!c) throw new MissionError('Opção inválida');
  if (!choiceAvailable(c, run)) throw new MissionError('Opção indisponível: falta uma pista ou condição.');
  const correct = c.safety !== 'insegura' && c.points > 0;
  const log: DecisionLog = { nodeId: n.id, choiceId: c.id, safety: c.safety, points: c.points, feedback: c.feedback, competency: c.competency, correct };
  const base: MissionRun = { ...run, score: run.score + Math.max(0, c.points), decisions: [...run.decisions, log] };
  if (c.interrupt) {
    return { run: { ...base, score: run.score, status: 'INTERROMPIDA', interruption: { reason: c.feedback, reference: c.reference } }, log };
  }
  const withFlags = c.setFlags?.length ? { ...base, flags: addUnique(base.flags, ...c.setFlags) } : base;
  return { run: moveTo(m, withFlags, c.next), log };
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
    if (node?.type === 'quiz') return node.reference;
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
