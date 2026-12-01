import type { Competency, ContentStatus, RegionId, Track } from '@energia/shared';

export const MISSION_CATEGORIES = [
  { id: 'exploracao', label: 'Exploração' },
  { id: 'identificacao_equipamentos', label: 'Identificação de equipamentos' },
  { id: 'reconhecimento_estruturas', label: 'Reconhecimento de estruturas' },
  { id: 'interpretacao_projetos', label: 'Interpretação de projetos' },
  { id: 'identificacao_riscos', label: 'Identificação de riscos' },
  { id: 'inspecao_equipamentos', label: 'Inspeção de equipamentos' },
  { id: 'seguranca_trabalho', label: 'Segurança do trabalho' },
  { id: 'fundamentos_eletrotecnica', label: 'Fundamentos de eletrotécnica' },
  { id: 'planejamento_operacional', label: 'Planejamento operacional' },
  { id: 'trabalho_equipe', label: 'Trabalho em equipe' },
  { id: 'comunicacao_ocorrencias', label: 'Comunicação de ocorrências' },
] as const;
export type MissionCategory = (typeof MISSION_CATEGORIES)[number]['id'];

export type WorldActionKind = 'talk' | 'visit' | 'inspect' | 'interact' | 'read';
export interface WorldAction { kind: WorldActionKind; target: string }

export type SafetyClass = 'segura' | 'insegura' | 'neutra';

/** Pista de investigação coletada no mundo. O texto só chega ao jogador depois de coletada. */
export interface Clue { id: string; title: string; text: string }

export interface Choice {
  id: string;
  text: string;
  next: string;
  safety: SafetyClass;
  /** Pontos educacionais (nunca relacionados a velocidade). */
  points: number;
  /** Justificativa educacional obrigatória. */
  feedback: string;
  competency?: Competency;
  /** Decisão insegura que interrompe a simulação. */
  interrupt?: boolean;
  /** Documento da biblioteca para estudo. */
  reference?: string;
  /** Opção só disponível se o jogador coletou esta pista (id de uma Clue da missão). */
  requiresClue?: string;
  /** Opção só disponível se a flag de consequência estiver ativa. */
  requiresFlag?: string;
  /** Flags de consequência ativadas ao escolher esta opção (mudam diálogos e ramos seguintes). */
  setFlags?: string[];
}

/** Item de um objetivo checklist: um alvo do mundo, concluído em qualquer ordem. */
export interface ChecklistItem {
  id: string;
  text: string;
  action: WorldAction;
  /** Pista concedida ao concluir o item. */
  clue?: Clue;
}

/** Variante de fala exibida quando uma flag de consequência está ativa (a primeira que casar vence). */
export interface DialogueVariant { flag: string; text: string; speaker?: string }

/** Caso de um nó de ramificação automática: se a flag está (ou não, com `absent`) ativa, segue para `next`. */
export interface BranchCase { flag: string; next: string; absent?: boolean }

export interface QuizOption { id: string; text: string }

export type MissionNode =
  | { id: string; type: 'dialogo'; speaker: string; text: string; next: string; when?: DialogueVariant[] }
  | { id: string; type: 'objetivo'; text: string; action: WorldAction; hint?: string; next: string; clue?: Clue }
  | { id: string; type: 'decisao'; speaker?: string; prompt: string; choices: Choice[] }
  /** Vários alvos, qualquer ordem, progresso n/N. Com `required` < N vira investigação: o jogador pode concluir antes de coletar tudo. */
  | { id: string; type: 'checklist'; text: string; items: ChecklistItem[]; required?: number; hint?: string; next: string }
  /** Checkpoint de conhecimento: uma tentativa, sem interromper; a explicação sempre é mostrada após responder. */
  | {
      id: string; type: 'quiz'; speaker?: string; prompt: string; options: QuizOption[]; answer: string;
      explanation: string; points: number; competency?: Competency; reference?: string; next: string;
    }
  /** Ramificação automática por flags de consequência (nunca é exibida ao jogador). */
  | { id: string; type: 'ramo'; cases: BranchCase[]; next: string }
  | { id: string; type: 'fim'; outcome: 'SUCESSO' | 'PARCIAL'; text: string };

export interface Mission {
  id: string;
  name: string;
  description: string;
  category: MissionCategory;
  difficulty: 1 | 2 | 3 | 4 | 5;
  region: RegionId;
  giverNpc: string;
  prerequisites: { missions?: string[]; minLevel?: number; track?: Track };
  start: string;
  nodes: Record<string, MissionNode>;
  xp: number;
  references: string[];
  competencies: Competency[];
  coop?: { minPlayers: number };
  status: ContentStatus;
  demo: boolean;
}

export type RunStatus = 'ATIVA' | 'SUCESSO' | 'PARCIAL' | 'INTERROMPIDA';

export interface DecisionLog {
  nodeId: string;
  choiceId: string;
  safety: SafetyClass;
  points: number;
  feedback: string;
  competency?: Competency;
  correct: boolean;
}

export interface MissionRun {
  missionId: string;
  nodeId: string;
  status: RunStatus;
  score: number;
  maxScore: number;
  decisions: DecisionLog[];
  completedObjectives: string[];
  /** Pistas coletadas (ids). Ausente em execuções antigas = nenhuma. */
  clues?: string[];
  /** Flags de consequência ativas. */
  flags?: string[];
  /** Itens concluídos por nó checklist (nodeId -> ids dos itens). */
  checklist?: Record<string, string[]>;
  interruption?: { reason: string; reference?: string };
  startedAt: number;
}

export interface MissionOutcome {
  missionId: string;
  outcome: 'SUCESSO' | 'PARCIAL' | 'INTERROMPIDA';
  score: number;
  maxScore: number;
  xp: number;
  competencyDeltas: { competency: Competency; correct: boolean }[];
  feedback: string[];
  recommendedDocs: string[];
}
