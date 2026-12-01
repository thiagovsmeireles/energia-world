import {
  advance,
  choose,
  currentNode,
  finalize,
  reportAction,
  startRun,
  type DecisionLog,
  type Mission,
  type MissionNode,
  type MissionOutcome,
  type MissionRun,
} from '@energia/missions';

/**
 * PRÉ-VISUALIZAÇÃO local do editor: executa o motor de @energia/missions no navegador
 * apenas como simulação de teste. Nada é enviado nem gravado — o resultado oficial
 * de uma missão só existe quando a API executa o motor (o cliente nunca decide XP).
 */

/** Cópia para teste: ignora status e pré-requisitos, que não se aplicam à pré-visualização. */
export function previewCopy(mission: Mission): Mission {
  return { ...mission, status: 'PUBLICADO', prerequisites: {} };
}

const PREVIEW_CONTEXT = { level: 1, completedMissions: [] as string[], track: null };

export interface PreviewState {
  mission: Mission;
  run: MissionRun;
  /** Último registro educativo de decisão (feedback exibido ao autor). */
  lastLog: DecisionLog | null;
  /** Resultado simulado quando a execução termina. */
  outcome: MissionOutcome | null;
}

export type PreviewStep = { type: 'advance' } | { type: 'complete-objective' } | { type: 'choose'; choiceId: string };

export function startPreview(mission: Mission, now: number = Date.now()): PreviewState {
  const m = previewCopy(mission);
  const run = startRun(m, PREVIEW_CONTEXT, now);
  return settle({ mission: m, run, lastLog: null, outcome: null });
}

function settle(s: PreviewState): PreviewState {
  return s.run.status === 'ATIVA' ? s : { ...s, outcome: finalize(s.mission, s.run) };
}

export function previewNode(s: PreviewState): MissionNode {
  return currentNode(s.mission, s.run);
}

/** Aplica um passo. Objetivos são simulados reportando exatamente a ação esperada pelo nó. */
export function stepPreview(s: PreviewState, step: PreviewStep): PreviewState {
  if (s.run.status !== 'ATIVA') return s;
  if (step.type === 'advance') return settle({ ...s, run: advance(s.mission, s.run), lastLog: null });
  if (step.type === 'complete-objective') {
    const node = previewNode(s);
    if (node.type !== 'objetivo') return s;
    return settle({ ...s, run: reportAction(s.mission, s.run, node.action).run, lastLog: null });
  }
  const res = choose(s.mission, s.run, step.choiceId);
  return settle({ ...s, run: res.run, lastLog: res.log });
}

export const OUTCOME_LABELS: Record<MissionOutcome['outcome'], string> = {
  SUCESSO: 'Sucesso',
  PARCIAL: 'Parcial',
  INTERROMPIDA: 'Interrompida por decisão insegura',
};

export const ACTION_LABELS: Record<Extract<MissionNode, { type: 'objetivo' }>['action']['kind'], string> = {
  talk: 'Conversar com',
  visit: 'Visitar',
  inspect: 'Inspecionar',
  interact: 'Interagir com',
  read: 'Ler documento',
};
