import { MISSIONS } from '@energia/missions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, loginAs, makeEnv, registerPlayer, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.close();
});

describe('perfil', () => {
  it('GET devolve o perfil; PUT sanitiza a aparência e nunca remove EPI obrigatório', async () => {
    const { client, id } = await registerPlayer(env.app, 'perfil');
    const get = await client.get('/api/profile');
    expect(get.status).toBe(200);
    expect(get.body).toMatchObject({ id, nickname: 'jogador_perfil', track: null });

    const put = await client.put('/api/profile', {
      track: 'LINHA_VIVA',
      appearance: { skin: 3, helmet: 99, teamBadge: 'não-é-cor', tool: 'espada', ppe: { helmet: false, boots: false, gloves: false } },
    });
    expect(put.status).toBe(200);
    expect(put.body.track).toBe('LINHA_VIVA');
    expect(put.body.appearance.skin).toBe(3);
    expect(put.body.appearance.helmet).toBe(1); // índice inválido volta ao padrão
    expect(put.body.appearance.teamBadge).toBe('#F2B705');
    expect(put.body.appearance.tool).toBe('prancheta');
    expect(put.body.appearance.ppe).toMatchObject({ helmet: true, boots: true, gloves: false });

    // Persistiu.
    expect((await client.get('/api/profile')).body.appearance.skin).toBe(3);
    // Remover a trilha.
    expect((await client.put('/api/profile', { track: null })).body.track).toBeNull();
  });

  it('escolhe e troca de setor sem perder progresso', async () => {
    const { client } = await registerPlayer(env.app, 'setor');
    const first = await client.put('/api/profile', { sector: 'ELETRICISTA' });
    expect(first.status).toBe(200);
    expect(first.body.sector).toBe('ELETRICISTA');
    expect(typeof first.body.characterCreatedAt).toBe('string');
    const created = first.body.characterCreatedAt;
    const changed = await client.put('/api/profile', { sector: 'SEGURANCA_TRABALHO' });
    expect(changed.body.sector).toBe('SEGURANCA_TRABALHO');
    expect(changed.body.characterCreatedAt).toBe(created);
    expect((await client.put('/api/profile', { sector: 'INVALIDO' })).status).toBe(400);
  });

  it('troca de apelido valida regras e unicidade', async () => {
    const a = await registerPlayer(env.app, 'nick_a');
    await registerPlayer(env.app, 'nick_b');
    expect((await a.client.put('/api/profile', { nickname: 'x' })).status).toBe(400);
    expect((await a.client.put('/api/profile', { nickname: 'JOGADOR_NICK_B' })).status).toBe(409);
    const ok = await a.client.put('/api/profile', { nickname: 'Novo Apelido' });
    expect(ok.status).toBe(200);
    expect(ok.body.nickname).toBe('Novo Apelido');
    // Mesmo apelido com outra caixa (o próprio) é aceito.
    expect((await a.client.put('/api/profile', { nickname: 'novo apelido' })).status).toBe(200);
  });

  it('exige autenticação', async () => {
    const anon = new Client(env.app);
    expect((await anon.get('/api/profile')).status).toBe(401);
    expect((await anon.put('/api/profile', {})).status).toBe(401);
  });
});

describe('progresso e kit do almoxarifado', () => {
  it('progresso inicial tem nível 1, inventário inicial e levelInfo', async () => {
    const { client } = await registerPlayer(env.app, 'prog');
    const r = await client.get('/api/progress');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ xp: 0, level: 1, coins: 0, unlocks: [], upgrades: {}, levelInfo: { level: 1, current: 0 } });
    expect(r.body.inventory.map((i: any) => i.itemId).sort()).toEqual(['cracha', 'prancheta']);
    expect(Array.isArray(r.body.recommendations)).toBe(true);
  });

  it('claim-kit entrega o ALMOX_KIT uma única vez (409 depois)', async () => {
    const { client } = await registerPlayer(env.app, 'kit');
    const first = await client.post('/api/inventory/claim-kit');
    expect(first.status).toBe(200);
    expect(first.body.granted.map((i: any) => i.itemId)).toEqual(['radio', 'lanterna', 'kit_sinalizacao', 'luvas', 'oculos']);
    const items = first.body.progress.inventory.map((i: any) => i.itemId);
    expect(items).toEqual(expect.arrayContaining(['radio', 'luvas', 'cracha']));
    const second = await client.post('/api/inventory/claim-kit');
    expect(second.status).toBe(409);
    const inv = (await client.get('/api/progress')).body.inventory;
    expect(inv.filter((i: any) => i.itemId === 'radio')).toEqual([{ itemId: 'radio', qty: 1 }]);
  });

  it('claim-kit concorrente entrega no máximo uma vez', async () => {
    const { client } = await registerPlayer(env.app, 'kitrace');
    const results = await Promise.all([client.post('/api/inventory/claim-kit'), client.post('/api/inventory/claim-kit'), client.post('/api/inventory/claim-kit')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  });
});

describe('biblioteca (leitura)', () => {
  it('categorias, estruturas e listagem de publicados', async () => {
    const c = await loginAs(env.app, 'colaborador@energia.demo');
    const cats = await c.get('/api/library/categories');
    expect(cats.status).toBe(200);
    expect(cats.body).toHaveLength(13);
    expect(cats.body[0]).toEqual({ id: 'redes', label: 'Redes elétricas' });

    const structures = await c.get('/api/library/structures');
    expect(structures.status).toBe(200);
    expect(structures.body.length).toBeGreaterThan(0);

    const docs = await c.get('/api/library/docs');
    expect(docs.status).toBe(200);
    expect(docs.body.length).toBeGreaterThan(5);
    expect(docs.body.every((d: any) => d.status === 'PUBLICADO')).toBe(true);
    expect(docs.body[0]).not.toHaveProperty('body');
    expect(docs.body[0]).toHaveProperty('attachmentCount', 0);
  });

  it('busca textual e filtro por categoria', async () => {
    const c = await loginAs(env.app, 'colaborador@energia.demo');
    const all = (await c.get('/api/library/docs')).body;
    const found = await c.get('/api/library/docs?q=isolador');
    expect(found.body.length).toBeGreaterThan(0);
    expect(found.body.length).toBeLessThan(all.length);
    const cat = await c.get('/api/library/docs?category=seguranca');
    expect(cat.body.length).toBeGreaterThan(0);
    expect(cat.body.every((d: any) => d.category === 'seguranca')).toBe(true);
    expect((await c.get('/api/library/docs?category=inexistente')).status).toBe(400);
    expect((await c.get('/api/library/docs?q=zzzzqqqq')).body).toEqual([]);
  });

  it('jogador não lista nem lê não publicados (all=1 → 403; GET por id → 404) e não vê histórico editorial', async () => {
    const c = await loginAs(env.app, 'colaborador@energia.demo');
    expect((await c.get('/api/library/docs?all=1')).status).toBe(403);
    await env.db.query(`UPDATE docs SET status = 'RASCUNHO', data = jsonb_set(data, '{status}', '"RASCUNHO"') WHERE id = 'doc-seg-epi'`);
    try {
      expect((await c.get('/api/library/docs/doc-seg-epi')).status).toBe(404);
      expect((await c.post('/api/library/docs/doc-seg-epi/read')).status).toBe(404);
      const staff = await loginAs(env.app, 'instrutor@energia.demo');
      expect((await staff.get('/api/library/docs/doc-seg-epi')).status).toBe(200);
    } finally {
      await env.db.query(`UPDATE docs SET status = 'PUBLICADO', data = jsonb_set(data, '{status}', '"PUBLICADO"') WHERE id = 'doc-seg-epi'`);
    }
    const doc = await c.get('/api/library/docs/doc-seg-epi');
    expect(doc.status).toBe(200);
    expect(doc.body.history).toEqual([]);
    expect(doc.body.versions).toEqual([]);
    expect(doc.body.body).toContain('CONTEÚDO DEMONSTRATIVO');
  });

  it('read registra a consulta, atualiza o progresso e o servidor é idempotente', async () => {
    const { client } = await registerPlayer(env.app, 'leitor');
    const r1 = await client.post('/api/library/docs/doc-seg-epi/read');
    expect(r1.status).toBe(200);
    expect(r1.body.progress.consultedDocs).toEqual(['doc-seg-epi']);
    const r2 = await client.post('/api/library/docs/doc-seg-epi/read');
    expect(r2.body.progress.consultedDocs).toEqual(['doc-seg-epi']);
    const reads = await env.db.query<{ read_count: number }>(`SELECT read_count FROM doc_reads WHERE doc_id = 'doc-seg-epi' AND user_id = (SELECT id FROM users WHERE email = 'jogadorleitor@teste.invalid')`);
    expect(reads.rows[0]!.read_count).toBe(2);
    expect((await client.post('/api/library/docs/nao-existe/read')).status).toBe(404);
  });
});

describe('seed', () => {
  it('é idempotente: executar de novo não duplica nada nem altera edições', async () => {
    const { seedDatabase } = await import('../src/seed');
    await env.db.query(`UPDATE missions SET data = jsonb_set(data, '{name}', '"Nome editado"') WHERE id = 'm01-boas-vindas'`);
    const counts = async () =>
      (await env.db.query<{ t: string; n: number }>(
        `SELECT 'users' AS t, count(*)::int AS n FROM users UNION ALL SELECT 'teams', count(*)::int FROM teams
         UNION ALL SELECT 'missions', count(*)::int FROM missions UNION ALL SELECT 'docs', count(*)::int FROM docs`,
      )).rows;
    const before = await counts();
    const report = await seedDatabase(env.db, env.config);
    expect(report).toMatchObject({ teams: 0, users: 0, missions: 0, docs: 0 });
    expect(await counts()).toEqual(before);
    const m = await env.db.query<{ name: string }>(`SELECT data->>'name' AS name FROM missions WHERE id = 'm01-boas-vindas'`);
    expect(m.rows[0]!.name).toBe('Nome editado');
    expect(before.find((r) => r.t === 'teams')!.n).toBe(3);
    expect(before.find((r) => r.t === 'missions')!.n).toBe(MISSIONS.length);
  });
});
