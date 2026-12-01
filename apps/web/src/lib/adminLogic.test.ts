import type { DocSummary } from '@energia/contracts';
import { describe, expect, it } from 'vitest';
import { collectTags, filterDocs } from './libraryFilter';
import { safeNext } from './navigation';
import { buildResolveRequest } from './reports';
import { toTransitionRequest, validateTransition } from './transition';

const NOW = Date.parse('2026-11-30T12:00:00.000Z');
const base = { note: '', technicalOwner: '', reviewDue: '' };

describe('validateTransition', () => {
  it('aprovar exige responsável técnico e data futura', () => {
    const e = validateTransition('APROVADO', base, NOW);
    expect(e.technicalOwner).toBeTruthy();
    expect(e.reviewDue).toBeTruthy();
    expect(validateTransition('APROVADO', { ...base, technicalOwner: 'Eng. Fulano', reviewDue: '2020-01-01' }, NOW).reviewDue).toMatch(/futuro/);
    expect(validateTransition('APROVADO', { ...base, technicalOwner: 'Eng. Fulano', reviewDue: '2027-06-01' }, NOW)).toEqual({});
  });
  it('devolver para rascunho exige motivo; demais destinos não exigem nada', () => {
    expect(validateTransition('RASCUNHO', base, NOW).note).toBeTruthy();
    expect(validateTransition('RASCUNHO', { ...base, note: 'ajustar fonte' }, NOW)).toEqual({});
    expect(validateTransition('PUBLICADO', base, NOW)).toEqual({});
    expect(validateTransition('REVISAO_TECNICA', base, NOW)).toEqual({});
  });
});

describe('toTransitionRequest', () => {
  it('inclui responsável e revisão (fim do dia em Brasília) somente ao aprovar', () => {
    expect(toTransitionRequest('APROVADO', { note: ' ok ', technicalOwner: ' Eng. Fulano ', reviewDue: '2027-03-31' })).toEqual({
      to: 'APROVADO',
      note: 'ok',
      technicalOwner: 'Eng. Fulano',
      reviewDueAt: '2027-04-01T02:59:59.000Z',
    });
    expect(toTransitionRequest('PUBLICADO', { note: '', technicalOwner: 'x', reviewDue: '2027-03-31' })).toEqual({ to: 'PUBLICADO' });
  });
});

describe('buildResolveRequest', () => {
  it('silenciamento só é enviado quando PROCEDENTE e marcado', () => {
    expect(buildResolveRequest({ status: 'PROCEDENTE', note: ' n ', mute: true, minutes: 60 })).toEqual({ status: 'PROCEDENTE', note: 'n', sanction: { type: 'mute', minutes: 60 } });
    expect(buildResolveRequest({ status: 'PROCEDENTE', note: '', mute: false, minutes: 60 })).toEqual({ status: 'PROCEDENTE' });
    expect(buildResolveRequest({ status: 'IMPROCEDENTE', note: '', mute: true, minutes: 60 })).toEqual({ status: 'IMPROCEDENTE' });
    expect(buildResolveRequest({ status: 'EM_ANALISE', note: '', mute: true, minutes: 60 })).toEqual({ status: 'EM_ANALISE' });
  });
});

const doc = (id: string, category: DocSummary['category'], status: DocSummary['status'], tags: string[]): DocSummary => ({
  id, category, status, tags, title: id, summary: '', version: 1, demo: true, source: 's', technicalOwner: null, approvedAt: null, reviewDueAt: null,
  updatedAt: '2026-01-01T00:00:00.000Z', relatedMissions: [], attachmentCount: 0,
});
const docs = [doc('a', 'seguranca', 'PUBLICADO', ['epi', 'rede']), doc('b', 'redes', 'RASCUNHO', ['rede']), doc('c', 'seguranca', 'RASCUNHO', [])];

describe('biblioteca: filtros', () => {
  it('coleta tags únicas em ordem alfabética', () => {
    expect(collectTags(docs)).toEqual(['epi', 'rede']);
  });
  it('combina categoria, status e tag', () => {
    expect(filterDocs(docs, { category: '', status: '', tag: '' })).toHaveLength(3);
    expect(filterDocs(docs, { category: 'seguranca', status: '', tag: '' }).map((d) => d.id)).toEqual(['a', 'c']);
    expect(filterDocs(docs, { category: 'seguranca', status: 'RASCUNHO', tag: '' }).map((d) => d.id)).toEqual(['c']);
    expect(filterDocs(docs, { category: '', status: '', tag: 'rede' }).map((d) => d.id)).toEqual(['a', 'b']);
  });
});

describe('safeNext', () => {
  it('aceita caminhos internos do painel', () => {
    expect(safeNext('/admin')).toBe('/admin');
    expect(safeNext('/admin/biblioteca?x=1')).toBe('/admin/biblioteca?x=1');
  });
  it('rejeita destinos externos ou ambíguos', () => {
    for (const bad of [null, undefined, '', 'https://evil.example', '//evil.example', '/admin\\evil', '/adminx', '/login', 'javascript:alert(1)']) expect(safeNext(bad)).toBe('/admin');
  });
});
