import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runRetention } from '../src/jobs/retention';
import { Client, PASSWORD, loginAs, makeEnv, registerPlayer, type TestEnv } from './helpers';

let env: TestEnv;
let admin: Client;
beforeAll(async () => {
  env = await makeEnv();
  admin = await loginAs(env.app, 'admin@energia.demo');
});
afterAll(async () => {
  await env.close();
});

const KEY = () => ({ 'x-internal-key': env.config.internalApiKey });

describe('social: amigos', () => {
  it('pedido por apelido, aceite, listagem nos dois lados e remoção', async () => {
    const a = await registerPlayer(env.app, 'amigo_a');
    const b = await registerPlayer(env.app, 'amigo_b');
    expect((await a.client.post('/api/friends', { nickname: 'jogador_inexistente' })).status).toBe(404);
    expect((await a.client.post('/api/friends', { nickname: 'jogador_amigo_a' })).status).toBe(422); // a si mesmo

    const req = await a.client.post('/api/friends', { nickname: 'JOGADOR_AMIGO_B' });
    expect(req.status).toBe(201);
    expect(req.body).toMatchObject({ userId: b.id, nickname: 'jogador_amigo_b', status: 'PENDENTE_ENVIADO' });
    expect((await a.client.post('/api/friends', { nickname: 'jogador_amigo_b' })).status).toBe(409);
    expect((await b.client.get('/api/friends')).body).toEqual([expect.objectContaining({ userId: a.id, status: 'PENDENTE_RECEBIDO' })]);
    // Quem enviou não pode aceitar o próprio pedido.
    expect((await a.client.post(`/api/friends/${b.id}/accept`)).status).toBe(404);
    const accepted = await b.client.post(`/api/friends/${a.id}/accept`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.status).toBe('ACEITO');
    expect((await a.client.get('/api/friends')).body[0].status).toBe('ACEITO');
    expect((await b.client.post('/api/friends', { nickname: 'jogador_amigo_a' })).status).toBe(409);

    expect((await a.client.del(`/api/friends/${b.id}`)).body).toEqual({ ok: true });
    expect((await a.client.del(`/api/friends/${b.id}`)).status).toBe(404);
    expect((await b.client.get('/api/friends')).body).toEqual([]);
  });

  it('pedidos cruzados viram amizade aceita; recusar remove o pedido', async () => {
    const a = await registerPlayer(env.app, 'cruz_a');
    const b = await registerPlayer(env.app, 'cruz_b');
    const c = await registerPlayer(env.app, 'cruz_c');
    await a.client.post('/api/friends', { nickname: 'jogador_cruz_b' });
    const cross = await b.client.post('/api/friends', { nickname: 'jogador_cruz_a' });
    expect(cross.body.status).toBe('ACEITO');
    await c.client.post('/api/friends', { nickname: 'jogador_cruz_a' });
    expect((await a.client.del(`/api/friends/${c.id}`)).body).toEqual({ ok: true }); // recusa
    expect((await c.client.get('/api/friends')).body).toEqual([]);
  });
});

describe('social: bloqueios e denúncias', () => {
  it('bloquear desfaz amizade, impede novo pedido, aparece no status interno e pode ser desfeito', async () => {
    const a = await registerPlayer(env.app, 'blq_a');
    const b = await registerPlayer(env.app, 'blq_b');
    await a.client.post('/api/friends', { nickname: 'jogador_blq_b' });
    await b.client.post(`/api/friends/${a.id}/accept`);

    expect((await a.client.post('/api/blocks', { userId: a.id })).status).toBe(422);
    expect((await a.client.post('/api/blocks', { userId: 'nao-uuid' })).status).toBe(400);
    expect((await a.client.post('/api/blocks', { userId: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
    const blk = await a.client.post('/api/blocks', { userId: b.id });
    expect(blk.status).toBe(201);
    expect(blk.body).toEqual({ userId: b.id, nickname: 'jogador_blq_b' });
    expect((await a.client.get('/api/blocks')).body).toEqual([{ userId: b.id, nickname: 'jogador_blq_b' }]);
    expect((await a.client.get('/api/friends')).body).toEqual([]);
    expect((await b.client.post('/api/friends', { nickname: 'jogador_blq_a' })).status).toBe(422); // bloqueado pelo outro lado
    const st = await new Client(env.app).get(`/api/internal/users/${a.id}/moderation`, KEY());
    expect(st.body.blocked).toEqual([b.id]);

    expect((await a.client.del(`/api/blocks/${b.id}`)).body).toEqual({ ok: true });
    expect((await a.client.del(`/api/blocks/${b.id}`)).status).toBe(404);
    expect((await a.client.get('/api/blocks')).body).toEqual([]);
  });

  it('denúncia de jogador valida entrada e não permite denunciar a si mesmo', async () => {
    const a = await registerPlayer(env.app, 'den_a');
    const b = await registerPlayer(env.app, 'den_b');
    expect((await a.client.post('/api/reports', { targetUserId: a.id, reason: 'Teste de denúncia' })).status).toBe(422);
    expect((await a.client.post('/api/reports', { targetUserId: b.id, reason: 'x' })).status).toBe(400);
    expect((await a.client.post('/api/reports', { targetUserId: '00000000-0000-4000-8000-000000000000', reason: 'Motivo válido' })).status).toBe(404);
    const ok = await a.client.post('/api/reports', { targetUserId: b.id, reason: 'Comportamento inadequado' });
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ reporterId: a.id, targetId: b.id, status: 'ABERTA' });
    expect((await new Client(env.app).post('/api/reports', {})).status).toBe(401);
  });

  it('GET /teams lista equipes públicas com contagem de membros', async () => {
    const p = await registerPlayer(env.app, 'times');
    const teams = await p.client.get('/api/teams');
    expect(teams.status).toBe(200);
    expect(teams.body.map((t: any) => t.name)).toEqual(expect.arrayContaining(['Equipe Linha Viva (demo)', 'Equipe Linha Morta (demo)', 'Equipe Apoio (demo)']));
    expect(teams.body[0]).toEqual(expect.objectContaining({ id: expect.any(String), track: expect.any(String), badgeColor: expect.any(String), memberCount: expect.any(Number) }));
    expect(teams.body[0]).not.toHaveProperty('members');
  });
});

describe('rotas internas (multiplayer → API)', () => {
  it('exigem x-internal-key correta; chave ausente ou errada = 401', async () => {
    const anon = new Client(env.app);
    const p = await registerPlayer(env.app, 'interno');
    expect((await anon.get(`/api/internal/users/${p.id}/moderation`)).status).toBe(401);
    expect((await anon.get(`/api/internal/users/${p.id}/moderation`, { 'x-internal-key': 'errada' })).status).toBe(401);
    // Um JWT de usuário (até de admin) NÃO substitui a chave interna.
    expect((await admin.get(`/api/internal/users/${p.id}/moderation`)).status).toBe(401);
    expect((await anon.post('/api/internal/reports', {})).status).toBe(401);
    const ok = await anon.get(`/api/internal/users/${p.id}/moderation`, KEY());
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ userId: p.id, active: true, muted: false, mutedUntil: null, blocked: [] });
  });

  it('usuário desconhecido/inativo/anonimizado ⇒ active=false', async () => {
    const anon = new Client(env.app);
    expect((await anon.get('/api/internal/users/00000000-0000-4000-8000-000000000000/moderation', KEY())).body.active).toBe(false);
    expect((await anon.get('/api/internal/users/lixo/moderation', KEY())).body.active).toBe(false);
    const p = await registerPlayer(env.app, 'inativo_int');
    await env.db.query('UPDATE users SET active = false WHERE id = $1', [p.id]);
    expect((await anon.get(`/api/internal/users/${p.id}/moderation`, KEY())).body.active).toBe(false);
  });

  it('POST /internal/reports cria denúncia de chat com trecho capturado pelo servidor (máx. 240)', async () => {
    const a = await registerPlayer(env.app, 'chat_a');
    const b = await registerPlayer(env.app, 'chat_b');
    const body = { reporterId: a.id, targetUserId: b.id, messageId: 'msg-123', excerpt: 'z'.repeat(400), reason: 'Ofensa no chat da sala' };
    const r = await new Client(env.app).post('/api/internal/reports', body, KEY());
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ reporterId: a.id, targetId: b.id, messageId: 'msg-123', status: 'ABERTA' });
    expect(r.body.messageExcerpt).toHaveLength(240);
    const source = await env.db.query<{ source: string }>('SELECT source FROM reports WHERE id = $1', [r.body.id]);
    expect(source.rows[0]!.source).toBe('chat');
    expect((await new Client(env.app).post('/api/internal/reports', { ...body, targetUserId: a.id }, KEY())).status).toBe(422);
    expect((await new Client(env.app).post('/api/internal/reports', { ...body, targetUserId: '00000000-0000-4000-8000-000000000000' }, KEY())).status).toBe(422);
    expect((await new Client(env.app).post('/api/internal/reports', { reporterId: a.id }, KEY())).status).toBe(400);
  });
});

describe('privacidade (LGPD)', () => {
  it('export do titular traz seus dados e nada de terceiros', async () => {
    const a = await registerPlayer(env.app, 'exp_a');
    const b = await registerPlayer(env.app, 'exp_b');
    await a.client.post('/api/friends', { nickname: 'jogador_exp_b' });
    await a.client.post('/api/blocks', { userId: b.id });
    await a.client.post('/api/reports', { targetUserId: b.id, reason: 'Motivo da denúncia de teste' });
    await a.client.post('/api/library/docs/doc-seg-epi/read');
    const r = await a.client.get('/api/privacy/me/export');
    expect(r.status).toBe(200);
    expect(Date.parse(r.body.exportedAt)).toBeLessThanOrEqual(Date.now());
    expect(r.body.user).toMatchObject({ id: a.id, email: a.email });
    expect(r.body.profile.nickname).toBe('jogador_exp_a');
    expect(r.body.progress.consultedDocs).toEqual(['doc-seg-epi']);
    expect(r.body.blocks).toEqual([{ userId: b.id, nickname: 'jogador_exp_b' }]);
    expect(r.body.reportsMade).toHaveLength(1);
    expect(JSON.stringify(r.body)).not.toContain('password');
    expect(JSON.stringify(r.body)).not.toContain('$2'); // sem hash bcrypt
    expect((await new Client(env.app).get('/api/privacy/me/export')).status).toBe(401);
  });

  it('anonimização substitui dados pessoais, invalida o acesso, limpa vínculos e mantém agregados', async () => {
    const a = await registerPlayer(env.app, 'anon_a');
    const b = await registerPlayer(env.app, 'anon_b');
    // Gera dados: leitura, amizade, bloqueio, denúncia com trecho e uma missão concluída.
    await a.client.post('/api/library/docs/doc-seg-epi/read');
    await a.client.post('/api/friends', { nickname: 'jogador_anon_b' });
    await b.client.post(`/api/friends/${a.id}/accept`);
    await b.client.post('/api/blocks', { userId: a.id });
    await b.client.post('/api/reports', { targetUserId: a.id, reason: 'Teste de anonimização', excerpt: 'trecho com dado pessoal' });
    const run = (await a.client.post('/api/missions/m01-boas-vindas/runs')).body.runId;
    for (const step of [
      { type: 'advance' },
      { type: 'action', action: { kind: 'visit', target: 'almox' } },
      { type: 'action', action: { kind: 'visit', target: 'biblioteca' } },
      { type: 'action', action: { kind: 'talk', target: 'instrutor' } },
      { type: 'choose', choiceId: 'a' },
    ]) {
      await a.client.post(`/api/runs/${run}/steps`, step);
    }

    expect((await new Client(env.app).post(`/api/admin/users/${a.id}/anonymize`)).status).toBe(401);
    expect((await b.client.post(`/api/admin/users/${a.id}/anonymize`)).status).toBe(403);
    expect((await admin.post(`/api/admin/users/${a.id}/anonymize`)).body).toEqual({ ok: true });

    const row = (await env.db.query<{ name: string; email: string; nickname: string; active: boolean; anonymized_at: Date | null; team_id: string | null }>(
      'SELECT name, email, nickname, active, anonymized_at, team_id FROM users WHERE id = $1',
      [a.id],
    )).rows[0]!;
    expect(row.name).toMatch(/^Usuário anonimizado/);
    expect(row.email).toMatch(/^anon-.*@anonimizado\.invalid$/);
    expect(row.nickname).toMatch(/^anon-/);
    expect(row.active).toBe(false);
    expect(row.anonymized_at).not.toBeNull();
    expect(`${row.name}${row.email}${row.nickname}`).not.toMatch(/anon_a|exp|Jogador Teste/);

    // Acesso invalidado (token antigo e login).
    expect((await a.client.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(env.app).post('/api/auth/login', { email: a.email, password: PASSWORD })).status).toBe(401);
    expect((await new Client(env.app).post('/api/auth/login', { email: row.email, password: PASSWORD })).status).toBe(401);

    // Vínculos sociais e trechos removidos; o titular não aparece mais para os outros.
    expect((await b.client.get('/api/friends')).body).toEqual([]);
    expect((await env.db.query('SELECT 1 FROM blocks WHERE blocked_id = $1 OR blocker_id = $1', [a.id])).rows).toHaveLength(0);
    const rep = await env.db.query<{ message_excerpt: string | null }>('SELECT message_excerpt FROM reports WHERE target_id = $1', [a.id]);
    expect(rep.rows[0]!.message_excerpt).toBeNull();
    expect((await b.client.post('/api/friends', { nickname: row.nickname })).status).toBe(404);
    const internal = await new Client(env.app).get(`/api/internal/users/${a.id}/moderation`, KEY());
    expect(internal.body.active).toBe(false);

    // Agregados preservados: resultado e leitura continuam contando.
    expect((await env.db.query('SELECT 1 FROM mission_results WHERE user_id = $1', [a.id])).rows).toHaveLength(1);
    expect((await env.db.query('SELECT 1 FROM doc_reads WHERE user_id = $1', [a.id])).rows).toHaveLength(1);
    const dash = (await admin.get('/api/admin/dashboard')).body;
    expect(dash.missionsCompleted).toBeGreaterThanOrEqual(1);

    // Não aparece na listagem de indicadores individuais; auditoria registrada sem dado pessoal.
    expect((await admin.get('/api/admin/indicators/users')).body.some((u: any) => u.userId === a.id)).toBe(false);
    const audit = (await admin.get('/api/admin/audit?action=user.anonymize')).body;
    expect(audit[0]).toMatchObject({ action: 'user.anonymize', target: `user:${a.id}` });
    expect(JSON.stringify(audit)).not.toContain(a.email);
    // Idempotente e sem edição posterior.
    expect((await admin.post(`/api/admin/users/${a.id}/anonymize`)).body).toEqual({ ok: true });
    expect((await admin.patch(`/api/admin/users/${a.id}`, { name: 'Voltou' })).status).toBe(422);
  });
});

describe('retenção', () => {
  it('remove denúncias encerradas, auditoria e execuções antigas conforme Settings; preserva o recente', async () => {
    const a = await registerPlayer(env.app, 'ret_a');
    const b = await registerPlayer(env.app, 'ret_b');
    const mkReport = async (status: string, ageDays: number) => {
      const id = crypto.randomUUID();
      await env.db.query(
        `INSERT INTO reports (id, created_at, reporter_id, target_id, reason, source, status, resolved_at)
         VALUES ($1, now() - ($2 || ' days')::interval, $3, $4, 'motivo', 'jogador', $5, CASE WHEN $5 IN ('PROCEDENTE','IMPROCEDENTE') THEN now() - ($2 || ' days')::interval END)`,
        [id, String(ageDays), a.id, b.id, status],
      );
      return id;
    };
    const oldClosed = await mkReport('IMPROCEDENTE', 400);
    const oldOpen = await mkReport('ABERTA', 400);
    const recentClosed = await mkReport('PROCEDENTE', 5);

    await env.db.query(`INSERT INTO audit_log (id, created_at, actor_id, actor_role, action, target) VALUES ($1, now() - interval '800 days', 'x', 'ADMIN', 'teste.antigo', 't')`, [crypto.randomUUID()]);
    await env.db.query(`INSERT INTO audit_log (id, created_at, actor_id, actor_role, action, target) VALUES ($1, now() - interval '10 days', 'x', 'ADMIN', 'teste.recente', 't')`, [crypto.randomUUID()]);

    const staleRun = crypto.randomUUID();
    const freshRun = crypto.randomUUID();
    const snap = JSON.stringify({ id: 'm', nodes: {} });
    for (const [id, age] of [[staleRun, 90], [freshRun, 1]] as const) {
      await env.db.query(
        `INSERT INTO mission_runs (id, user_id, mission_id, mission_snapshot, run, status, started_at, updated_at) VALUES ($1, $2, 'm01-boas-vindas', $3::jsonb, '{}'::jsonb, 'ATIVA', now() - ($4 || ' days')::interval, now() - ($4 || ' days')::interval)`,
        [id, a.id, snap, String(age)],
      );
    }

    const report = await runRetention(env.db, false);
    expect(report).toMatchObject({ closedReports: 1, audit: 1, staleRuns: 1 });
    const ids = (await env.db.query<{ id: string }>('SELECT id FROM reports')).rows.map((r) => r.id);
    expect(ids).not.toContain(oldClosed);
    expect(ids).toEqual(expect.arrayContaining([oldOpen, recentClosed]));
    const actions = (await env.db.query<{ action: string }>('SELECT action FROM audit_log')).rows.map((r) => r.action);
    expect(actions).not.toContain('teste.antigo');
    expect(actions).toContain('teste.recente');
    const runs = (await env.db.query<{ id: string }>('SELECT id FROM mission_runs')).rows.map((r) => r.id);
    expect(runs).not.toContain(staleRun);
    expect(runs).toContain(freshRun);
    // Idempotente.
    expect(await runRetention(env.db, false)).toMatchObject({ closedReports: 0, audit: 0, staleRuns: 0 });
  });

  it('respeita prazos configurados em Settings', async () => {
    await admin.put('/api/admin/settings', { auditRetentionDays: 1 });
    await env.db.query(`INSERT INTO audit_log (id, created_at, actor_id, actor_role, action, target) VALUES ($1, now() - interval '3 days', 'x', 'ADMIN', 'teste.tres-dias', 't')`, [crypto.randomUUID()]);
    await runRetention(env.db, false);
    const actions = (await env.db.query<{ action: string }>('SELECT action FROM audit_log')).rows.map((r) => r.action);
    expect(actions).not.toContain('teste.tres-dias');
    await admin.put('/api/admin/settings', { auditRetentionDays: 730 });
  });
});
