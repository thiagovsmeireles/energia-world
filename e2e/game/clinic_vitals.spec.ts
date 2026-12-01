import { expect, test, type Page } from '@playwright/test';
import { openWorld, shot, state } from './helpers';

interface TestApi {
  __ENERGIA__: {
    api: {
      getWorld(): {
        teleport(p: { x: number; y: number }): void;
      };
    };
    vitals: {
      reset(): void;
      damage(amount: number, reason: string, nowMs?: number): boolean;
      tick(dtSec: number, activity: { moving: boolean; running: boolean; driving: boolean }): void;
      snapshot(): { hp: number; hunger: number };
    };
  };
}

async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

test.describe('Stardew Visual, Vida/Alimentação, Consultório e Dra. Bel', () => {
  test('exibe HUD Stardew, Biblioteca estilizada, Consultório Médico, Dra. Bel e cura/alimentação', async ({ page }) => {
    await openWorld(page);
    await page.evaluate(() => (window as unknown as TestApi).__ENERGIA__.vitals.reset());
    await page.waitForTimeout(150);

    await expect(page.locator('.ew-hud-card')).toBeVisible();
    await expect(page.locator('.ew-vital--hp .ew-vital-val')).toHaveText('100');
    await expect(page.locator('.ew-vital--hunger .ew-vital-val')).toHaveText('100');
    await shot(page, 'stardew-hud');

    // Abre Biblioteca via tecla L no novo visual Stardew
    await page.locator('#game canvas').focus();
    await page.keyboard.press('l');
    const codex = page.locator('.ew-modal--codex');
    await expect(codex).toBeVisible();
    const firstColText = await page.locator('[data-collection="equatorial"]').innerText();
    expect(firstColText).toContain('Normas Equatorial');
    await shot(page, 'stardew-library');
    await page.keyboard.press('Escape');
    await expect(codex).toHaveCount(0);

    // Vai até a porta do Consultório Médico na Vila Energia (16,3,8,6 -> porta em x=20*32, y=9*32)
    await page.evaluate(() => (window as unknown as TestApi).__ENERGIA__.api.getWorld().teleport({ x: 20 * 32, y: 9 * 32 + 16 }));
    await page.locator('#game canvas').focus();
    await hold(page, 'ArrowUp', 180);
    await page.waitForFunction(
      () => (window as unknown as { __ENERGIA__: { state(): { target: { id: string } | null } } }).__ENERGIA__.state().target?.id === 'consultorio',
      null,
      { timeout: 10_000 },
    );
    await page.keyboard.press('e');

    await page.waitForFunction(
      () => (window as unknown as { __ENERGIA__: { state(): { scene: string; interior: { id: string } | null } } }).__ENERGIA__.state().interior?.id === 'consultorio',
      null,
      { timeout: 10_000 },
    );
    await page.waitForTimeout(300);

    await expect(page.getByRole('heading', { name: 'Consultório Médico' })).toBeVisible();
    const inside = await state(page);
    expect(inside.npcs.some((n) => n.id === 'bel' && n.name === 'Dra. Bel')).toBe(true);
    await shot(page, 'stardew-clinic-interior');

    // Simula dano e desgaste de alimentação, verifica queda nas barras do HUD
    await page.evaluate(() => {
      const v = (window as unknown as TestApi).__ENERGIA__.vitals;
      v.damage(45, 'colisao-teste', Date.now() + 10_000);
      v.tick(70, { moving: true, running: true, driving: false });
    });
    const injured = await page.evaluate(() => (window as unknown as TestApi).__ENERGIA__.vitals.snapshot());
    expect(injured.hp).toBeLessThan(65);
    expect(injured.hunger).toBeLessThan(65);

    // Come um lanche pela mochila no HUD
    await page.locator('.ew-vital-snack-btn').click();
    await expect(page.getByRole('heading', { name: 'Alimentação e Lanches' })).toBeVisible();
    await page.getByRole('button', { name: 'Consumir' }).first().click();
    const fed = await page.evaluate(() => (window as unknown as TestApi).__ENERGIA__.vitals.snapshot());
    expect(fed.hunger).toBeGreaterThan(injured.hunger);
    expect(fed.hp).toBeGreaterThan(injured.hp);
    await page.keyboard.press('Escape');

    // Fala com a Dra. Bel dentro do Consultório e restaura 100% da vida
    await page.evaluate(() => (window as unknown as TestApi).__ENERGIA__.api.getWorld().teleport({ x: 7 * 32 + 16, y: 4 * 32 + 44 }));
    await page.locator('#game canvas').focus();
    await hold(page, 'ArrowUp', 160);
    await page.waitForFunction(
      () => (window as unknown as { __ENERGIA__: { state(): { target: { id: string } | null } } }).__ENERGIA__.state().target?.id === 'bel',
      null,
      { timeout: 10_000 },
    );
    await page.keyboard.press('e');

    await expect(page.getByRole('heading', { name: 'Consultório Médico — Dra. Bel' })).toBeVisible();
    await expect(page.locator('.ew-clinic-portrait canvas')).toBeVisible();
    await shot(page, 'stardew-bel-modal');

    await page.getByRole('button', { name: /Consulta e Curativo/i }).click();
    const healed = await page.evaluate(() => (window as unknown as TestApi).__ENERGIA__.vitals.snapshot());
    expect(healed.hp).toBe(100);
  });
});

test.describe('Modo Celular / Toque sem dicas de PC', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('oculta teclas/atalhos de PC e exibe botões táteis no estilo do jogo', async ({ page }) => {
    await openWorld(page);
    await page.waitForTimeout(250);

    const controls = page.locator('.ew-touch-controls');
    await expect(controls).toBeVisible();

    const leakedPcHints = await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>('.ew-key-hint, .ew-pc-only')];
      return els.filter((el) => {
        const st = window.getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
      }).length;
    });
    expect(leakedPcHints).toBe(0);

    // Garante que os textos visíveis dos botões do HUD não exibem "(M)", "(L)" ou "(Esc)"
    const hudText = await page.locator('.ew-hud-actions').innerText();
    expect(hudText).not.toMatch(/\(M\)|\(L\)|\(Esc\)|WASD/i);

    await shot(page, 'stardew-mobile');
  });
});
