import { expect, test } from '@playwright/test';
import { openWorld, shot } from './helpers';

test.describe('Biblioteca Técnica — Estruturas MT/BT, Materiais, Tensão e Codex Equatorial', () => {
  test('abre na enciclopédia de estruturas, valida desenhos SVG, materiais, montagem, tensão, normas Equatorial e mobile', async ({
    page,
  }) => {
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

    // Confirma que a tipografia não caiu para fallback serif e que não há overflow horizontal.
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

    // 1) Módulo Estruturas MT/BT: prancha N1 + filtro família U -> U1
    await expect(page.locator('.ew-codex-doc-title')).toContainText('N1');
    await expect(page.locator('.ew-codex-svg-blueprint')).toBeVisible();
    await expect(page.locator('.ew-codex-svg-game')).toBeVisible();
    await shot(page, 'library-structures-n1');

    await page.locator('[data-family="U"]').click();
    const u1Item = page.locator('[data-doc-id="doc-str-u1"]');
    await expect(u1Item).toBeVisible();
    await u1Item.click();
    await expect(page.locator('.ew-codex-doc-title')).toContainText('U1');
    await shot(page, 'library-structures-u1');

    // Aba Materiais da estrutura U1 -> salto para ficha da peça
    await page.locator('[data-tab="pontos"]').click();
    await expect(page.locator('.ew-codex-svg-mat-thumb').first()).toBeVisible();
    await shot(page, 'library-structure-materials');

    // Aba Montagem da estrutura U1 -> passos + checklist de campo
    await page.locator('[data-tab="jogo"]').click();
    await expect(page.locator('.ew-codex-assembly-step').first()).toBeVisible();
    await shot(page, 'library-assembly');

    // Volta para aba Materiais e salta para o catálogo de Materiais
    await page.locator('[data-tab="pontos"]').click();
    await page.locator('.ew-codex-mat-card .ew-codex-link-btn').first().click();
    await expect(page.locator('.ew-codex-svg-mat-large')).toBeVisible();
    await shot(page, 'library-materials');

    // 2) Módulo Tensão & Elétrica -> TEN-03 (Estrela vs Triângulo)
    await page.locator('[data-collection="tensao"]').click();
    await page.locator('[data-doc-id="doc-ten-03"]').click();
    await expect(page.locator('.ew-codex-svg-voltage')).toBeVisible();
    await expect(page.locator('.ew-codex-formula').first()).toBeVisible();
    await shot(page, 'library-voltage');

    // 3) Busca global para norma real da Equatorial (NT.00006) e checagem interativa
    await search.fill('NT.00006');
    const item = page.locator('[data-doc-id="doc-eqtl-nt00006"]');
    await expect(item).toBeVisible();
    await item.click();
    await expect(page.locator('.ew-codex-doc-title')).toContainText('13,8 kV');
    await shot(page, 'library-codex');

    await page.locator('[data-tab="pontos"]').click();
    await page.locator('[data-field-point="0"]').click();
    await expect(page.locator('.ew-codex-checklist-bar')).toContainText('1/3 conferidos');

    await page.locator('[data-tab="checagem"]').click();
    await page.locator('.ew-choice').first().click();
    await expect(page.locator('.ew-feedback')).toBeVisible();

    await page.locator('.ew-codex-study-btn').click();
    await expect(page.locator('.ew-codex-study-btn')).toContainText('Estudada');
    await expect(page.locator('.ew-codex-meter-label')).toContainText('EQTL 1/');

    // 4) Mobile sem overflow horizontal com prancha técnica visível
    await page.locator('[data-collection="estruturas"]').click();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await modal.evaluate((node) => node.scrollWidth - node.clientWidth);
    expect(mobileOverflow).toBeLessThanOrEqual(1);
    await shot(page, 'library-mobile');
  });
});
