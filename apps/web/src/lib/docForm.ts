import type { CreateDocRequest, UpdateDocRequest } from '@energia/contracts';
import { CATEGORIES, type CategoryId, type KnowledgeDoc } from '@energia/knowledge';

/** Formulário de documento da biblioteca. Fonte/procedência é obrigatória (requisito de governança). */
export interface DocFormValues {
  category: CategoryId;
  title: string;
  summary: string;
  body: string;
  tags: string;
  source: string;
  demo: boolean;
  relatedMissions: string;
  relatedMaterials: string;
  note: string;
}

export type DocFormErrors = Partial<Record<keyof DocFormValues, string>>;

export const EMPTY_DOC_FORM: DocFormValues = {
  category: 'seguranca',
  title: '',
  summary: '',
  body: '',
  tags: '',
  source: '',
  demo: true,
  relatedMissions: '',
  relatedMaterials: '',
  note: '',
};

/** "a, b\nc" → ['a','b','c'] sem vazios nem repetidos. */
export function parseList(text: string): string[] {
  return [...new Set(text.split(/[,\n;]/).map((s) => s.trim()).filter(Boolean))];
}

export function joinList(list: readonly string[]): string {
  return list.join(', ');
}

export function isCategoryId(v: string): v is CategoryId {
  return CATEGORIES.some((c) => c.id === v);
}

export function validateDocForm(v: DocFormValues, opts: { requireNote?: boolean } = {}): DocFormErrors {
  const e: DocFormErrors = {};
  if (!isCategoryId(v.category)) e.category = 'Selecione uma categoria válida.';
  if (v.title.trim().length < 3) e.title = 'Informe um título com ao menos 3 caracteres.';
  else if (v.title.trim().length > 160) e.title = 'Título muito longo (máx. 160 caracteres).';
  if (!v.summary.trim()) e.summary = 'Informe um resumo.';
  else if (v.summary.trim().length > 500) e.summary = 'Resumo muito longo (máx. 500 caracteres).';
  if (!v.body.trim()) e.body = 'Informe o conteúdo do documento.';
  if (v.source.trim().length < 3) e.source = 'A fonte/procedência é obrigatória.';
  if (parseList(v.tags).some((t) => t.length > 40)) e.tags = 'Cada tag deve ter no máximo 40 caracteres.';
  if (opts.requireNote && !v.note.trim()) e.note = 'Descreva o que mudou nesta versão.';
  return e;
}

export function toCreateRequest(v: DocFormValues): CreateDocRequest {
  return {
    category: v.category,
    title: v.title.trim(),
    summary: v.summary.trim(),
    body: v.body.trim(),
    tags: parseList(v.tags),
    source: v.source.trim(),
    demo: v.demo,
    relatedMissions: parseList(v.relatedMissions),
    relatedMaterials: parseList(v.relatedMaterials),
  };
}

export function toUpdateRequest(v: DocFormValues): UpdateDocRequest {
  return { ...toCreateRequest(v), note: v.note.trim() || undefined };
}

export function docToForm(doc: KnowledgeDoc): DocFormValues {
  return {
    category: doc.category,
    title: doc.title,
    summary: doc.summary,
    body: doc.body,
    tags: joinList(doc.tags),
    source: doc.source,
    demo: doc.demo,
    relatedMissions: joinList(doc.relatedMissions),
    relatedMaterials: joinList(doc.relatedMaterials),
    note: '',
  };
}
