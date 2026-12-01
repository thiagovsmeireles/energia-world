import { expect, test } from '@playwright/test';
import { openWorld, shot } from './helpers';

test.describe('Biblioteca Técnica — Codex Equatorial', () => {
  test('abre sem digitar atalho na busca, aplica estilo do jogo, sem scroll horizontal e abas interativas', async ({ page }) => {
    await openWorld(page);
    await page.locator('#game canvas').focus();
    await page.keyboard.press('l');

    const modal = page.locator('.ew-modal--codex');
    await expect(modal).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Biblioteca técnica' })).toBeVisible();

    const search = page.locator('.ew-codex-search');
    await expect(search).toBeVisible();
    // Garante que a tecla de atalho não vazou para o input recém-aberto.
    await expect(search).toHaveValue('');

    // Confirma que a tipografia não caiu para fallback serif (Times New Roman) e que não há overflow horizontal.
    const layoutMetrics = await modal.evaluate((node) => {
      const style = window.getComputedStyle(node);
      const list = node.querySelector('.ew-codex-list');
      const stage = node.querySelector('.ew-codex-stage');
      return {
        fontFamily: style.fontFamily,
        modalOverflowX: node.scrollWidth - node.clientWidth,
        listOverflowX: list ? list.scrollWidth - list.clientWidth : 0,
        stageOverflowX: stage ? stage.scrollWidth - stage.clientWidth : 0,
      };
    });
    expect(layoutMetrics.fontFamily.toLowerCase()).not.toContain('times');
    expect(layoutMetrics.modalOverflowX).toBeLessThanOrEqual(1);
    expect(layoutMetrics.listOverflowX).toBeLessThanOrEqual(1);
    expect(layoutMetrics.stageOverflowX).toBeLessThanOrEqual(1);

    await shot(page, 'library-overview');

    // Filtra uma norma real da Equatorial e verifica leitura no painel direito.
    await search.fill('NT.00006');
    const item = page.locator('[data-doc-id="doc-eqtl-nt00006"]');
    await expect(item).toBeVisible();
    await item.click();
    await expect(page.locator('.ew-codex-doc-title')).toContainText('13,8 kV');

    await shot(page, 'library-codex');

    // Aba Pontos-Chave (checklist interativo).
    await page.locator('[data-tab="pontos"]').click();
    await page.locator('[data-field-point="0"]').click();
    await expect(page.locator('.ew-codex-checklist-bar')).toContainText('1/3 conferidos');

    // Aba No Jogo.
    await page.locator('[data-tab="jogo"]').click();
    await expect(page.locator('.ew-codex-stage')).toContainText('Região 2');

    // Aba Checagem rápida (pergunta interativa + feedback + registro de estudo offline/online).
    await page.locator('[data-tab="checagem"]').click();
    await page.locator('.ew-choice').first().click();
    await expect(page.locator('.ew-feedback')).toBeVisible();
    await shot(page, 'library-check');

    await page.locator('.ew-codex-study-btn').click();
    await expect(page.locator('.ew-codex-study-btn')).toContainText('Estudada');
    await expect(page.locator('.ew-codex-meter-label')).toContainText('EQTL 1/');

    // Confirma que no viewport mobile não gera overflow horizontal.
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await modal.evaluate((node) => node.scrollWidth - node.clientWidth);
    expect(mobileOverflow).toBeLessThanOrEqual(1);
  });
});
