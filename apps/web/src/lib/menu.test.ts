import { describe, expect, it } from 'vitest';
import { canAccessPath, groupMenu, homePathFor, menuItemForPath, visibleMenu } from './menu';

const ids = (role: Parameters<typeof visibleMenu>[0]) => visibleMenu(role).map((i) => i.id);

describe('menu do painel filtrado por permissões', () => {
  it('administrador vê todos os módulos', () => {
    expect(ids('ADMIN')).toEqual([
      'dashboard', 'usuarios', 'equipes', 'missoes', 'biblioteca', 'documentos', 'treinamentos',
      'avaliacoes', 'indicadores', 'denuncias', 'moderacao', 'configuracoes', 'auditoria',
    ]);
  });

  it('instrutor não vê denúncias, moderação, configurações nem auditoria', () => {
    const m = ids('INSTRUTOR');
    expect(m).toEqual(['dashboard', 'usuarios', 'equipes', 'missoes', 'biblioteca', 'documentos', 'treinamentos', 'avaliacoes', 'indicadores']);
    for (const forbidden of ['denuncias', 'moderacao', 'configuracoes', 'auditoria']) expect(m).not.toContain(forbidden);
  });

  it('técnico de segurança modera e publica conteúdo, mas não vê usuários nem auditoria', () => {
    const m = ids('TECNICO_SEGURANCA');
    expect(m).toContain('denuncias');
    expect(m).toContain('moderacao');
    expect(m).toContain('documentos');
    expect(m).not.toContain('usuarios');
    expect(m).not.toContain('equipes');
    expect(m).not.toContain('auditoria');
    expect(m).not.toContain('treinamentos');
  });

  it('gestor vê equipes por teams:manage e auditoria, sem documentos (sem library:edit)', () => {
    const m = ids('GESTOR');
    expect(m).toContain('equipes');
    expect(m).toContain('auditoria');
    expect(m).not.toContain('documentos');
    expect(m).not.toContain('configuracoes');
  });

  it('colaborador e sessão ausente não acessam o painel', () => {
    expect(ids('COLABORADOR')).toEqual([]);
    expect(ids(null)).toEqual([]);
    expect(canAccessPath('COLABORADOR', '/admin/biblioteca')).toBe(false);
    expect(homePathFor('COLABORADOR')).toBeNull();
  });

  it('resolve o item pelo prefixo mais longo', () => {
    expect(menuItemForPath('/admin')?.id).toBe('dashboard');
    expect(menuItemForPath('/admin/')?.id).toBe('dashboard');
    expect(menuItemForPath('/admin/missoes/m01/editar')?.id).toBe('missoes');
    expect(menuItemForPath('/admin/biblioteca?q=epi')?.id).toBe('biblioteca');
    expect(menuItemForPath('/admin/usuariosx')).toBeUndefined();
  });

  it('bloqueia rotas sem permissão mesmo acessadas diretamente', () => {
    expect(canAccessPath('INSTRUTOR', '/admin/auditoria')).toBe(false);
    expect(canAccessPath('INSTRUTOR', '/admin/missoes/nova')).toBe(true);
    expect(canAccessPath('SUPERVISOR', '/admin/configuracoes')).toBe(false);
    expect(canAccessPath('ADMIN', '/admin/configuracoes')).toBe(true);
  });

  it('agrupa preservando a ordem', () => {
    const groups = groupMenu(visibleMenu('INSTRUTOR')).map((g) => g.group);
    expect(groups).toEqual(['visao', 'pessoas', 'conteudo', 'acompanhamento']);
    expect(homePathFor('TECNICO_SEGURANCA')).toBe('/admin');
  });
});
