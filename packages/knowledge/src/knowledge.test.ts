import { describe, expect, it } from 'vitest';
import { DEMO_CONTENT_SEAL } from '@energia/shared';
import { SEED_DOCS } from './seed';
import { searchDocs } from './search';
import { editDoc, transition, WorkflowError } from './workflow';
import { CATEGORIES, type KnowledgeDoc } from './types';
import { EQUATORIAL_DOCS, EQUATORIAL_GUIDES } from './equatorial';
import { STRUCTURES, findComponent, findStructure } from './structures';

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

describe('biblioteca ampliada', () => {
  it('reúne pelo menos 50 documentos com ids únicos', () => {
    expect(SEED_DOCS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(SEED_DOCS.map((d) => d.id)).size).toBe(SEED_DOCS.length);
  });

  it('cobre todas as categorias e usa ids de missão no formato esperado', () => {
    const used = new Set(SEED_DOCS.map((d) => d.category));
    for (const c of CATEGORIES) expect(used.has(c.id)).toBe(true);
    for (const d of SEED_DOCS) for (const m of d.relatedMissions) expect(m).toMatch(/^m\d{2}-[a-z0-9-]+$/);
  });

  it('documentos relacionados das estruturas existem na biblioteca', () => {
    const ids = new Set(SEED_DOCS.map((d) => d.id));
    for (const s of STRUCTURES) for (const c of s.components) for (const doc of c.relatedDocs) expect(ids.has(doc)).toBe(true);
  });
});

describe('visualizador de estruturas', () => {
  it('tem oito modelos com ids únicos e descrição', () => {
    expect(STRUCTURES).toHaveLength(8);
    expect(new Set(STRUCTURES.map((s) => s.id)).size).toBe(8);
    for (const s of STRUCTURES) expect(s.description.length).toBeGreaterThan(10);
  });

  it('cada modelo tem as quatro páginas na ordem do popup', () => {
    for (const s of STRUCTURES) {
      expect(s.pages.map((p) => p.id)).toEqual(['explicacao', 'materiais', 'desenhos', 'curiosidades']);
      for (const p of s.pages) {
        expect(p.title.length).toBeGreaterThan(3);
        expect(p.body.length).toBeGreaterThan(0);
      }
    }
  });

  it('a página de materiais lista todos os componentes com código DEMO-', () => {
    for (const s of STRUCTURES) {
      const materiais = s.pages.find((p) => p.id === 'materiais');
      expect(materiais?.bullets).toHaveLength(s.components.length);
      for (const c of s.components) {
        expect(c.materialCode).toMatch(/^DEMO-\d{4}$/);
        expect(materiais?.bullets?.some((b) => b.includes(c.materialCode))).toBe(true);
      }
    }
  });

  it('mantém os componentes usados pelas missões e posições válidas', () => {
    expect(findStructure('estrutura-demo-a')?.name.toLowerCase()).toContain('transformador');
    expect(findComponent('transformador')).toBeDefined();
    expect(findComponent('isolador')).toBeDefined();
    for (const s of STRUCTURES) for (const c of s.components) {
      expect(c.pos.x).toBeGreaterThanOrEqual(0);
      expect(c.pos.x).toBeLessThanOrEqual(1);
      expect(c.pos.y).toBeGreaterThanOrEqual(0);
      expect(c.pos.y).toBeLessThanOrEqual(1);
    }
  });
});

describe('acervo Equatorial Energia', () => {
  it('inclui pelo menos 20 guias estruturados presentes no SEED_DOCS', () => {
    expect(EQUATORIAL_GUIDES.length).toBeGreaterThanOrEqual(20);
    expect(EQUATORIAL_DOCS).toHaveLength(EQUATORIAL_GUIDES.length);
    const seedIds = new Set(SEED_DOCS.map((d) => d.id));
    for (const guide of EQUATORIAL_GUIDES) {
      expect(seedIds.has(guide.docId)).toBe(true);
      expect(guide.code).toMatch(/^(NT|ET)\./);
      expect(guide.highlights.length).toBeGreaterThanOrEqual(3);
      expect(guide.fieldPoints.length).toBeGreaterThanOrEqual(3);
      expect(guide.check.options.some((o) => o.correct)).toBe(true);
      for (const ref of guide.relatedDocs ?? []) {
        expect(seedIds.has(ref)).toBe(true);
      }
    }
  });

  it('responde às buscas por código da norma e termo equatorial', () => {
    expect(searchDocs(SEED_DOCS, 'NT.00006')[0]?.id).toBe('doc-eqtl-nt00006');
    expect(searchDocs(SEED_DOCS, 'equatorial').length).toBeGreaterThanOrEqual(20);
  });
});
