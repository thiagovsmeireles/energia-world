import { describe, expect, it } from 'vitest';
import { SEED_DOCS } from '@energia/knowledge';
import { EMPTY_DOC_FORM, docToForm, parseList, toCreateRequest, toUpdateRequest, validateDocForm } from './docForm';
import {
  hasFieldErrors,
  toUpdateUser,
  validateMuteMinutes,
  validateSanctionForm,
  validateSettingsForm,
  validateTeamForm,
  validateTrainingForm,
  validateUserForm,
  type UserFormValues,
} from './validators';
import { allowedDocTransitions, allowedMissionTransitions, transitionLabel } from './workflow';

describe('formulário de documento', () => {
  it('exige fonte/procedência e campos básicos', () => {
    const e = validateDocForm(EMPTY_DOC_FORM);
    expect(Object.keys(e).sort()).toEqual(['body', 'source', 'summary', 'title']);
    const ok = validateDocForm({ ...EMPTY_DOC_FORM, title: 'EPI', summary: 'r', body: 'b', source: 'Material interno demonstrativo' });
    expect(hasFieldErrors(ok)).toBe(false);
    expect(validateDocForm({ ...EMPTY_DOC_FORM, title: 'EPI', summary: 'r', body: 'b', source: 'Fonte' }, { requireNote: true }).note).toBeDefined();
  });

  it('converte listas e ida/volta com documento', () => {
    expect(parseList('epi, segurança\nepi;  ')).toEqual(['epi', 'segurança']);
    const doc = SEED_DOCS[0]!;
    const form = docToForm(doc);
    const req = toCreateRequest(form);
    expect(req.tags).toEqual(doc.tags);
    expect(req.source).toBe(doc.source);
    expect(toUpdateRequest({ ...form, note: '  ' }).note).toBeUndefined();
  });
});

describe('formulários administrativos', () => {
  const user: UserFormValues = { email: 'novo@energia.demo', name: 'Pessoa Sintética', nickname: 'pessoa_1', role: 'COLABORADOR', teamId: '', password: 'SenhaForte1', active: true };

  it('usuário: criação e edição', () => {
    expect(hasFieldErrors(validateUserForm(user, 'create'))).toBe(false);
    expect(validateUserForm({ ...user, email: 'x@', password: '123' }, 'create')).toMatchObject({ email: expect.any(String), password: expect.any(String) });
    expect(validateUserForm({ ...user, password: '' }, 'edit').password).toBeUndefined();
    expect(validateUserForm({ ...user, nickname: 'a b' }, 'edit').nickname).toBeDefined();
    const patch = toUpdateUser({ ...user, password: '', role: 'INSTRUTOR', teamId: 't1' }, { name: user.name, nickname: user.nickname, role: 'COLABORADOR', teamId: null, active: true });
    expect(patch).toEqual({ role: 'INSTRUTOR', teamId: 't1' });
  });

  it('equipe, treinamento, sanção e configurações', () => {
    expect(validateTeamForm({ name: 'Equipe Alfa', track: 'LINHA_VIVA', badgeColor: '#F2B705' })).toEqual({});
    expect(validateTeamForm({ name: 'A', track: 'LINHA_VIVA', badgeColor: 'amarelo' })).toMatchObject({ name: expect.any(String), badgeColor: expect.any(String) });
    expect(validateTrainingForm({ title: 'Integração', description: '', missionIds: [], docIds: [], teamIds: [], dueAt: '', active: true })).toMatchObject({
      missionIds: expect.any(String),
      teamIds: expect.any(String),
    });
    expect(validateMuteMinutes(0)).not.toBeNull();
    expect(validateMuteMinutes(60)).toBeNull();
    expect(validateMuteMinutes(60 * 24 * 31)).not.toBeNull();
    expect(validateSanctionForm({ userId: '', minutes: 10, reason: 'abc' })).toMatchObject({ userId: expect.any(String), reason: expect.any(String) });
    const settings = { allowSelfSignup: true, reportRetentionDays: 90, auditRetentionDays: 365, staleRunRetentionDays: 0, maintenanceMessage: null };
    expect(Object.keys(validateSettingsForm(settings))).toEqual(['staleRunRetentionDays']);
  });
});

describe('transições permitidas por perfil', () => {
  it('documentos seguem TRANSITIONS e permissões de biblioteca', () => {
    expect(allowedDocTransitions('RASCUNHO', 'INSTRUTOR')).toEqual(['REVISAO_TECNICA']);
    expect(allowedDocTransitions('REVISAO_TECNICA', 'INSTRUTOR')).toEqual(['RASCUNHO']);
    expect(allowedDocTransitions('REVISAO_TECNICA', 'TECNICO_SEGURANCA')).toEqual(['APROVADO', 'RASCUNHO']);
    expect(allowedDocTransitions('APROVADO', 'TECNICO_SEGURANCA')).toEqual(['PUBLICADO', 'RASCUNHO']);
    expect(allowedDocTransitions('PUBLICADO', 'GESTOR')).toEqual([]);
  });

  it('missões exigem missions:publish para aprovar/publicar', () => {
    expect(allowedMissionTransitions('REVISAO_TECNICA', 'INSTRUTOR')).toEqual(['RASCUNHO']);
    expect(allowedMissionTransitions('REVISAO_TECNICA', 'TECNICO_SEGURANCA')).toEqual(['APROVADO', 'RASCUNHO']);
    expect(transitionLabel('REVISAO_ARQUIVADO', 'RASCUNHO')).toBe('Reabrir como rascunho');
  });
});
