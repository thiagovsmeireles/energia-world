import type { ContentStatus } from '@energia/shared';

export const CATEGORIES = [
  { id: 'redes', label: 'Redes elétricas' },
  { id: 'estruturas', label: 'Estruturas' },
  { id: 'materiais', label: 'Materiais' },
  { id: 'equipamentos', label: 'Equipamentos' },
  { id: 'eletrotecnica', label: 'Eletrotécnica' },
  { id: 'seguranca', label: 'Segurança' },
  { id: 'procedimentos', label: 'Procedimentos operacionais' },
  { id: 'projetos', label: 'Projetos' },
  { id: 'desenhos', label: 'Desenhos técnicos' },
  { id: 'diagramas', label: 'Diagramas' },
  { id: 'veiculos', label: 'Veículos' },
  { id: 'ferramentas', label: 'Ferramentas' },
  { id: 'treinamentos', label: 'Treinamentos' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export interface DocAttachment {
  id: string;
  kind: 'pdf' | 'imagem';
  filename: string;
  url: string;
  sizeBytes: number;
}

export interface DocVersion {
  version: number;
  title: string;
  summary: string;
  body: string;
  changedBy: string;
  changedAt: string;
  note: string;
}

export interface HistoryEntry {
  at: string;
  by: string;
  from: ContentStatus | null;
  to: ContentStatus;
  note?: string;
}

export interface KnowledgeDoc {
  id: string;
  category: CategoryId;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  /** Fonte/procedência do conteúdo (obrigatória). */
  source: string;
  /** true enquanto for conteúdo de demonstração não homologado. */
  demo: boolean;
  version: number;
  versions: DocVersion[];
  status: ContentStatus;
  technicalOwner: string | null;
  approvedAt: string | null;
  reviewDueAt: string | null;
  history: HistoryEntry[];
  attachments: DocAttachment[];
  relatedMissions: string[];
  relatedMaterials: string[];
  createdAt: string;
  updatedAt: string;
}
