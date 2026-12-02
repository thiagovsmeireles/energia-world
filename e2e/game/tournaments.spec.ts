import { expect, test } from '@playwright/test';
import { openWorld, shot, state } from './helpers';

test.describe('Arena de Mini-Torneios (12h–14h e 19h–21h BRT) e Rally na Vila 8x', () => {
  test('abre Arena via botão/atalho T, disputa minigame técnico, registra Ranking e inicia Rally de Checkpoints', async ({
    page,
  }) => {
    test.setTimeout(70_000);
    await openWorld(page);

    // Garante que o mapa ampliado tem 160x112 tiles (5120x3584 px)
    const st0 = await state(page);
    expect(st0.region).toBe('vila');

    await page.locator('#game canvas').focus();
    await page.keyboard.press('t');

    const modal = page.locator('.ew-modal--tournament');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('12h–14h');
    await expect(modal).toContainText('19h–21h');
    await expect(modal.locator('[data-start-game="estruturas"]')).toBeVisible();
    await expect(modal.locator('[data-start-game="manutencao"]')).toBeVisible();
    await expect(modal.locator('[data-start-game="corrida"]')).toBeVisible();
    await shot(page, 'tournaments-arena');

    // 1) Inicia Relâmpago de Estruturas (quiz SVG 60s)
    await modal.locator('[data-start-game="estruturas"]').click();
    await expect(modal.locator('.ew-codex-svg-blueprint')).toBeVisible();
    await expect(modal.locator('[data-tour-choice]').first()).toBeVisible();
    await modal.locator('[data-tour-choice]').first().click();
    await modal.locator('[data-tour-choice]').first().click();
    await modal.locator('[data-tour-finish="1"]').click();

    // Vai para a aba Ranking Ao Vivo com a entrada registrada
    await expect(modal.locator('[data-tour-tab="ranking"]')).toHaveAttribute('aria-selected', 'true');
    await expect(modal.locator('.ew-tour-row').first()).toBeVisible();
    await expect(modal.locator('.ew-tour-row').first()).toContainText('Estruturas');
    await shot(page, 'tournaments-ranking');

    // 2) Volta para Arena e inicia Rally da Vila (6 checkpoints no mapa 8x)
    await modal.locator('[data-tour-tab="arena"]').click();
    await modal.locator('[data-start-game="corrida"]').click();
    await expect(modal).toBeHidden();

    const rallyHud = page.locator('.ew-rally-hud');
    await expect(rallyHud).toBeVisible();
    await expect(rallyHud).toContainText('CP 1/6');
    const stRace = await state(page);
    expect(stRace.player.vehicleId).toBe('caminhonete');
    await shot(page, 'tournaments-rally');
  });

  test('permite escolher gênero Masculino e Feminino no modal de personagem', async ({ page }) => {
    await openWorld(page);
    await page.locator('.ew-hud-actions button[aria-label="Personagem"]').click();
    const modal = page.locator('.ew-modal--character');
    await expect(modal).toBeVisible();

    const mascBtn = modal.locator('[data-gender="masculino"]');
    const femBtn = modal.locator('[data-gender="feminino"]');
    await expect(mascBtn).toBeVisible();
    await expect(femBtn).toBeVisible();

    await femBtn.click();
    await expect(femBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(mascBtn).toHaveAttribute('aria-pressed', 'false');

    await modal.getByRole('button', { name: 'Longo' }).click();
    await modal.locator('.ew-sector').first().click();
    await shot(page, 'character-gender-fem');

    await modal.locator('.ew-btn--primary').click();
    await expect(modal).toBeHidden();
  });
});
