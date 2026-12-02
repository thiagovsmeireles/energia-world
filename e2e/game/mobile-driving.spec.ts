import { expect, test, type Locator } from '@playwright/test';
import { openWorld, shot, state } from './helpers';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlaps(a: Box, b: Box, pad = 0): boolean {
  return (
    a.x < b.x + b.width - pad &&
    a.x + a.width > b.x + pad &&
    a.y < b.y + b.height - pad &&
    a.y + a.height > b.y + pad
  );
}

async function boxOf(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox();
  if (!b) throw new Error('Elemento sem boundingBox visível');
  return b;
}

test.describe('Jogabilidade Mobile — Controles táteis, multi-touch e direção assistida', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('anda com joystick analógico, alterna corrida, dirige com Direto 360° e Pedais sem sobrepor HUD', async ({
    page,
  }) => {
    test.setTimeout(70_000);
    await openWorld(page);

    const controls = page.locator('.ew-touch-controls');
    await expect(controls).toBeVisible();
    await expect(controls).toHaveAttribute('data-mode', 'walk');
    await expect(page.locator('.ew-hud-hint')).toBeHidden();

    // 1) Modo a pé: botão Correr em toggle de 1 toque + joystick 360° contínuo
    const runBtn = page.locator('.ew-touch-run');
    await runBtn.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', bubbles: true });
    await expect(runBtn).toHaveClass(/is-active/);
    await expect(runBtn).toContainText('Correndo');

    const pad = page.locator('.ew-touch-pad');
    const padBox = await boxOf(pad);
    const cx = padBox.x + padBox.width / 2;
    const cy = padBox.y + padBox.height / 2;

    const p0 = await state(page);
    await pad.dispatchEvent('pointerdown', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: cx,
      clientY: cy,
      bubbles: true,
    });
    await pad.dispatchEvent('pointermove', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: cx + 45,
      clientY: cy,
      bubbles: true,
    });
    await page.waitForTimeout(450);
    await pad.dispatchEvent('pointerup', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: cx + 45,
      clientY: cy,
      bubbles: true,
    });
    const p1 = await state(page);
    expect(p1.player.x).toBeGreaterThan(p0.player.x + 25);
    await shot(page, 'mobile-walk-portrait');

    // 2) Teleporta para o caminhão cesto e entra via botão de Ação touch
    await page.evaluate(() => {
      const api = (window as unknown as { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void } } } }).__ENERGIA__.api;
      api.getWorld().teleport({ x: 16 * 32, y: 29 * 32 });
    });
    await page.waitForTimeout(250);

    const actionBtn = page.locator('.ew-touch-action');
    await expect(actionBtn).toContainText('Dirigir');
    await actionBtn.dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'touch', bubbles: true });
    await actionBtn.dispatchEvent('pointerup', { pointerId: 3, pointerType: 'touch', bubbles: true });

    await expect(controls).toHaveAttribute('data-mode', 'drive');
    await expect(controls).toHaveAttribute('data-drive-style', 'stick');

    const vehHud = page.locator('.ew-vehicle-hud');
    await expect(vehHud).toBeVisible();
    await page.waitForTimeout(400);

    // Câmera mobile ampliada para dirigir (< 2x do desktop)
    const stStart = await state(page);
    expect(stStart.player.vehicleId).toBe('cesto');
    expect(stStart.camera.zoom).toBeLessThan(1.6);

    // Valida geometria em retrato sem sobreposição
    const bCard = await boxOf(page.locator('.ew-hud-card'));
    const bVeh = await boxOf(vehHud);
    const bMap = await boxOf(page.locator('.ew-minimap'));
    const bLeft = await boxOf(page.locator('.ew-touch-left'));
    const bRight = await boxOf(page.locator('.ew-touch-right'));
    expect(overlaps(bVeh, bCard, 2)).toBe(false);
    expect(overlaps(bVeh, bMap, 2)).toBe(false);
    expect(overlaps(bVeh, bLeft, 2)).toBe(false);
    expect(overlaps(bVeh, bRight, 2)).toBe(false);

    // 3) Direção assistida no modo Joystick Direto: aponta para direita (+x), depois para baixo (+y)
    const padDriveBox = await boxOf(pad);
    const dcx = padDriveBox.x + padDriveBox.width / 2;
    const dcy = padDriveBox.y + padDriveBox.height / 2;

    await pad.dispatchEvent('pointerdown', {
      pointerId: 4,
      pointerType: 'touch',
      clientX: dcx,
      clientY: dcy,
      bubbles: true,
    });
    await pad.dispatchEvent('pointermove', {
      pointerId: 4,
      pointerType: 'touch',
      clientX: dcx + 48,
      clientY: dcy,
      bubbles: true,
    });
    await page.waitForTimeout(1400);
    const stRight = await state(page);
    expect(stRight.player.x).toBeGreaterThan(stStart.player.x + 80);

    await pad.dispatchEvent('pointermove', {
      pointerId: 4,
      pointerType: 'touch',
      clientX: dcx,
      clientY: dcy + 48,
      bubbles: true,
    });
    await page.waitForTimeout(1200);
    await pad.dispatchEvent('pointerup', {
      pointerId: 4,
      pointerType: 'touch',
      clientX: dcx,
      clientY: dcy + 48,
      bubbles: true,
    });
    const stDown = await state(page);
    expect(stDown.player.y).toBeGreaterThan(stRight.player.y + 45);
    await shot(page, 'mobile-drive-stick-portrait');

    // 4) Alterna para Modo Pedais Clássicos e testa multi-touch (ACELERAR + ▶ ao mesmo tempo)
    await page.locator('[data-drive-toggle="1"]').click();
    await expect(controls).toHaveAttribute('data-drive-style', 'pedals');
    const gasBtn = page.locator('[data-pedal="gas"]');
    const brakeBtn = page.locator('[data-pedal="brake"]');
    const steerLeftBtn = page.locator('[data-steer="left"]');
    const steerRightBtn = page.locator('[data-steer="right"]');
    await expect(gasBtn).toBeVisible();
    await expect(brakeBtn).toBeVisible();
    await expect(steerLeftBtn).toBeVisible();
    await expect(steerRightBtn).toBeVisible();
    await shot(page, 'mobile-drive-pedals-portrait');

    const beforeMulti = await state(page);
    await gasBtn.dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', bubbles: true });
    await steerRightBtn.dispatchEvent('pointerdown', { pointerId: 12, pointerType: 'touch', bubbles: true });
    await page.waitForTimeout(750);
    await steerRightBtn.dispatchEvent('pointerup', { pointerId: 12, pointerType: 'touch', bubbles: true });
    await gasBtn.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', bubbles: true });
    const afterMulti = await state(page);
    const moved = Math.hypot(afterMulti.player.x - beforeMulti.player.x, afterMulti.player.y - beforeMulti.player.y);
    expect(moved).toBeGreaterThan(35);

    // 5) Paisagem (844x390): garante HUD centralizado no topo sem bater na barra ou nos botões
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(450);
    const lCard = await boxOf(page.locator('.ew-hud-card'));
    const lActs = await boxOf(page.locator('.ew-hud-actions'));
    const lVeh = await boxOf(vehHud);
    const lMap = await boxOf(page.locator('.ew-minimap'));
    const lLeft = await boxOf(page.locator('.ew-touch-left'));
    const lRight = await boxOf(page.locator('.ew-touch-right'));
    expect(overlaps(lVeh, lCard, 2)).toBe(false);
    expect(overlaps(lVeh, lActs, 2)).toBe(false);
    expect(overlaps(lVeh, lMap, 2)).toBe(false);
    expect(overlaps(lVeh, lLeft, 2)).toBe(false);
    expect(overlaps(lVeh, lRight, 2)).toBe(false);
    await shot(page, 'mobile-drive-landscape');
  });
});
