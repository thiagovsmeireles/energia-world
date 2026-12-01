import { expect, test } from '@playwright/test';
import { openAs, shot } from './support/helpers';

const FORBIDDEN_FOR_INSTRUTOR = ['Denúncias', 'Moderação', 'Configurações', 'Auditoria'];
const ALLOWED_FOR_INSTRUTOR = ['Dashboard', 'Usuários e colaboradores', 'Equipes', 'Missões', 'Biblioteca', 'Documentos', 'Treinamentos', 'Avaliações', 'Indicadores'];

test.describe('Menu e acesso por permissão', () => {
  test('INSTRUTOR vê só os módulos permitidos', async ({ page }) => {
    await openAs(page, 'INSTRUTOR', '/admin');
    const nav = page.getByRole('navigation', { name: 'Módulos do painel' });
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toBeVisible();
    for (const label of ALLOWED_FOR_INSTRUTOR) await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    for (const label of FORBIDDEN_FOR_INSTRUTOR) await expect(nav.getByRole('link', { name: label, exact: true })).toHaveCount(0);
    await page.screenshot(shot('menu-instrutor'));
  });

  test('rota sem permissão mostra "Acesso negado" (e a API também barraria)', async ({ page }) => {
    await openAs(page, 'INSTRUTOR', '/admin/auditoria');
    await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Voltar ao painel' })).toBeVisible();
    await page.screenshot(shot('acesso-negado'));
  });

  test('ADMIN vê todos os módulos', async ({ page }) => {
    await openAs(page, 'ADMIN', '/admin');
    const nav = page.getByRole('navigation', { name: 'Módulos do painel' });
    for (const label of [...ALLOWED_FOR_INSTRUTOR, ...FORBIDDEN_FOR_INSTRUTOR]) await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
  });

  test('colaborador não acessa o painel e é levado ao jogo', async ({ page }) => {
    await openAs(page, 'COLABORADOR', '/admin');
    await expect(page.getByRole('heading', { name: 'Painel restrito à equipe de gestão' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Jogar agora' })).toHaveAttribute('href', 'http://127.0.0.1:5173');
  });
});
