import { test } from '@playwright/test';
import { mockAuthenticated } from './mockApi';
import { openWorld, shot } from './helpers';

/**
 * Tour da interface (screenshots em SHOT_DIR): tela inicial, personagem, HUD, diálogo com NPC e interior.
 * Use SHOT_DIR=.../antes ou .../depois para comparar rodadas visuais.
 */
test.describe('tour de interface', () => {
  test('tela inicial', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.ew-title');
    await page.waitForTimeout(1500);
    await shot(page, 'ui-1-titulo');
  });

  test('tela inicial autenticada', async ({ page }) => {
    await mockAuthenticated(page, 'ELETRICISTA');
    await page.goto('/');
    await page.waitForSelector('.ew-shell-account-info');
    await page.waitForTimeout(800);
    await shot(page, 'ui-1b-titulo-conta');
  });

  test('tela de personagem', async ({ page }) => {
    await mockAuthenticated(page, 'ELETRICISTA');
    await page.goto('/');
    await page.getByRole('button', { name: 'Meu personagem' }).click();
    await page.waitForSelector('.ew-modal--character');
    await page.waitForTimeout(900);
    await shot(page, 'ui-2-personagem');
  });

  test('HUD no mundo', async ({ page }) => {
    await openWorld(page);
    await page.waitForTimeout(600);
    await shot(page, 'ui-3-hud');
  });

  test('diálogo com NPC', async ({ page }) => {
    await openWorld(page);
    await page.evaluate(() => (window as unknown as { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void } } } }).__ENERGIA__.api.getWorld().teleport({ x: 41 * 32 + 16, y: 11 * 32 + 58 }));
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1800);
    await shot(page, 'ui-4-dialogo');
  });

  test('interior de prédio', async ({ page }) => {
    await openWorld(page);
    await page.evaluate(() => (window as unknown as { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void } } } }).__ENERGIA__.api.getWorld().teleport({ x: 50 * 32 + 16, y: 9 * 32 + 14 }));
    await page.waitForTimeout(400);
    await page.locator('#game canvas').click({ position: { x: 640, y: 360 } });
    await page.keyboard.press('e');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string } } }).__ENERGIA__.state().scene === 'interior', null, { timeout: 10_000 });
    await page.waitForTimeout(1200);
    await shot(page, 'ui-5-interior');
  });
});
