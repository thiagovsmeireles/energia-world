import type { Report } from '@energia/contracts';
import { CATEGORIES } from '@energia/knowledge';
import { MISSION_CATEGORIES, type MissionCategory } from '@energia/missions';
import { COMPETENCIES, type Competency, type RegionId } from '@energia/shared';

/**
 * Rótulos de exibição. As regiões espelham os nomes de @energia/game-core (REGIONS),
 * que não é dependência do portal — ver docs/technical/web.md.
 */
export const REGION_LABELS: Record<RegionId, string> = {
  vila: 'Vila Energia',
  rede: 'Rede de Distribuição',
  campo: 'Campo Operacional',
  subestacao: 'Subestação',
  cidade: 'Cidade em Expansão',
};

export const REGION_IDS = Object.keys(REGION_LABELS) as RegionId[];

export const DIFFICULTY_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '1 — Introdutória',
  2: '2 — Básica',
  3: '3 — Intermediária',
  4: '4 — Avançada',
  5: '5 — Especialista',
};

export const REPORT_STATUS_LABELS: Record<Report['status'], string> = {
  ABERTA: 'Aberta',
  EM_ANALISE: 'Em análise',
  PROCEDENTE: 'Procedente',
  IMPROCEDENTE: 'Improcedente',
};

export const REPORT_STATUS_COLORS: Record<Report['status'], string> = {
  ABERTA: '#E8772E',
  EM_ANALISE: '#2B7BD6',
  PROCEDENTE: '#E5484D',
  IMPROCEDENTE: '#6B7A86',
};

export function competencyLabel(id: Competency | string): string {
  return COMPETENCIES.find((c) => c.id === id)?.label ?? id;
}

export function missionCategoryLabel(id: MissionCategory | string): string {
  return MISSION_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export function docCategoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
