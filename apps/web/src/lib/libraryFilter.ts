import type { DocSummary } from '@energia/contracts';

/** Todas as tags presentes nos documentos, em ordem alfabética (pt-BR). */
export function collectTags(docs: readonly DocSummary[]): string[] {
  return [...new Set(docs.flatMap((d) => d.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export interface DocFilters {
  category: string;
  status: string;
  tag: string;
}

/** Filtros combinados da lista da biblioteca (vazio = sem filtro). */
export function filterDocs(docs: readonly DocSummary[], f: DocFilters): DocSummary[] {
  return docs.filter((d) => (!f.category || d.category === f.category) && (!f.status || d.status === f.status) && (!f.tag || d.tags.includes(f.tag)));
}
