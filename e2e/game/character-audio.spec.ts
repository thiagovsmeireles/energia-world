import { expect, test } from '@playwright/test';
import { mockAuthenticated } from './mockApi';
import { openWorld, shot } from './helpers';

test.describe('tela de personagem e botão de áudio', () => {
  test('prévia real gira nas 4 direções, atualiza ao vivo e salva', async ({ page }) => {
    const mock = await mockAuthenticated(page, 'ELETRICISTA');
    await page.goto('/');
    await page.getByRole('button', { name: 'Meu personagem' }).click();
    const modal = page.locator('.ew-modal--character');
    await expect(modal).toBeVisible();
    const wrap = modal.locator('.ew-stage-wrap');
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push((await wrap.getAttribute('data-dir')) ?? '');
      await modal.getByTestId('rotate-right').click();
    }
    expect(new Set(seen).size).toBe(4);
    await modal.getByTestId('stage-walk').click();
    await expect(wrap).toHaveAttribute('data-walking', 'true');
    // a prévia muda de pixels ao escolher outro setor (uniforme do setor)
    const before = await modal.locator('.ew-stage-canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    await modal.locator('[data-sector="SEGURANCA_TRABALHO"]').click();
    await expect(modal.locator('[data-sector="SEGURANCA_TRABALHO"]')).toHaveAttribute('aria-pressed', 'true');
    await modal.getByTestId('stage-walk').click();
    const after = await modal.locator('.ew-stage-canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    expect(after).not.toBe(before);
    // EPIs obrigatórios travados
    await expect(modal.locator('.ew-epi-item--locked')).toHaveCount(2);
    await modal.getByRole('button', { name: 'Salvar personagem' }).click();
    await expect(modal).toBeHidden();
    expect((mock.saves[0] as { sector: string }).sector).toBe('SEGURANCA_TRABALHO');
  });

  test('botão de áudio alterna aria-pressed na tela inicial e no mundo, e o atalho N funciona', async ({ page }) => {
    await page.goto('/');
    const btn = page.getByTestId('audio-toggle');
    await expect(btn).toBeVisible();
    const start = await btn.getAttribute('aria-pressed');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', start === 'true' ? 'false' : 'true');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', start ?? 'true');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?sandbox=1');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__?: { state(): { scene: string } } }).__ENERGIA__?.state().scene === 'world', null, { timeout: 60_000 });
    const w = page.getByTestId('audio-toggle');
    await expect(w).toHaveAttribute('aria-pressed', 'true');
    await expect(w).toHaveAttribute('aria-label', 'Desativar áudio');
    await page.keyboard.press('n');
    await expect(w).toHaveAttribute('aria-pressed', 'false');
    await expect(w).toHaveAttribute('aria-label', 'Ativar áudio');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('energia.audio.v1') ?? '{}').muted)).toBe(true);
    await shot(page, 'depois-hud-audio');
  });

  test('screenshot da tela de personagem', async ({ page }) => {
    await mockAuthenticated(page, 'ELETRICISTA');
    await page.goto('/');
    await page.getByRole('button', { name: 'Meu personagem' }).click();
    await page.waitForSelector('.ew-modal--character');
    await page.waitForTimeout(900);
    await shot(page, 'depois-personagem');
  });

  test('HUD no mundo', async ({ page }) => {
    await openWorld(page);
    await page.waitForTimeout(600);
    await shot(page, 'depois-hud');
  });
});
