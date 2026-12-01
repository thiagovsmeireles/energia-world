import type { BranchCase, Choice, ChecklistItem, Clue, DialogueVariant, Mission, MissionNode, WorldActionKind } from './types';

/**
 * Helpers de autoria do catálogo. Conteúdo sempre demonstrativo: atitudes (parar, comunicar, consultar
 * documento, verificar autorização, registrar) — nunca parâmetros elétricos, distâncias, tempos ou procedimentos.
 */
export const dlg = (id: string, speaker: string, text: string, next: string, when?: DialogueVariant[]): MissionNode =>
  when?.length ? { id, type: 'dialogo', speaker, text, next, when } : { id, type: 'dialogo', speaker, text, next };
export const obj = (id: string, text: string, kind: WorldActionKind, target: string, next: string, hint?: string, clue?: Clue): MissionNode => {
  const n: MissionNode = { id, type: 'objetivo', text, action: { kind, target }, next, hint };
  if (clue) n.clue = clue;
  return n;
};
export const dec = (id: string, prompt: string, choices: Choice[], speaker?: string): MissionNode => ({ id, type: 'decisao', prompt, choices, speaker });
export const end = (id: string, text: string, outcome: 'SUCESSO' | 'PARCIAL' = 'SUCESSO'): MissionNode => ({ id, type: 'fim', outcome, text });
export const nodes = (...ns: MissionNode[]) => Object.fromEntries(ns.map((n) => [n.id, n]));
export const safe = (id: string, text: string, next: string, feedback: string, points = 10, extra: Partial<Choice> = {}): Choice =>
  ({ id, text, next, feedback, points, safety: 'segura', ...extra });
export const unsafe = (id: string, text: string, feedback: string, reference?: string, extra: Partial<Choice> = {}): Choice =>
  ({ id, text, next: '', feedback, points: 0, safety: 'insegura', interrupt: true, reference, ...extra });
export const neutral = (id: string, text: string, next: string, feedback: string, points = 0, extra: Partial<Choice> = {}): Choice =>
  ({ id, text, next, feedback, points, safety: 'neutra', ...extra });

export const clue = (id: string, title: string, text: string): Clue => ({ id, title, text });
export const item = (id: string, text: string, kind: WorldActionKind, target: string, c?: Clue): ChecklistItem =>
  c ? { id, text, action: { kind, target }, clue: c } : { id, text, action: { kind, target } };
export const chk = (id: string, text: string, items: ChecklistItem[], next: string, opts: { required?: number; hint?: string } = {}): MissionNode => {
  const n: MissionNode = { id, type: 'checklist', text, items, next };
  if (opts.required !== undefined) n.required = opts.required;
  if (opts.hint) n.hint = opts.hint;
  return n;
};
/** Checkpoint de quiz: opções [texto...] com ids a, b, c...; `answer` é o id correto. */
export const quiz = (
  id: string, prompt: string, options: string[], answer: 'a' | 'b' | 'c' | 'd', explanation: string, next: string,
  opts: { points?: number; competency?: Choice['competency']; reference?: string; speaker?: string } = {},
): MissionNode => ({
  id, type: 'quiz', prompt, options: options.map((text, i) => ({ id: 'abcd'[i]!, text })), answer, explanation,
  points: opts.points ?? 15, competency: opts.competency, reference: opts.reference, speaker: opts.speaker, next,
});
/** Ramificação automática: [flag, destino] na ordem; `absent` inverte (flag ausente). */
export const ramo = (id: string, cases: Array<[string, string] | [string, string, 'absent']>, next: string): MissionNode => ({
  id, type: 'ramo', next,
  cases: cases.map<BranchCase>(([flag, to, mode]) => (mode === 'absent' ? { flag, next: to, absent: true } : { flag, next: to })),
});

export const base = { status: 'PUBLICADO' as const, demo: true };
export type { Mission };
