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
}

export type MissionNode =
  | { id: string; type: 'dialogo'; speaker: string; text: string; next: string }
  | { id: string; type: 'objetivo'; text: string; action: WorldAction; hint?: string; next: string }
  | { id: string; type: 'decisao'; speaker?: string; prompt: string; choices: Choice[] }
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
