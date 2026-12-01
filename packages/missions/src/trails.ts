import type { SectorId } from '@energia/shared';

/** Medalha concedida pelo servidor ao concluir uma trilha. Demonstrativa: não é certificação. */
export interface MedalDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  /** Moedas e XP de bônus (únicos, concedidos uma vez). Nunca dependem de tempo. */
  coins: number;
  xp: number;
}

export const TRAIL_STAGE_LABELS = ['Introdução', 'Intermediária', 'Desafio'] as const;

export interface TrailDef {
  id: string;
  sector: SectorId;
  name: string;
  description: string;
  /** Missões em ordem: introdução → intermediária → desafio (encadeadas por pré-requisitos). */
  missions: string[];
  medal: MedalDef;
}

const medal = (id: string, name: string, icon: string, description: string): MedalDef => ({ id, name, icon, description, coins: 90, xp: 120 });

export const TRAILS: TrailDef[] = [
  {
    id: 'trilha-eletricista', sector: 'ELETRICISTA', name: 'Trilha do Eletricista',
    description: 'Do primeiro plantão à ronda no campo: observar, registrar e comunicar.',
    missions: ['m13-setor-eletricista', 'm21-eletricista-pistas-estrutura', 'm22-eletricista-desafio-campo'],
    medal: medal('medalha-eletricista', 'Medalha do Eletricista', '⚡', 'Concluiu a trilha do Eletricista.'),
  },
  {
    id: 'trilha-seguranca', sector: 'SEGURANCA_TRABALHO', name: 'Trilha da Segurança do Trabalho',
    description: 'Do diálogo de segurança ao direito de parar: prevenção em primeiro lugar.',
    missions: ['m14-setor-seguranca', 'm23-seguranca-ronda-riscos', 'm24-seguranca-desafio-recusa'],
    medal: medal('medalha-seguranca', 'Medalha da Segurança', '🦺', 'Concluiu a trilha da Segurança do Trabalho.'),
  },
  {
    id: 'trilha-engenharia', sector: 'ENGENHEIRO', name: 'Trilha da Engenharia',
    description: 'Da conferência de prancha à formalização de divergências de projeto.',
    missions: ['m15-setor-engenheiro', 'm25-engenheiro-memorial-lista', 'm26-engenheiro-desafio-obra'],
    medal: medal('medalha-engenharia', 'Medalha da Engenharia', '📐', 'Concluiu a trilha da Engenharia.'),
  },
  {
    id: 'trilha-supervisao', sector: 'SUPERVISOR', name: 'Trilha da Supervisão',
    description: 'Do planejamento semanal à escala com critério de segurança e competência.',
    missions: ['m16-setor-supervisor', 'm27-supervisor-pre-requisitos', 'm28-supervisor-desafio-prioridades'],
    medal: medal('medalha-supervisao', 'Medalha da Supervisão', '🗂️', 'Concluiu a trilha da Supervisão.'),
  },
  {
    id: 'trilha-motorista', sector: 'MOTORISTA', name: 'Trilha do Motorista Operacional',
    description: 'Da conferência do veículo à chegada segura em uma ocorrência.',
    missions: ['m17-setor-motorista', 'm29-motorista-checklist-veiculo', 'm30-motorista-desafio-chegada'],
    medal: medal('medalha-motorista', 'Medalha do Motorista', '🚚', 'Concluiu a trilha do Motorista Operacional.'),
  },
  {
    id: 'trilha-almoxarifado', sector: 'ALMOXARIFE', name: 'Trilha do Almoxarifado',
    description: 'Do fechamento do estoque à apuração de divergências de OS.',
    missions: ['m18-setor-almoxarife', 'm31-almoxarife-rastreabilidade', 'm32-almoxarife-desafio-divergencia'],
    medal: medal('medalha-almoxarifado', 'Medalha do Almoxarifado', '📦', 'Concluiu a trilha do Almoxarifado.'),
  },
  {
    id: 'trilha-instrutoria', sector: 'INSTRUTOR', name: 'Trilha da Instrutoria',
    description: 'Da aula prática ao feedback que incentiva a perguntar.',
    missions: ['m19-setor-instrutor', 'm33-instrutor-plano-integracao', 'm34-instrutor-desafio-feedback'],
    medal: medal('medalha-instrutoria', 'Medalha da Instrutoria', '🎓', 'Concluiu a trilha da Instrutoria.'),
  },
  {
    id: 'trilha-subestacao', sector: 'OPERADOR_SUBESTACAO', name: 'Trilha da Operação de Subestação',
    description: 'Da leitura do diagrama à recusa de manobras sem autorização.',
    missions: ['m20-setor-operador', 'm35-operador-leitura-painel', 'm36-operador-desafio-alarme'],
    medal: medal('medalha-subestacao', 'Medalha da Subestação', '🏭', 'Concluiu a trilha da Operação de Subestação.'),
  },
];

/** Medalha especial: todas as trilhas concluídas. */
export const MASTER_MEDAL: MedalDef = {
  id: 'medalha-mestre-da-vila', name: 'Mestre da Vila Energia', icon: '🏆',
  description: 'Concluiu as trilhas de todos os setores.', coins: 300, xp: 400,
};

export const ALL_MEDALS: MedalDef[] = [...TRAILS.map((t) => t.medal), MASTER_MEDAL];

export const trailById = (id: string): TrailDef | undefined => TRAILS.find((t) => t.id === id);
export const trailOfMission = (missionId: string): { trail: TrailDef; stage: number } | undefined => {
  for (const trail of TRAILS) {
    const i = trail.missions.indexOf(missionId);
    if (i >= 0) return { trail, stage: i + 1 };
  }
  return undefined;
};

/** Trilhas totalmente concluídas dado o conjunto de missões concluídas. */
export function completedTrails(completedMissions: readonly string[]): TrailDef[] {
  return TRAILS.filter((t) => t.missions.every((m) => completedMissions.includes(m)));
}

/** Medalhas devidas (trilhas concluídas + mestre) que o jogador ainda não possui. */
export function medalsDue(completedMissions: readonly string[], owned: readonly string[]): MedalDef[] {
  const done = completedTrails(completedMissions);
  const due = done.map((t) => t.medal).filter((m) => !owned.includes(m.id));
  if (done.length === TRAILS.length && !owned.includes(MASTER_MEDAL.id)) due.push(MASTER_MEDAL);
  return due;
}
