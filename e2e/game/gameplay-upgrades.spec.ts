import { expect, test } from '@playwright/test';
import { openWorld, shot, state } from './helpers';

test.describe('Melhorias Gerais — Veículo com 2 passageiros atravessando mapas e manutenção em postes', () => {
  test('embarca 2 passageiros no caminhão, atravessa da Vila para a Rede sem travar e faz manutenção em poste', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openWorld(page);
    await page.locator('#game canvas').focus();

    // 1) Vai até o caminhão com Cesto Aéreo na Vila e entra nele
    await page.evaluate(() => {
      const api = (window as unknown as { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void } } } }).__ENERGIA__.api;
      api.getWorld().teleport({ x: 16 * 32, y: 29 * 32 });
    });
    await page.waitForTimeout(250);
    await page.keyboard.press('e');

    const vehHud = page.locator('.ew-vehicle-hud');
    await expect(vehHud).toBeVisible();
    await expect(vehHud).toContainText('Caminhão com Cesto Aéreo');
    await expect(vehHud).toContainText('Passageiros: 0/2');

    // 2) Embarca 2 passageiros no caminhão (tecla G duas vezes)
    await page.keyboard.press('g');
    await page.waitForTimeout(150);
    await expect(vehHud).toContainText('Passageiros: 1/2');
    await page.keyboard.press('g');
    await page.waitForTimeout(150);
    await expect(vehHud).toContainText('Passageiros: 2/2');

    const stVila = await state(page);
    expect(stVila.player.vehicleId).toBe('cesto');
    expect(stVila.player.vehicleTelemetry?.passengers).toHaveLength(2);
    await shot(page, 'upgrade-truck-crew');

    // 3) Dirige guiado por telemetria: primeiro entra na avenida (x=28*32, y=27.5*32) e depois desce direto até o portal sul (y=39.5*32 -> campo)
    const driveToward = async (tx: number, ty: number, maxMs: number, stopOnRegion?: string) => {
      const start = Date.now();
      await page.keyboard.down('w');
      while (Date.now() - start < maxMs) {
        const st = await state(page);
        if (stopOnRegion && st.region === stopOnRegion) break;
        const dx = tx - st.player.x;
        const dy = ty - st.player.y;
        if (!stopOnRegion && Math.hypot(dx, dy) < 42) break;
        const curAngle = st.player.vehicleTelemetry?.angle ?? 0;
        const desired = Math.atan2(dy, dx);
        let diff = (desired - curAngle + Math.PI) % (Math.PI * 2);
        if (diff < 0) diff += Math.PI * 2;
        diff -= Math.PI;
        if (diff > 0.14) {
          await page.keyboard.up('a');
          await page.keyboard.down('d');
        } else if (diff < -0.14) {
          await page.keyboard.up('d');
          await page.keyboard.down('a');
        } else {
          await page.keyboard.up('a');
          await page.keyboard.up('d');
        }
        await page.waitForTimeout(90);
      }
      await page.keyboard.up('a');
      await page.keyboard.up('d');
      await page.keyboard.up('w');
    };

    // Passagem pavimentada da baia até a avenida vertical x=28*32
    await driveToward(28 * 32, 27 * 32 + 16, 7000);
    // Desce pela avenida vertical ampliada (8x) até atravessar o portal sul (y=111 -> campo)
    await driveToward(28 * 32, 111 * 32 + 24, 30_000, 'campo');

    await page.waitForFunction(
      () => (window as unknown as { __ENERGIA__?: { state(): { region: string } } }).__ENERGIA__?.state().region === 'campo',
      null,
      { timeout: 10_000 },
    );
    await page.waitForTimeout(700);

    // Confirma que atravessou o portal de caminhão sem bater na parede, mantendo veículo 'cesto' e 2 passageiros!
    const stCampo = await state(page);
    expect(stCampo.region).toBe('campo');
    expect(stCampo.player.vehicleId).toBe('cesto');
    expect(stCampo.player.vehicleTelemetry?.passengers).toHaveLength(2);
    await expect(vehHud).toBeVisible();
    await expect(vehHud).toContainText('Passageiros: 2/2');
    await shot(page, 'upgrade-crossed-campo');

    // 4) Muda para a região Rede de Distribuição e faz manutenção completa no poste MT-02 (N1 com defeito isolador_trincado)
    await page.evaluate(() => {
      const api = (window as unknown as { __ENERGIA__: { api: { getWorld(): { changeRegion(r: string, sp: string): void } } } }).__ENERGIA__.api;
      api.getWorld().changeRegion('rede', 'oeste');
    });
    await page.waitForFunction(
      () => (window as unknown as { __ENERGIA__?: { state(): { region: string } } }).__ENERGIA__?.state().region === 'rede',
      null,
      { timeout: 12_000 },
    );
    await page.waitForTimeout(600);

    await page.evaluate(() => {
      const api = (window as unknown as { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void } } } }).__ENERGIA__.api;
      api.getWorld().teleport({ x: 10 * 32 + 16, y: 17 * 32 + 12 });
    });
    await page.waitForTimeout(300);
    await page.keyboard.press('e');

    const modal = page.locator('.ew-modal--pole');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('MT-02');
    await expect(modal).toContainText('N1');

    // Confirma aba Ficha & Prancha com SVG
    await page.locator('[data-pole-tab="ficha"]').click();
    await expect(modal.locator('.ew-codex-svg-blueprint')).toBeVisible();
    await shot(page, 'upgrade-pole-ficha');

    // Volta para Manutenção e conclui as 4 etapas
    await page.locator('[data-pole-tab="manutencao"]').click();
    await expect(modal.locator('.ew-pole-defect-banner')).toBeVisible();
    await shot(page, 'upgrade-pole-maint');

    const steps = modal.locator('.ew-pole-step');
    await steps.nth(0).locator('.ew-choice').first().click();
    await steps.nth(1).locator('.ew-choice').first().click();
    await modal.locator('[data-material-pick="isolador-pino"]').click();
    await modal.locator('[data-pole-check="0"]').click();
    await modal.locator('[data-pole-check="1"]').click();
    await modal.locator('[data-pole-check="2"]').click();
    await modal.locator('[data-pole-complete="1"]').click();

    await expect(modal).toContainText('Poste MT-02 normalizado!');
    await shot(page, 'upgrade-pole-done');
  });
});
