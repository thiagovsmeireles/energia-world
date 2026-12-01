import { MISSIONS } from '@energia/missions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, PASSWORD, loginAs, makeEnv, registerPlayer, type TestEnv } from './helpers';

let env: TestEnv;
const c: Record<string, Client> = {};
beforeAll(async () => {
  env = await makeEnv();
  for (const [k, email] of Object.entries({
    admin: 'admin@energia.demo',
    gestor: 'gestor@energia.demo',
    instrutor: 'instrutor@energia.demo',
    tst: 'tst@energia.demo',
    supervisor: 'supervisor@energia.demo',
    colab: 'colaborador@energia.demo',
  })) {
    c[k] = await loginAs(env.app, email);
  }
});
afterAll(async () => {
  await env.close();
});

describe('RBAC das rotas administrativas', () => {
  const matrix: { name: string; method: 'GET' | 'POST'; url: string; allowed: string[] }[] = [
    { name: 'dashboard', method: 'GET', url: '/api/admin/dashboard', allowed: ['admin', 'gestor', 'instrutor', 'tst', 'supervisor'] },
    { name: 'users', method: 'GET', url: '/api/admin/users', allowed: ['admin', 'gestor', 'instrutor', 'supervisor'] },
    { name: 'teams', method: 'GET', url: '/api/admin/teams', allowed: ['admin', 'gestor', 'instrutor', 'supervisor'] },
    // Lista admin traz o gabarito completo: jamais acessível ao colaborador (ele usa /api/missions sem gabarito).
    { name: 'missions', method: 'GET', url: '/api/admin/missions', allowed: ['admin', 'gestor', 'instrutor', 'tst', 'supervisor'] },
    { name: 'trainings', method: 'GET', url: '/api/admin/trainings', allowed: ['admin', 'gestor', 'instrutor'] },
    { name: 'assessments', method: 'GET', url: '/api/admin/assessments', allowed: ['admin', 'gestor', 'instrutor', 'supervisor'] },
    { name: 'indicators', method: 'GET', url: '/api/admin/indicators', allowed: ['admin', 'gestor', 'instrutor', 'tst', 'supervisor'] },
    { name: 'indicators/users', method: 'GET', url: '/api/admin/indicators/users', allowed: ['admin', 'gestor', 'instrutor', 'supervisor'] },
    { name: 'reports', method: 'GET', url: '/api/admin/reports', allowed: ['admin', 'gestor', 'tst', 'supervisor'] },
    { name: 'sanctions', method: 'GET', url: '/api/admin/moderation/sanctions', allowed: ['admin', 'tst', 'supervisor'] },
    { name: 'audit', method: 'GET', url: '/api/admin/audit', allowed: ['admin', 'gestor'] },
    { name: 'settings', method: 'GET', url: '/api/admin/settings', allowed: ['admin'] },
    { name: 'documents', method: 'GET', url: '/api/admin/documents', allowed: ['admin', 'instrutor', 'tst'] },
  ];

  for (const m of matrix) {
    it(`${m.name}: apenas ${m.allowed.join(', ')} (demais 403; sem token 401)`, async () => {
      expect((await new Client(env.app).get(m.url)).status).toBe(401);
      for (const [role, client] of Object.entries(c)) {
        const r = await client.get(m.url);
        expect(r.status, `${m.name} como ${role}`).toBe(m.allowed.includes(role) ? 200 : 403);
      }
    });
  }

  it('mutações administrativas negadas ao colaborador', async () => {
    const colab = c.colab!;
    expect((await colab.post('/api/admin/users', { email: 'x@y.invalid', name: 'Xis', nickname: 'xis_x', role: 'ADMIN', password: PASSWORD })).status).toBe(403);
    expect((await colab.post('/api/admin/teams', { name: 'Equipe X', track: 'LINHA_VIVA', badgeColor: '#112233' })).status).toBe(403);
    expect((await colab.put('/api/admin/settings', { allowSelfSignup: false })).status).toBe(403);
    expect((await colab.post('/api/admin/moderation/sanctions', {})).status).toBe(403);
    expect((await colab.patch('/api/admin/users/00000000-0000-4000-8000-000000000000', { role: 'ADMIN' })).status).toBe(403);
  });
});

describe('usuários', () => {
  it('admin cria, edita, desativa; e-mail/apelido duplicados dão 409; senha nova invalida tokens antigos', async () => {
    const admin = c.admin!;
    const created = await admin.post('/api/admin/users', { email: 'novo.staff@teste.invalid', name: 'Novo Staff', nickname: 'novo_staff', role: 'SUPERVISOR', password: PASSWORD });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ role: 'SUPERVISOR', active: true });
    const id: string = created.body.id;
    expect((await admin.post('/api/admin/users', { email: 'NOVO.STAFF@teste.invalid', name: 'Dup', nickname: 'dup_unico', role: 'COLABORADOR', password: PASSWORD })).status).toBe(409);
    expect((await admin.post('/api/admin/users', { email: 'outro@teste.invalid', name: 'Dup', nickname: 'NOVO_STAFF', role: 'COLABORADOR', password: PASSWORD })).status).toBe(409);
    expect((await admin.post('/api/admin/users', { email: 'outro@teste.invalid', name: 'Dup', nickname: 'ok_nick', role: 'SUPREMO', password: PASSWORD })).status).toBe(400);

    const staff = await loginAs(env.app, 'novo.staff@teste.invalid');
    expect((await staff.get('/api/auth/me')).status).toBe(200);
    const upd = await admin.patch(`/api/admin/users/${id}`, { name: 'Novo Staff Editado', role: 'INSTRUTOR', password: 'NovaSenha@2026' });
    expect(upd.status).toBe(200);
    expect(upd.body).toMatchObject({ name: 'Novo Staff Editado', role: 'INSTRUTOR' });
    expect((await staff.get('/api/auth/me')).status).toBe(401); // token antigo invalidado
    expect((await new Client(env.app).post('/api/auth/login', { email: 'novo.staff@teste.invalid', password: PASSWORD })).status).toBe(401);
    expect((await new Client(env.app).post('/api/auth/login', { email: 'novo.staff@teste.invalid', password: 'NovaSenha@2026' })).status).toBe(200);

    expect((await admin.patch(`/api/admin/users/${id}`, { active: false })).body.active).toBe(false);
    expect((await new Client(env.app).post('/api/auth/login', { email: 'novo.staff@teste.invalid', password: 'NovaSenha@2026' })).status).toBe(401);
    expect((await admin.patch('/api/admin/users/not-a-uuid', { name: 'Fulano' })).status).toBe(404);
    expect((await admin.patch(`/api/admin/users/${id}`, { teamId: '00000000-0000-4000-8000-000000000000' })).status).toBe(422);
  });

  it('não permite desativar a si mesmo nem remover o último administrador', async () => {
    const admin = c.admin!;
    const me = (await admin.get('/api/auth/me')).body.user.id;
    expect((await admin.patch(`/api/admin/users/${me}`, { active: false })).status).toBe(422);
    expect((await admin.patch(`/api/admin/users/${me}`, { role: 'GESTOR' })).status).toBe(422);
  });

  it('listagem filtra por papel, equipe e texto; nível/XP só aparecem com indicators:individual', async () => {
    const byRole = await c.admin!.get('/api/admin/users?role=COLABORADOR');
    expect(byRole.body.every((u: any) => u.role === 'COLABORADOR')).toBe(true);
    const search = await c.admin!.get('/api/admin/users?q=Demonstra%C3%A7%C3%A3o');
    expect(search.body.length).toBeGreaterThanOrEqual(6);
    expect((await c.admin!.get('/api/admin/users?q=%25')).body).toEqual([]); // curinga LIKE escapado

    const asAdmin = (await c.admin!.get('/api/admin/users')).body[0];
    expect(typeof asAdmin.level).toBe('number');
    expect(typeof asAdmin.xp).toBe('number');
    expect(typeof (await c.supervisor!.get('/api/admin/users')).body[0].level).toBe('number');
  });

  it('nível/XP são omitidos (null) quando o solicitante não tem indicators:individual', async () => {
    const { listUsersAdmin } = await import('../src/services/users');
    const rows = await listUsersAdmin(env.db, { user: { id: 'x' } as never, permissions: ['users:view'] }, {});
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.every((u) => u.level === null && u.xp === null)).toBe(true);
  });
});

describe('equipes', () => {
  it('gestor cria equipe, rejeita nome duplicado, atualiza membros; membros inválidos = 422', async () => {
    const gestor = c.gestor!;
    const created = await gestor.post('/api/admin/teams', { name: 'Equipe Nova de Teste', track: 'LINHA_VIVA', badgeColor: '#AA00FF' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'Equipe Nova de Teste', members: [] });
    const id: string = created.body.id;
    expect((await gestor.post('/api/admin/teams', { name: 'equipe nova de teste', track: 'LINHA_VIVA', badgeColor: '#AA00FF' })).status).toBe(409);
    expect((await gestor.post('/api/admin/teams', { name: 'X', track: 'LINHA_VIVA', badgeColor: 'azul' })).status).toBe(400);

    const p = await registerPlayer(env.app, 'membro_eq');
    const upd = await gestor.patch(`/api/admin/teams/${id}`, { badgeColor: '#00AA00', members: [p.id] });
    expect(upd.status).toBe(200);
    expect(upd.body).toMatchObject({ badgeColor: '#00AA00', members: [p.id] });
    expect((await p.client.get('/api/auth/me')).body.user.teamId).toBe(id);
    expect((await gestor.patch(`/api/admin/teams/${id}`, { members: ['00000000-0000-4000-8000-000000000001'] })).status).toBe(422);
    const pub = (await p.client.get('/api/teams')).body.find((t: any) => t.id === id);
    expect(pub).toMatchObject({ memberCount: 1, track: 'LINHA_VIVA' });
    // Esvazia a equipe.
    expect((await gestor.patch(`/api/admin/teams/${id}`, { members: [] })).body.members).toEqual([]);
    expect((await gestor.patch('/api/admin/teams/00000000-0000-4000-8000-000000000002', { name: 'Qualquer' })).status).toBe(404);
  });
});

describe('editor de missões', () => {
  const clone = (over: Record<string, unknown> = {}) => {
    const { status: _s, ...m } = structuredClone(MISSIONS[0]!);
    return { ...m, id: 'm90-teste-editor', name: 'Missão de teste do editor', ...over };
  };

  it('cria como RASCUNHO, valida (422 com issues), salva edição e controla o fluxo de status por permissão', async () => {
    const instrutor = c.instrutor!;
    const tst = c.tst!;
    const bad = clone({ start: 'inexistente' });
    const rejected = await instrutor.post('/api/admin/missions', bad);
    expect(rejected.status).toBe(422);
    expect(rejected.body.details.issues.some((i: any) => i.level === 'erro')).toBe(true);
    expect((await instrutor.post('/api/admin/missions', clone({ difficulty: 9 }))).status).toBe(400);
    expect((await c.gestor!.post('/api/admin/missions', clone())).status).toBe(403);

    const created = await instrutor.post('/api/admin/missions', clone());
    expect(created.status).toBe(201);
    expect(created.body.mission.status).toBe('RASCUNHO');
    expect((await instrutor.post('/api/admin/missions', clone())).status).toBe(409);
    // Rascunho não aparece para jogadores.
    expect((await c.colab!.get('/api/missions')).body.some((m: any) => m.id === 'm90-teste-editor')).toBe(false);
    expect((await c.colab!.get('/api/missions/m90-teste-editor')).status).toBe(404);

    const saved = await instrutor.put('/api/admin/missions/m90-teste-editor', clone({ name: 'Nome revisado do editor' }));
    expect(saved.status).toBe(200);
    expect(saved.body.mission.name).toBe('Nome revisado do editor');
    expect((await instrutor.put('/api/admin/missions/m90-teste-editor', clone({ id: 'outro-id' }))).status).toBe(422);
    expect((await instrutor.put('/api/admin/missions/m91-nao-existe', clone({ id: 'm91-nao-existe' }))).status).toBe(404);
    const invalidEdit = await instrutor.put('/api/admin/missions/m90-teste-editor', clone({ start: 'x' }));
    expect(invalidEdit.status).toBe(422);

    const st = (client: Client, to: string) => client.post('/api/admin/missions/m90-teste-editor/status', { to });
    expect((await st(instrutor, 'REVISAO_TECNICA')).body.status).toBe('REVISAO_TECNICA');
    expect((await st(instrutor, 'APROVADO')).status).toBe(403);
    expect((await st(tst, 'PUBLICADO')).status).toBe(422); // pula etapa
    expect((await st(tst, 'APROVADO')).body.status).toBe('APROVADO');
    expect((await st(instrutor, 'PUBLICADO')).status).toBe(403);
    expect((await st(tst, 'PUBLICADO')).body.status).toBe('PUBLICADO');
    expect((await c.colab!.get('/api/missions')).body.some((m: any) => m.id === 'm90-teste-editor')).toBe(true);

    // Execução em andamento mantém o snapshot mesmo se a missão for editada depois.
    const p = await registerPlayer(env.app, 'snapshot');
    const run = await p.client.post('/api/missions/m90-teste-editor/runs');
    expect(run.status).toBe(201);
    expect((await instrutor.put('/api/admin/missions/m90-teste-editor', clone({ name: 'Depois da execução' }))).status).toBe(200);
    expect((await p.client.get(`/api/runs/${run.body.runId}`)).status).toBe(200);
    expect((await p.client.post(`/api/runs/${run.body.runId}/steps`, { type: 'advance' })).status).toBe(200);

    const audit = await c.admin!.get('/api/admin/audit?action=mission');
    expect(audit.body.map((a: any) => a.action)).toEqual(expect.arrayContaining(['mission.create', 'mission.edit', 'mission.status']));
    expect((await c.admin!.get('/api/admin/missions')).body.some((m: any) => m.id === 'm90-teste-editor' && m.status === 'RASCUNHO')).toBe(true);
  });
});

describe('treinamentos', () => {
  it('instrutor cria treinamento para uma equipe e o jogador da equipe vê o progresso', async () => {
    const instrutor = c.instrutor!;
    const teams = (await instrutor.get('/api/admin/teams')).body as { id: string; name: string }[];
    const team = teams.find((t) => t.name.includes('Linha Viva'))!;
    const created = await instrutor.post('/api/admin/trainings', {
      title: 'Treinamento de boas-vindas',
      description: 'Conclua a m01 e leia o doc de EPI.',
      missionIds: ['m01-boas-vindas'],
      docIds: ['doc-seg-epi'],
      teamIds: [team.id],
      dueAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ active: true, title: 'Treinamento de boas-vindas' });

    expect((await instrutor.post('/api/admin/trainings', { title: 'Referências ruins', missionIds: ['nao-existe'], docIds: [], teamIds: [] })).status).toBe(422);
    expect((await c.colab!.get('/api/admin/trainings')).status).toBe(403);

    // O colaborador demo pertence à Equipe Linha Viva (demo).
    const mine = await c.colab!.get('/api/trainings/mine');
    expect(mine.status).toBe(200);
    const t = mine.body.find((x: any) => x.id === created.body.id);
    expect(t.progress).toEqual({ missionsDone: 0, missionsTotal: 1, docsRead: 0, docsTotal: 1 });
    expect(t).toMatchObject({ completed: false, overdue: false });
    await c.colab!.post('/api/library/docs/doc-seg-epi/read');
    const after = (await c.colab!.get('/api/trainings/mine')).body.find((x: any) => x.id === created.body.id);
    expect(after.progress.docsRead).toBe(1);
    // Jogador sem equipe não recebe treinamento.
    const solo = await registerPlayer(env.app, 'sem_equipe');
    expect((await solo.client.get('/api/trainings/mine')).body).toEqual([]);

    const patched = await instrutor.patch(`/api/admin/trainings/${created.body.id}`, { active: false });
    expect(patched.body.active).toBe(false);
    expect((await c.colab!.get('/api/trainings/mine')).body.some((x: any) => x.id === created.body.id)).toBe(false);
    expect((await instrutor.patch('/api/admin/trainings/00000000-0000-4000-8000-000000000009', { active: true })).status).toBe(404);
  });
});

describe('indicadores: k-anonimato e auditoria de acesso individual', () => {
  it('métricas com menos de MIN_GROUP_SIZE pessoas são suprimidas; equipes pequenas omitidas', async () => {
    const one = await registerPlayer(env.app, 'kanon_1');
    // Um único jogador joga a m01 até o fim.
    const run = (await one.client.post('/api/missions/m01-boas-vindas/runs')).body.runId;
    for (const step of [
      { type: 'advance' },
      { type: 'action', action: { kind: 'visit', target: 'almox' } },
      { type: 'action', action: { kind: 'visit', target: 'biblioteca' } },
      { type: 'action', action: { kind: 'talk', target: 'instrutor' } },
      { type: 'choose', choiceId: 'b' },
    ]) {
      await one.client.post(`/api/runs/${run}/steps`, step);
    }
    const ind1 = (await c.gestor!.get('/api/admin/indicators')).body;
    expect(ind1.missionsCompleted).toBeGreaterThanOrEqual(1);
    expect(ind1.avgScoreRatio).toBeNull();
    expect(ind1.competencies.every((x: any) => x.avgRatio === null)).toBe(true);
    expect(ind1.recurringDifficulties).toEqual([]);
    expect(ind1.byTeam).toEqual([]); // equipes demo têm < 3 membros
    const a1 = (await c.gestor!.get('/api/admin/assessments')).body.find((x: any) => x.missionId === 'm01-boas-vindas');
    expect(a1).toMatchObject({ attempts: 1, avgScoreRatio: null, unsafeDecisionRate: null });

    // Com 3 pessoas distintas, as médias passam a aparecer.
    for (const n of ['kanon_2', 'kanon_3']) {
      const p = await registerPlayer(env.app, n);
      const r = (await p.client.post('/api/missions/m01-boas-vindas/runs')).body.runId;
      for (const step of [
        { type: 'advance' },
        { type: 'action', action: { kind: 'visit', target: 'almox' } },
        { type: 'action', action: { kind: 'visit', target: 'biblioteca' } },
        { type: 'action', action: { kind: 'talk', target: 'instrutor' } },
        { type: 'choose', choiceId: 'a' },
      ]) {
        await p.client.post(`/api/runs/${r}/steps`, step);
      }
    }
    const ind3 = (await c.gestor!.get('/api/admin/indicators')).body;
    expect(typeof ind3.avgScoreRatio).toBe('number');
    expect(ind3.competencies.find((x: any) => x.competency === 'seguranca').avgRatio).not.toBeNull();
    const a3 = (await c.gestor!.get('/api/admin/assessments')).body.find((x: any) => x.missionId === 'm01-boas-vindas');
    expect(a3.attempts).toBe(3);
    expect(typeof a3.avgScoreRatio).toBe('number');
    expect(ind3.completionByMission.find((m: any) => m.missionId === 'm01-boas-vindas')).toMatchObject({ attempts: 3, completions: 3 });

    // Equipe com 3+ membros aparece; abaixo disso fica omitida.
    const gestor = c.gestor!;
    const team = (await gestor.post('/api/admin/teams', { name: 'Equipe KAnon', track: 'LINHA_MORTA', badgeColor: '#334455' })).body.id as string;
    const ids = (await c.admin!.get('/api/admin/users?q=kanon')).body.map((u: any) => u.id) as string[];
    expect(ids).toHaveLength(3);
    await gestor.patch(`/api/admin/teams/${team}`, { members: ids.slice(0, 2) });
    expect((await gestor.get('/api/admin/indicators')).body.byTeam.some((t: any) => t.teamId === team)).toBe(false);
    await gestor.patch(`/api/admin/teams/${team}`, { members: ids });
    const withTeam = (await gestor.get('/api/admin/indicators')).body.byTeam.find((t: any) => t.teamId === team);
    expect(withTeam).toMatchObject({ members: 3, teamName: 'Equipe KAnon' });
    expect(withTeam.missionsCompleted).toBe(3);

    const dash = (await c.admin!.get('/api/admin/dashboard')).body;
    expect(dash.totalUsers).toBeGreaterThanOrEqual(9);
    expect(dash.missionsCompleted).toBeGreaterThanOrEqual(3);
    expect(dash.topDocs).toBeInstanceOf(Array);
  });

  it('indicators/users devolve dados individuais, registra auditoria e é negado a quem não tem a permissão', async () => {
    const before = (await c.admin!.get('/api/admin/audit?action=indicators')).body.length;
    const r = await c.supervisor!.get('/api/admin/indicators/users');
    expect(r.status).toBe(200);
    expect(r.body[0]).toEqual(
      expect.objectContaining({ userId: expect.any(String), name: expect.any(String), level: expect.any(Number), xp: expect.any(Number), competencies: expect.any(Object) }),
    );
    const audit = (await c.admin!.get('/api/admin/audit?action=indicators')).body;
    expect(audit.length).toBe(before + 1);
    expect(audit[0]).toMatchObject({ action: 'indicators.individual.access', actorRole: 'SUPERVISOR' });
    expect((await c.tst!.get('/api/admin/indicators/users')).status).toBe(403);
    expect((await c.colab!.get('/api/admin/indicators/users')).status).toBe(403);
    expect((await c.admin!.get('/api/admin/audit?action=indicators')).body.length).toBe(before + 1); // negados não geram acesso
  });
});

describe('moderação e configurações', () => {
  it('denúncia → análise → procedente com silenciamento; sanção reflete no status interno; revogação', async () => {
    const reporter = await registerPlayer(env.app, 'denunciante');
    const target = await registerPlayer(env.app, 'denunciado');
    expect((await reporter.client.post('/api/reports', { targetUserId: target.id, reason: 'Linguagem ofensiva', excerpt: 'x'.repeat(241) })).status).toBe(400);
    const rep = await reporter.client.post('/api/reports', { targetUserId: target.id, reason: 'Linguagem ofensiva no chat', excerpt: 'x'.repeat(240) });
    expect(rep.status).toBe(201);
    expect(rep.body.status).toBe('ABERTA');
    expect(rep.body.messageExcerpt.length).toBe(240);
    const id: string = rep.body.id;

    expect((await c.gestor!.get('/api/admin/reports?status=ABERTA')).body.some((r: any) => r.id === id)).toBe(true);
    expect((await c.gestor!.post(`/api/admin/reports/${id}/resolve`, { status: 'PROCEDENTE' })).status).toBe(403); // gestor não tem moderation:act
    expect((await c.tst!.post(`/api/admin/reports/${id}/resolve`, { status: 'IMPROCEDENTE', sanction: { type: 'mute', minutes: 10 } })).status).toBe(422);
    expect((await c.tst!.post(`/api/admin/reports/${id}/resolve`, { status: 'EM_ANALISE' })).body.status).toBe('EM_ANALISE');
    const closed = await c.tst!.post(`/api/admin/reports/${id}/resolve`, { status: 'PROCEDENTE', note: 'Confirmado', sanction: { type: 'mute', minutes: 30 } });
    expect(closed.status).toBe(200);
    expect(closed.body.status).toBe('PROCEDENTE');
    expect((await c.tst!.post(`/api/admin/reports/${id}/resolve`, { status: 'IMPROCEDENTE' })).status).toBe(409);

    const sanctions = (await c.supervisor!.get('/api/admin/moderation/sanctions')).body;
    expect(sanctions.find((s: any) => s.userId === target.id)).toMatchObject({ type: 'mute', nickname: 'jogador_denunciado' });
    const internal = await new Client(env.app).get(`/api/internal/users/${target.id}/moderation`, { 'x-internal-key': env.config.internalApiKey });
    expect(internal.body).toMatchObject({ active: true, muted: true });
    expect((await c.admin!.get('/api/admin/users')).body.find((u: any) => u.id === target.id).muted).toBe(true);

    expect((await c.tst!.del(`/api/admin/moderation/sanctions/${target.id}`)).body).toEqual({ ok: true });
    expect((await c.tst!.del(`/api/admin/moderation/sanctions/${target.id}`)).status).toBe(404);
    const internal2 = await new Client(env.app).get(`/api/internal/users/${target.id}/moderation`, { 'x-internal-key': env.config.internalApiKey });
    expect(internal2.body.muted).toBe(false);

    // Sanção direta.
    const direct = await c.supervisor!.post('/api/admin/moderation/sanctions', { userId: target.id, minutes: 5, reason: 'Spam no chat' });
    expect(direct.status).toBe(201);
    expect(direct.body).toMatchObject({ userId: target.id, type: 'mute', reason: 'Spam no chat' });
    expect((await c.supervisor!.post('/api/admin/moderation/sanctions', { userId: target.id, minutes: 0, reason: 'Spam' })).status).toBe(400);
    const self = (await c.supervisor!.get('/api/auth/me')).body.user.id;
    expect((await c.supervisor!.post('/api/admin/moderation/sanctions', { userId: self, minutes: 5, reason: 'Teste' })).status).toBe(422);

    const audit = (await c.admin!.get('/api/admin/audit?limit=200')).body.map((a: any) => a.action);
    expect(audit).toEqual(expect.arrayContaining(['report.resolve', 'sanction.create', 'sanction.revoke']));
  });

  it('settings: leitura, atualização parcial validada e auditoria; auto-cadastro desativado bloqueia register', async () => {
    const admin = c.admin!;
    const s = await admin.get('/api/admin/settings');
    expect(s.body).toMatchObject({ allowSelfSignup: true, reportRetentionDays: 180, auditRetentionDays: 730, staleRunRetentionDays: 30, maintenanceMessage: null });
    expect((await admin.put('/api/admin/settings', { reportRetentionDays: 0 })).status).toBe(400);
    expect((await admin.put('/api/admin/settings', { allowSelfSignup: 'sim' })).status).toBe(400);
    const upd = await admin.put('/api/admin/settings', { allowSelfSignup: false, maintenanceMessage: 'Manutenção às 22h' });
    expect(upd.body).toMatchObject({ allowSelfSignup: false, maintenanceMessage: 'Manutenção às 22h', reportRetentionDays: 180 });
    const blocked = await new Client(env.app).post('/api/auth/register', { username: 'fechado_x', email: 'fechado@teste.invalid', password: PASSWORD, name: 'Fechado', nickname: 'fechado_x' });
    expect(blocked.status).toBe(403);
    await admin.put('/api/admin/settings', { allowSelfSignup: true, maintenanceMessage: null });
    expect((await admin.get('/api/admin/audit?action=settings')).body[0]).toMatchObject({ action: 'settings.update' });
  });

  it('auditoria: filtros e limite validados', async () => {
    const admin = c.admin!;
    expect((await admin.get('/api/admin/audit?limit=2')).body.length).toBeLessThanOrEqual(2);
    expect((await admin.get('/api/admin/audit?limit=9999')).status).toBe(400);
    expect((await admin.get("/api/admin/audit?action=%25' OR 1=1--")).status).toBe(400);
    const me = (await admin.get('/api/auth/me')).body.user.id;
    const mine = (await admin.get(`/api/admin/audit?actorId=${me}&limit=500`)).body;
    expect(mine.every((a: any) => a.actorId === me)).toBe(true);
    // Auditoria nunca guarda senhas.
    expect(JSON.stringify((await admin.get('/api/admin/audit?limit=500')).body)).not.toMatch(/Energia@2026|NovaSenha/);
  });
});
