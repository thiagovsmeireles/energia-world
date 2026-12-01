import { expect, test, type Page } from '@playwright/test';
import { events, openWorld, shot, state } from './helpers';

type Api = { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void; lockInput(r: string): void; unlockInput(r: string): void; playAnim(a: string): void; say(w: string, t: string): void; remote: { add(p: unknown): void; list(): unknown[] } } } } };

const teleport = (page: Page, x: number, y: number) => page.evaluate(([px, py]) => (window as unknown as Api).__ENERGIA__.api.getWorld().teleport({ x: px!, y: py! }), [x, y]);

async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(120);
}

test.describe('mundo da Vila (sandbox DEV)', () => {
  test('abre, renderiza o canvas e expõe o estado', async ({ page }) => {
    await openWorld(page);
    const s = await state(page);
    expect(s.region).toBe('vila');
    expect(s.npcs.map((n) => n.id).sort()).toEqual(['almoxarife', 'instrutor', 'motorista', 'supervisor', 'tst']);
    expect(await page.locator('#game canvas').count()).toBe(1);
    const box = await page.locator('#game canvas').boundingBox();
    expect(box!.width).toBeGreaterThan(800);
    expect((page as unknown as { __errors: string[] }).__errors).toEqual([]);
  });

  test('move em 4 direções, câmera acompanha e há eventos de movimento', async ({ page }) => {
    await openWorld(page);
    await teleport(page, 27 * 32 + 16, 36 * 32);
    await page.waitForTimeout(250);
    const a = await state(page);
    await hold(page, 'ArrowRight', 700);
    const b = await state(page);
    expect(b.player.x).toBeGreaterThan(a.player.x + 10);
    expect(b.player.dir).toBe('right');
    expect(b.camera.scrollX).toBeGreaterThanOrEqual(0);
    await hold(page, 'ArrowDown', 500);
    const c = await state(page);
    expect(c.player.y).toBeGreaterThan(b.player.y + 5);
    expect(c.player.dir).toBe('down');
    await hold(page, 'KeyA', 400);
    await hold(page, 'KeyW', 300);
    const d = await state(page);
    expect(d.player.x).toBeLessThan(c.player.x);
    expect(d.player.y).toBeLessThan(c.player.y);
    // a câmera mantém o jogador dentro da tela
    const cam = d.camera;
    const sx = (d.player.x - cam.scrollX - cam.width / 2) * cam.zoom + cam.width / 2 + (cam.width / 2) * 0;
    expect(sx).toBeGreaterThan(0);
    expect(sx).toBeLessThan(cam.width);
    await shot(page, 'p0-movimento');
  });

  test('não atravessa prédio nem árvore de borda', async ({ page }) => {
    await openWorld(page);
    // Biblioteca Técnica: tiles (47,3) 7x6 → base em y = 288; porta no centro
    const doorX = (47 + 3) * 32 + 16;
    await teleport(page, doorX, 312);
    await page.waitForTimeout(200);
    await hold(page, 'ArrowUp', 1500);
    const s = await state(page);
    expect(s.player.y).toBeGreaterThanOrEqual(288 + 7);
    // borda oeste (árvores): o jogador não passa de x=64
    await teleport(page, 100, 636);
    await hold(page, 'ArrowLeft', 1500);
    const w = await state(page);
    expect(w.player.x).toBeGreaterThanOrEqual(64);
  });

  test('E sobre a Instrutora Ana emite interact:npc e o alvo aparece', async ({ page }) => {
    await openWorld(page);
    await teleport(page, 41 * 32 + 16, 11 * 32 + 28 + 30);
    await page.waitForTimeout(300);
    const s = await state(page);
    expect(s.target).toMatchObject({ kind: 'npc', id: 'instrutor' });
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    const ev = await events(page);
    expect(ev.find((e) => e.name === 'interact:npc')?.payload).toMatchObject({ npcId: 'instrutor', name: 'Instrutora Ana' });
    await shot(page, 'p0-npc-bolha');
  });

  test('E na porta da Biblioteca entra no interior jogável, move, colide e sai com Esc', async ({ page }) => {
    await openWorld(page);
    await teleport(page, (47 + 3) * 32 + 16, 9 * 32 + 14);
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { target: { kind: string; id: string } | null } } }).__ENERGIA__.state().target?.id === 'biblioteca');
    expect((await state(page)).target).toMatchObject({ kind: 'building', id: 'biblioteca' });
    expect((await state(page)).inputLocked).toBe(false);
    await page.locator('#game canvas').click({ position: { x: 640, y: 360 } });
    await page.keyboard.press('e');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string; interior?: { id: string } | null } } }).__ENERGIA__.state().scene === 'interior', null, { timeout: 10_000 });
    await page.waitForTimeout(450);
    const enterState = await state(page);
    expect(enterState.interior).toMatchObject({ id: 'biblioteca', kind: 'biblioteca' });
    expect(enterState.inputLocked).toBe(false);
    await expect(page.getByRole('heading', { name: 'Biblioteca Técnica' })).toBeVisible();
    const ev = await events(page);
    expect(ev.find((e) => e.name === 'interact:object')?.payload).toMatchObject({ name: 'biblioteca', action: 'biblioteca', kind: 'building' });
    expect(ev.some((e) => e.name === 'interior:enter')).toBe(true);

    // Anda livremente dentro da Biblioteca
    await page.keyboard.down('ArrowUp');
    try {
      await page.waitForFunction(
        (startY) => ((window as unknown as { __ENERGIA__: { state(): { player: { y: number } } } }).__ENERGIA__.state().player.y) < startY - 40,
        enterState.player.y,
        { timeout: 10_000 },
      );
    } finally {
      await page.keyboard.up('ArrowUp');
    }
    const movedUp = await state(page);
    expect(movedUp.player.y).toBeLessThan(enterState.player.y - 25);
    await shot(page, 'interior-biblioteca');

    // Colisão na parede norte impede sair do quarto
    await hold(page, 'ArrowUp', 1600);
    const atWall = await state(page);
    expect(atWall.player.y).toBeGreaterThanOrEqual(64);

    // Sai com Escape e volta à Vila Energia em frente à porta
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string } } }).__ENERGIA__.state().scene === 'world', null, { timeout: 10_000 });
    await page.waitForTimeout(300);
    const back = await state(page);
    expect(back.region).toBe('vila');
    expect(back.interior).toBeNull();
    expect(back.player.y).toBeGreaterThan(9 * 32);
  });

  test('E entra no Centro de Treinamento, interage dentro e sai andando pelo tapete da porta', async ({ page }) => {
    await openWorld(page);
    // Centro de Treinamento: tiles (37,3) 8x6 -> porta em x = 41*32 + 16, y = 9*32
    await teleport(page, 41 * 32 + 16, 9 * 32 + 14);
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { target: { kind: string; id: string } | null } } }).__ENERGIA__.state().target?.id === 'treinamento');
    await page.locator('#game canvas').click({ position: { x: 640, y: 360 } });
    await page.keyboard.press('e');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string } } }).__ENERGIA__.state().scene === 'interior', null, { timeout: 10_000 });
    await page.waitForTimeout(550);

    await expect(page.getByRole('heading', { name: 'Centro de Treinamento' })).toBeVisible();
    await hold(page, 'ArrowUp', 1200);
    await shot(page, 'interior-treinamento');

    // Aproxima da Mesa da Instrutora e interage com E
    await page.evaluate(() => (window as unknown as Api).__ENERGIA__.api.getWorld().teleport({ x: 8 * 32, y: 4 * 32 + 18 }));
    await hold(page, 'ArrowUp', 80);
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { target: { kind: string; id: string } | null } } }).__ENERGIA__.state().target?.kind === 'object');
    await page.keyboard.press('e');
    await page.waitForTimeout(200);
    const ev = await events(page);
    expect(ev.some((e) => e.name === 'interact:object' && (e.payload as { name: string }).name === 'mesa_instrutora')).toBe(true);

    // Anda até o tapete de saída para sair automaticamente
    await page.evaluate(() => (window as unknown as Api).__ENERGIA__.api.getWorld().teleport({ x: 8 * 32, y: 11 * 32 - 20 }));
    await page.keyboard.down('ArrowDown');
    try {
      await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string } } }).__ENERGIA__.state().scene === 'world', null, { timeout: 10_000 });
    } finally {
      await page.keyboard.up('ArrowDown');
    }
    await page.waitForTimeout(300);
    expect((await state(page)).region).toBe('vila');
  });

  test('E abre uma residência sem action configurada e permite sair pelo botão', async ({ page }) => {
    await openWorld(page, '&region=rede&spawn=oeste');
    const doorX = 26 * 32 + 16; // Residência 1 em @energia/game-core/src/regions.ts
    await teleport(page, doorX, 28 * 32 + 22);
    await hold(page, 'ArrowUp', 120);
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { target: { kind: string; id: string } | null } } }).__ENERGIA__.state().target?.id === 'casa1');
    await page.locator('#game canvas').click({ position: { x: 640, y: 360 } });
    await page.keyboard.press('e');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string } } }).__ENERGIA__.state().scene === 'interior', null, { timeout: 10_000 });
    await page.waitForTimeout(350);
    await expect(page.getByRole('heading', { name: 'Residência 1' })).toBeVisible();
    await hold(page, 'ArrowUp', 260);
    await shot(page, 'interior-casa');
    const ev = await events(page);
    expect(ev.find((e) => e.name === 'interact:object')?.payload).toMatchObject({ name: 'casa1', action: 'casa', kind: 'building' });
    await page.getByRole('button', { name: 'Sair do interior e voltar ao mapa' }).click();
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { scene: string } } }).__ENERGIA__.state().scene === 'world', null, { timeout: 10_000 });
    await page.waitForTimeout(300);
    expect((await state(page)).region).toBe('rede');
  });

  test('POIs emitem entrada e saída', async ({ page }) => {
    await openWorld(page);
    await teleport(page, 22 * 32, 14 * 32); // Central de Missões
    await page.waitForTimeout(300);
    let ev = await events(page);
    expect(ev.some((e) => e.name === 'poi:enter' && (e.payload as { name: string }).name === 'central_missoes')).toBe(true);
    await teleport(page, 30 * 32, 19 * 32);
    await page.waitForTimeout(300);
    ev = await events(page);
    expect(ev.some((e) => e.name === 'poi:exit' && (e.payload as { name: string }).name === 'central_missoes')).toBe(true);
  });

  test('entrada bloqueada (painel aberto) impede o movimento e libera depois', async ({ page }) => {
    await openWorld(page);
    await teleport(page, 27 * 32 + 16, 36 * 32);
    await page.waitForTimeout(250);
    await page.evaluate(() => (window as unknown as Api).__ENERGIA__.api.getWorld().lockInput('painel'));
    const a = await state(page);
    await hold(page, 'ArrowRight', 500);
    const b = await state(page);
    expect(Math.abs(b.player.x - a.player.x)).toBeLessThan(2);
    await page.evaluate(() => (window as unknown as Api).__ENERGIA__.api.getWorld().unlockInput('painel'));
    await hold(page, 'ArrowLeft', 500);
    const c = await state(page);
    expect(c.player.dir).toBe('left');
  });

  test('portal leste leva à Rede de Distribuição com o spawn correto', async ({ page }) => {
    await openWorld(page);
    await teleport(page, 55 * 32 + 16, 20 * 32);
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { region: string } } }).__ENERGIA__.state().region === 'rede', null, { timeout: 15_000 });
    await page.waitForTimeout(600);
    const s = await state(page);
    expect(s.region).toBe('rede');
    expect(s.player.x).toBeLessThan(8 * 32); // spawn "oeste"
    const ev = await events(page);
    expect(ev.some((e) => e.name === 'portal:use')).toBe(true);
    expect(ev.filter((e) => e.name === 'region:changed').length).toBeGreaterThanOrEqual(2);
  });

  test('API do mundo: animações, fala e jogadores remotos', async ({ page }) => {
    await openWorld(page);
    await page.evaluate(() => {
      const w = (window as unknown as Api).__ENERGIA__.api.getWorld();
      w.playAnim('celebrate');
      w.say('player', 'Missão cumprida!');
      w.remote.add({ id: 'r1', nickname: 'Colega', appearance: {}, x: 220, y: 640 });
    });
    await page.waitForTimeout(500);
    const n = await page.evaluate(() => (window as unknown as Api).__ENERGIA__.api.getWorld().remote.list().length);
    expect(n).toBe(1);
    await shot(page, 'p0-api-remoto');
  });

  test('controles de toque aparecem em tela de celular e joystick move o personagem', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorld(page);
    const controls = page.locator('.ew-touch-controls');
    await expect(controls).toBeVisible();
    await expect(controls.getByRole('button', { name: 'Mover para cima' })).toBeVisible();
    await expect(controls.locator('.ew-touch-action').last()).toBeVisible();
    const before = await state(page);
    const pad = page.locator('.ew-touch-pad');
    const box = (await pad.boundingBox())!;
    const hitClass = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.className ?? '', [box.x + box.width / 2, box.y + box.height / 2]);
    expect(String(hitClass)).toContain('ew-touch-pad');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 42, box.y + box.height / 2, { steps: 4 });
    await page.waitForTimeout(450);
    await page.mouse.up();
    const after = await state(page);
    expect(after.player.x).toBeGreaterThan(before.player.x + 10);
    expect(after.player.dir).toBe('right');
  });

  test('entra em veículo na garagem, acelera, esterça em 360°, engata ré e exibe HUD', async ({ page }) => {
    await openWorld(page);
    await teleport(page, 31 * 32 - 8, 33 * 32 + 16);
    await hold(page, 'ArrowRight', 200);
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { target: { kind: string; id: string } | null } } }).__ENERGIA__.state().target?.id === 'caminhonete', null, { timeout: 10_000 });
    await shot(page, 'vila-garagem-frota');

    await page.locator('#game canvas').focus();
    await page.keyboard.press('e');
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { player: { vehicleId: string | null } } } }).__ENERGIA__.state().player.vehicleId === 'caminhonete');

    const hud = page.getByRole('region', { name: 'Painel do veículo' });
    await expect(hud).toBeVisible();
    await expect(hud).toContainText('Caminhonete Operacional');

    const start = await state(page);
    const startAngle = start.player.vehicleTelemetry?.angle ?? 0;

    // Acelera e esterça suavemente (rotação 360° + deslocamento)
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('ArrowRight');
    try {
      await page.waitForFunction(
        ({ sx, sy, ang }) => {
          const st = (window as unknown as { __ENERGIA__: { state(): { player: { x: number; y: number; vehicleTelemetry?: { kmh: number; angle: number } | null } } } }).__ENERGIA__.state();
          const t = st.player.vehicleTelemetry;
          const dist = Math.hypot(st.player.x - sx, st.player.y - sy);
          return !!t && t.kmh >= 8 && dist > 25 && Math.abs(t.angle - ang) > 0.15;
        },
        { sx: start.player.x, sy: start.player.y, ang: startAngle },
        { timeout: 10_000 },
      );
    } finally {
      await page.keyboard.up('ArrowRight');
      await page.keyboard.up('ArrowUp');
    }
    await shot(page, 'veiculo-dirigindo');

    const moved = await state(page);
    expect(Math.hypot(moved.player.x - start.player.x, moved.player.y - start.player.y)).toBeGreaterThan(20);
    expect(moved.player.vehicleTelemetry?.angle).not.toBeCloseTo(startAngle, 1);

    // Freia e engata marcha ré (R)
    await page.keyboard.down('ArrowDown');
    try {
      await page.waitForFunction(
        () => (window as unknown as { __ENERGIA__: { state(): { player: { vehicleTelemetry?: { gear: string; reversing: boolean } | null } } } }).__ENERGIA__.state().player.vehicleTelemetry?.gear === 'R',
        null,
        { timeout: 10_000 },
      );
    } finally {
      await page.keyboard.up('ArrowDown');
    }

    await page.waitForTimeout(150);
    await page.locator('#game canvas').focus();
    await page.keyboard.press('h', { delay: 50 });
    await page.waitForTimeout(100);
    await page.keyboard.press('e', { delay: 60 });
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__: { state(): { player: { vehicleId: string | null } } } }).__ENERGIA__.state().player.vehicleId === null, null, { timeout: 15_000 });
    await expect(hud).toBeHidden();
    const ev = await events(page);
    expect(ev.some((e) => e.name === 'vehicle:enter')).toBe(true);
    expect(ev.some((e) => e.name === 'vehicle:exit')).toBe(true);
    const non404 = (page as unknown as { __errors: string[] }).__errors.filter((e) => !e.includes('404'));
    expect(non404).toEqual([]);
  });

  test('pátio do Campo Operacional exibe frota expandida na chuva', async ({ page }) => {
    await openWorld(page, '&region=campo&spawn=norte');
    await teleport(page, 40 * 32, 10 * 32);
    await page.waitForTimeout(450);
    await shot(page, 'campo-frota');
  });
});
