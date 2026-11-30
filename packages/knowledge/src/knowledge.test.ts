import { describe, expect, it } from 'vitest';
import { DEMO_CONTENT_SEAL } from '@energia/shared';
import { SEED_DOCS } from './seed';
import { searchDocs } from './search';
import { editDoc, transition, WorkflowError } from './workflow';
import type { KnowledgeDoc } from './types';

const draft = (): KnowledgeDoc => ({ ...SEED_DOCS[0], status: 'RASCUNHO', approvedAt: null, technicalOwner: null, history: [] });

describe('workflow de aprovação', () => {
  it('segue RASCUNHO → REVISÃO → APROVADO → PUBLICADO → ARQUIVADO', () => {
    let d = draft();
    d = transition(d, { to: 'REVISAO_TECNICA', actorId: 'i', actorName: 'Instrutor', actorRole: 'INSTRUTOR' });
    d = transition(d, { to: 'APROVADO', actorId: 't', actorName: 'TST', actorRole: 'TECNICO_SEGURANCA', technicalOwner: 'Eng. Responsável' });
    expect(d.approvedAt).not.toBeNull();
    d = transition(d, { to: 'PUBLICADO', actorId: 't', actorName: 'TST', actorRole: 'TECNICO_SEGURANCA' });
    d = transition(d, { to: 'REVISAO_ARQUIVADO', actorId: 't', actorName: 'TST', actorRole: 'TECNICO_SEGURANCA' });
    expect(d.status).toBe('REVISAO_ARQUIVADO');
    expect(d.history).toHaveLength(4);
  });
  it('bloqueia salto de etapa', () => {
    expect(() => transition(draft(), { to: 'PUBLICADO', actorId: 'a', actorName: 'A', actorRole: 'ADMIN' })).toThrow(WorkflowError);
  });
  it('bloqueia aprovação por perfil sem permissão', () => {
    const d = { ...draft(), status: 'REVISAO_TECNICA' as const };
    expect(() => transition(d, { to: 'APROVADO', actorId: 'i', actorName: 'I', actorRole: 'INSTRUTOR', technicalOwner: 'X' })).toThrow(/permissão/);
  });
  it('exige responsável técnico na aprovação', () => {
    const d = { ...draft(), status: 'REVISAO_TECNICA' as const };
    expect(() => transition(d, { to: 'APROVADO', actorId: 'a', actorName: 'A', actorRole: 'ADMIN' })).toThrow(/responsável técnico/);
  });
  it('exige fonte identificada', () => {
    const d = { ...draft(), source: '' };
    expect(() => transition(d, { to: 'REVISAO_TECNICA', actorId: 'a', actorName: 'A', actorRole: 'ADMIN' })).toThrow(/fonte/);
  });
  it('edição gera nova versão e volta para rascunho', () => {
    const d = editDoc(SEED_DOCS[0], { title: 'Novo título' }, 'Instrutor');
    expect(d.version).toBe(2);
    expect(d.versions).toHaveLength(2);
    expect(d.status).toBe('RASCUNHO');
  });
});

describe('busca e conteúdo demonstrativo', () => {
  it('encontra por termo sem acento', () => {
    expect(searchDocs(SEED_DOCS, 'tensao')[0]).toBeDefined();
    expect(searchDocs(SEED_DOCS, 'transformador')[0].id).toBe('doc-equip-transformador');
  });
  it('filtra por categoria', () => {
    expect(searchDocs(SEED_DOCS, '', { category: 'seguranca' }).every((d) => d.category === 'seguranca')).toBe(true);
  });
  it('todo conteúdo seed é marcado como demonstrativo e possui fonte', () => {
    for (const d of SEED_DOCS) {
      expect(d.demo).toBe(true);
      expect(d.body).toContain(DEMO_CONTENT_SEAL);
      expect(d.source.length).toBeGreaterThan(10);
    }
  });
});
