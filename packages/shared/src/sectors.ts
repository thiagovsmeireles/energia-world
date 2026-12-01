import type { RegionId } from './types';

/**
 * SETORES (função do jogador) — distinto do papel administrativo (Role).
 * O jogador escolhe um setor ao criar o personagem e pode trocar de função depois,
 * mantendo todo o progresso. A escolha é educacional e não representa habilitação real.
 */
export type SectorId =
  | 'ELETRICISTA'
  | 'SEGURANCA_TRABALHO'
  | 'ENGENHEIRO'
  | 'SUPERVISOR'
  | 'MOTORISTA'
  | 'ALMOXARIFE'
  | 'INSTRUTOR'
  | 'OPERADOR_SUBESTACAO';

export interface SectorInfo {
  id: SectorId;
  label: string;
  short: string;
  description: string;
  color: string;
  icon: string;
  startingRegion: RegionId;
  startMission: string;
  recommendedMissions: string[];
  vehicles: string[];
  /** índice de uniforme em PALETTES.uniform (game-core) */
  uniform: number;
}

export const SECTORS: SectorInfo[] = [
  {
    id: 'ELETRICISTA',
    label: 'Eletricista',
    short: 'Redes e instalações',
    description: 'Atua na construção, manutenção e inspeção de redes de distribuição. Começa pela leitura da estrutura e pela conferência de materiais.',
    color: '#F2B705',
    icon: '⚡',
    startingRegion: 'vila',
    startMission: 'm01-boas-vindas',
    recommendedMissions: ['m02-reconhecer-estrutura', 'm06-divergencia-os', 'm08-qualificacao-lv'],
    vehicles: ['linha_morta', 'caminhonete'],
    uniform: 0,
  },
  {
    id: 'SEGURANCA_TRABALHO',
    label: 'Segurança do Trabalho',
    short: 'Riscos e prevenção',
    description: 'Cuida da análise de riscos, DDS, bloqueios e da cultura de recusa segura. Nenhuma tarefa vale mais do que a integridade da equipe.',
    color: '#E5484D',
    icon: '🦺',
    startingRegion: 'vila',
    startMission: 'm04-riscos-campo',
    recommendedMissions: ['m07-planejamento-lm', 'm08-qualificacao-lv', 'm12-comunicacao-ocorrencia'],
    vehicles: ['supervisao', 'caminhonete'],
    uniform: 3,
  },
  {
    id: 'ENGENHEIRO',
    label: 'Engenharia',
    short: 'Projetos e expansão',
    description: 'Interpreta projetos, memoriais e listas de materiais. Conecta o planejado ao encontrado em campo com rastreabilidade.',
    color: '#2B7BD6',
    icon: '📐',
    startingRegion: 'vila',
    startMission: 'm09-interpretar-projeto',
    recommendedMissions: ['m02-reconhecer-estrutura', 'm06-divergencia-os', 'm10-subestacao'],
    vehicles: ['supervisao', 'fiscalizacao'],
    uniform: 0,
  },
  {
    id: 'SUPERVISOR',
    label: 'Supervisão',
    short: 'Planejamento e equipe',
    description: 'Organiza a equipe, confere pré-requisitos e acompanha indicadores. Planejar antes de agir é a ferramenta principal.',
    color: '#9B59B6',
    icon: '🗂️',
    startingRegion: 'vila',
    startMission: 'm07-planejamento-lm',
    recommendedMissions: ['m10-subestacao', 'm11-coop-cidade', 'm06-divergencia-os'],
    vehicles: ['supervisao', 'caminhonete'],
    uniform: 1,
  },
  {
    id: 'MOTORISTA',
    label: 'Motorista Operacional',
    short: 'Frota e deslocamento',
    description: 'Conduz a frota no jogo com direção simplificada, apoia a chegada segura ao ponto de serviço e comunica ocorrências.',
    color: '#2BB673',
    icon: '🚚',
    startingRegion: 'vila',
    startMission: 'm12-comunicacao-ocorrencia',
    recommendedMissions: ['m04-riscos-campo', 'm06-divergencia-os', 'm11-coop-cidade'],
    vehicles: ['caminhonete', 'cesto'],
    uniform: 2,
  },
  {
    id: 'ALMOXARIFE',
    label: 'Almoxarifado',
    short: 'Materiais e conferência',
    description: 'Recebe, confere e libera materiais contra a ordem de serviço. Divergência se resolve antes de sair para campo.',
    color: '#E8772E',
    icon: '📦',
    startingRegion: 'vila',
    startMission: 'm03-conferencia-materiais',
    recommendedMissions: ['m01-boas-vindas', 'm06-divergencia-os', 'm11-coop-cidade'],
    vehicles: ['caminhonete'],
    uniform: 2,
  },
  {
    id: 'INSTRUTOR',
    label: 'Instrutoria',
    short: 'Ensino e avaliação',
    description: 'Conduz trilhas de aprendizagem, explica fundamentos e acompanha o desenvolvimento das competências da equipe.',
    color: '#00A3A1',
    icon: '🎓',
    startingRegion: 'vila',
    startMission: 'm05-fundamentos',
    recommendedMissions: ['m01-boas-vindas', 'm08-qualificacao-lv', 'm09-interpretar-projeto'],
    vehicles: ['caminhonete', 'supervisao'],
    uniform: 1,
  },
  {
    id: 'OPERADOR_SUBESTACAO',
    label: 'Operação de Subestação',
    short: 'Manobra e proteção',
    description: 'Lê diagramas unifilares, reconhece equipamentos de manobra e proteção e entende o fluxo de energia de forma conceitual.',
    color: '#5B8DEF',
    icon: '🏭',
    startingRegion: 'vila',
    startMission: 'm10-subestacao',
    recommendedMissions: ['m02-reconhecer-estrutura', 'm07-planejamento-lm', 'm11-coop-cidade'],
    vehicles: ['supervisao', 'caminhonete'],
    uniform: 0,
  },
];

export const SECTOR_IDS: SectorId[] = SECTORS.map((s) => s.id);

export const SECTOR_MISSIONS: Record<SectorId, { start: string; recommended: string[] }> = Object.fromEntries(
  SECTORS.map((s) => [s.id, { start: s.startMission, recommended: s.recommendedMissions }]),
) as Record<SectorId, { start: string; recommended: string[] }>;

export function isSectorId(v: unknown): v is SectorId {
  return typeof v === 'string' && (SECTOR_IDS as string[]).includes(v);
}

export function sectorInfo(id: SectorId): SectorInfo {
  return SECTORS.find((s) => s.id === id) ?? SECTORS[0]!;
}
