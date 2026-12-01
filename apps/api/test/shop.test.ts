import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, makeEnv, registerPlayer, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.close();
});

/** Credita moedas diretamente no banco (não existe endpoint de cliente para isso). */
async function grantCoins(userId: string, coins: number) {
  await env.db.query(`UPDATE progress SET data = jsonb_set(data, '{coins}', $2::jsonb) WHERE user_id = $1`, [userId, String(coins)]);
}

describe('loja', () => {
  it('lista o catálogo com saldo, posse e bloqueio por setor', async () => {
    const { client } = await registerPlayer(env.app, 'loja_lista');
    const r = await client.get('/api/shop');
    expect(r.status).toBe(200);
    expect(r.body.coins).toBe(0);
    expect(r.body.items.length).toBeGreaterThanOrEqual(12);
    const botas = r.body.items.find((i: any) => i.id === 'upgrade-botas');
    expect(botas).toMatchObject({ category: 'upgrade', level: 0, owned: false, affordable: false, locked: false, maxLevel: 3 });
    const uniformeSeg = r.body.items.find((i: any) => i.id === 'visual-uniforme-seguranca');
    expect(uniformeSeg.locked).toBe(true);
    expect(uniformeSeg.lockReason).toContain('Segurança');
    expect((await new Client(env.app).get('/api/shop')).status).toBe(401);
  });

  it('compra upgrade descontando moedas e subindo de nível', async () => {
    const { client, id } = await registerPlayer(env.app, 'loja_upgrade');
    await grantCoins(id, 500);
    const first = await client.post('/api/shop/purchase', { itemId: 'upgrade-botas' });
    expect(first.status).toBe(200);
    expect(first.body.progress.coins).toBe(350);
    const item = first.body.progress.upgrades['upgrade-botas'];
    expect(item).toBe(1);
    const second = await client.post('/api/shop/purchase', { itemId: 'upgrade-botas' });
    expect(second.status).toBe(200);
    expect(second.body.progress.coins).toBe(110);
    expect(second.body.progress.upgrades['upgrade-botas']).toBe(2);
    // Próximo nível custa 330 e o saldo é 110.
    expect((await client.post('/api/shop/purchase', { itemId: 'upgrade-botas' })).status).toBe(409);
    expect((await client.get('/api/progress')).body.coins).toBe(110);
  });

  it('bloqueia item de outro setor e libera após trocar de função', async () => {
    const { client, id } = await registerPlayer(env.app, 'loja_setor');
    await grantCoins(id, 500);
    expect((await client.post('/api/shop/purchase', { itemId: 'visual-uniforme-seguranca' })).status).toBe(422);
    await client.put('/api/profile', { sector: 'SEGURANCA_TRABALHO' });
    const ok = await client.post('/api/shop/purchase', { itemId: 'visual-uniforme-seguranca' });
    expect(ok.status).toBe(200);
    expect(ok.body.progress.unlocks).toContain('item:visual-uniforme-seguranca');
  });

  it('recusa item inexistente e compra repetida de posse única', async () => {
    const { client, id } = await registerPlayer(env.app, 'loja_posse');
    await grantCoins(id, 1000);
    expect((await client.post('/api/shop/purchase', { itemId: 'nao-existe' })).status).toBe(422);
    expect((await client.post('/api/shop/purchase', { itemId: 'veiculo-moto' })).status).toBe(200);
    expect((await client.post('/api/shop/purchase', { itemId: 'veiculo-moto' })).status).toBe(409);
    const progress = (await client.get('/api/progress')).body;
    expect(progress.unlocks).toContain('vehicle:veiculo-moto');
    expect(progress.coins).toBe(750);
  });

  it('duas compras concorrentes não deixam o saldo negativo', async () => {
    const { client, id } = await registerPlayer(env.app, 'loja_race');
    await grantCoins(id, 130);
    const results = await Promise.all([
      client.post('/api/shop/purchase', { itemId: 'upgrade-luvas' }),
      client.post('/api/shop/purchase', { itemId: 'upgrade-luvas' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const progress = (await client.get('/api/progress')).body;
    expect(progress.coins).toBe(10);
    expect(progress.upgrades['upgrade-luvas']).toBe(1);
  });
});
