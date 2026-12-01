import { expect, test } from '@playwright/test';
import { SAFETY_DISCLAIMER } from '@energia/shared';
import { createDb, installMockApi, PASSWORD } from './support/mockApi';
import { shot } from './support/helpers';

test.describe('Portal público', () => {
  test('apresenta o jogo, o botão Jogar agora, o aviso de segurança e os créditos', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aprenda a rede');
    const play = page.getByRole('link', { name: 'Jogar agora' });
    await expect(play).toHaveAttribute('href', 'http://127.0.0.1:5173');
    await expect(page.getByText(SAFETY_DISCLAIMER).first()).toBeVisible();
    await expect(page.getByText('Idealização')).toBeVisible();
    await expect(page.getByText('Cinco regiões para explorar')).toBeVisible();
    await page.screenshot(shot('portal-home'));
  });
});

test.describe('Login', () => {
  test('rejeita credenciais inválidas com mensagem da API', async ({ page }) => {
    await installMockApi(page, createDb());
    await page.goto('/login');
    await page.getByLabel('E-mail').fill('gestor@energia.demo');
    await page.getByLabel('Senha').fill('senha-errada');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('valida campos vazios no cliente', async ({ page }) => {
    await installMockApi(page, createDb());
    await page.goto('/login');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Informe um e-mail válido.')).toBeVisible();
    await expect(page.getByText('Informe a senha.')).toBeVisible();
  });

  test('entra como gestor e exibe o dashboard com KPIs, competências e dificuldades', async ({ page }) => {
    const db = createDb();
    await installMockApi(page, db);
    await page.goto('/login');
    await page.screenshot(shot('login'));
    await page.getByLabel('E-mail').fill('gestor@energia.demo');
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Missões concluídas')).toBeVisible();
    await expect(page.getByText('Dificuldades recorrentes')).toBeVisible();
    await expect(page.getByTestId('current-user')).toContainText('Gestor Demo');
    // o token vai em sessionStorage (nunca localStorage)
    const stored = await page.evaluate(() => ({ s: window.sessionStorage.getItem('ew.admin.session'), l: window.localStorage.length }));
    expect(stored.s).toContain('tok-GESTOR');
    expect(stored.l).toBe(0);
    await page.screenshot(shot('dashboard-gestor'));
  });

  test('sem sessão, /admin redireciona ao login; sair encerra a sessão', async ({ page }) => {
    const db = createDb();
    await installMockApi(page, db);
    await page.goto('/admin/biblioteca');
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByLabel('E-mail').fill('instrutor@energia.demo');
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/admin\/biblioteca$/);
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => window.sessionStorage.getItem('ew.admin.session'))).toBeNull();
  });
});
