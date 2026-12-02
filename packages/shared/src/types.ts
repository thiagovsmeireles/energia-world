import type { SectorId } from './sectors';

export type RegionId = 'vila' | 'rede' | 'campo' | 'subestacao' | 'cidade';
export type Direction = 'up' | 'down' | 'left' | 'right';
export type Track = 'LINHA_VIVA' | 'LINHA_MORTA';

export type Role = 'ADMIN' | 'GESTOR' | 'INSTRUTOR' | 'TECNICO_SEGURANCA' | 'SUPERVISOR' | 'COLABORADOR';

export type Competency =
  | 'conhecimento_tecnico'
  | 'seguranca'
  | 'identificacao_equipamentos'
  | 'interpretacao_projetos'
  | 'resolucao_problemas'
  | 'trabalho_equipe';

export const COMPETENCIES: { id: Competency; label: string }[] = [
  { id: 'conhecimento_tecnico', label: 'Conhecimento técnico' },
  { id: 'seguranca', label: 'Segurança' },
  { id: 'identificacao_equipamentos', label: 'Identificação de equipamentos' },
  { id: 'interpretacao_projetos', label: 'Interpretação de projetos' },
  { id: 'resolucao_problemas', label: 'Resolução de problemas' },
  { id: 'trabalho_equipe', label: 'Trabalho em equipe' },
];

export type ContentStatus = 'RASCUNHO' | 'REVISAO_TECNICA' | 'APROVADO' | 'PUBLICADO' | 'REVISAO_ARQUIVADO';

export type CharacterGender = 'masculino' | 'feminino';

export interface CharacterAppearance {
  gender?: CharacterGender;
  skin: number; // index na paleta
  hair: number;
  hairColor: number;
  helmet: number; // cor do capacete
  uniform: number;
  boots: number;
  teamBadge: string;
  /** EPIs obrigatórios do cenário — não removíveis pela personalização. */
  ppe: { helmet: true; gloves: boolean; glasses: boolean; boots: true };
  tool: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  nickname: string;
  track: Track | null;
  /** Setor/função escolhido na criação do personagem. Pode ser trocado sem perder progresso. */
  sector: SectorId | null;
  /** Quando o personagem foi criado (null = falta concluir a criação). */
  characterCreatedAt: string | null;
  appearance: CharacterAppearance;
}

export interface CompetencyScores {
  [k: string]: { correct: number; total: number };
}

export interface MissionResultRecord {
  missionId: string;
  outcome: 'SUCESSO' | 'INTERROMPIDA' | 'PARCIAL';
  score: number;
  xp: number;
  decisions: string[];
  completedAt: string;
}

export interface PlayerProgress {
  userId: string;
  xp: number;
  level: number;
  completedMissions: string[];
  results: MissionResultRecord[];
  achievements: string[];
  competencies: CompetencyScores;
  consultedDocs: string[];
  inventory: { itemId: string; qty: number }[];
  /** Moedas creditadas apenas pelo servidor (missões/conquistas). */
  coins: number;
  /** Posses: "vehicle:<id>", "item:<id>", "visual:<id>". */
  unlocks: string[];
  /** Nível por item de upgrade (itemId -> nível). */
  upgrades: Record<string, number>;
  /** Medalhas de trilha concedidas pelo servidor (ids). Ausente em contas antigas = nenhuma. */
  medals?: string[];
  /** Desafios diários/semanais já premiados, no formato "<desafio>@<período>" (últimos 200). */
  challengeClaims?: string[];
}

export interface UserPublic {
  id: string;
  /** Nome de usuário para login (null em contas antigas criadas só com e-mail). */
  username: string | null;
  email: string;
  name: string;
  nickname: string;
  role: Role;
  teamId: string | null;
  active: boolean;
}

export interface Team {
  id: string;
  name: string;
  track: Track;
  badgeColor: string;
  members: string[];
}

export interface AuditEntry {
  id: string;
  at: string;
  actorId: string;
  actorRole: Role;
  action: string;
  target: string;
  details?: Record<string, unknown>;
}

export interface Report {
  id: string;
  at: string;
  reporterId: string;
  targetId: string;
  messageId?: string;
  messageExcerpt?: string;
  reason: string;
  status: 'ABERTA' | 'EM_ANALISE' | 'PROCEDENTE' | 'IMPROCEDENTE';
}
