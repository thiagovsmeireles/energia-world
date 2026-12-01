import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, PASSWORD, loginAs, makeEnv, registerPlayer, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.close();
});

describe('health', () => {
  it('responde ok com storage pglite', async () => {
    const r = await new Client(env.app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, service: 'api', storage: 'pglite' });
    expect(typeof r.body.time).toBe('string');
  });

  it('envia cabeçalhos de segurança (helmet) e CORS apenas da allowlist', async () => {
    const ok = await env.app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'http://127.0.0.1:5173' } });
    expect(ok.headers['x-content-type-options']).toBe('nosniff');
    expect(ok.headers['access-control-allow-origin']).toBe('http://127.0.0.1:5173');
    const bad = await env.app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'http://evil.example' } });
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rota inexistente devolve ApiError 404', async () => {
    const r = await new Client(env.app).get('/api/nao-existe');
    expect(r.status).toBe(404);
    expect(r.body.error).toBe('not_found');
  });
});

describe('registro e login', () => {
  it('registra um colaborador, cria perfil e progresso', async () => {
    const anon = new Client(env.app);
    const r = await anon.post('/api/auth/register', { username: 'novo_jogador', email: 'Novo.Jogador@Teste.Invalid', password: PASSWORD, name: 'Novo Jogador', nickname: 'novo_jogador' });
    expect(r.status).toBe(201);
    expect(r.body.user).toMatchObject({ role: 'COLABORADOR', nickname: 'novo_jogador', active: true });
    expect(r.body.token).toBeTruthy();
    expect(Date.parse(r.body.expiresAt)).toBeGreaterThan(Date.now());
    const me = await new Client(env.app, r.body.token).get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.progress).toMatchObject({ xp: 0, level: 1 });
    expect(me.body.profile.appearance.ppe).toMatchObject({ helmet: true, boots: true });
    expect(me.body.profile).toMatchObject({ sector: null, characterCreatedAt: null });
    expect(me.body.progress).toMatchObject({ coins: 0, unlocks: [], upgrades: {} });
    // Login pelo usuário (sem e-mail), sem diferenciar maiúsculas.
    expect((await new Client(env.app).post('/api/auth/login', { identifier: 'novo_jogador', password: PASSWORD })).status).toBe(200);
    expect((await new Client(env.app).post('/api/auth/login', { identifier: 'NOVO_JOGADOR', password: PASSWORD })).status).toBe(200);
    // Jogador não tem permissões do painel administrativo (acesso ao jogo é só por autenticação).
    expect(me.body.permissions).toEqual([]);
    // Regressão: GET /api/admin/missions devolve o gabarito completo — nunca pode abrir para jogadores.
    const asPlayer = new Client(env.app, r.body.token);
    expect((await asPlayer.get('/api/admin/missions')).status).toBe(403);
    expect((await asPlayer.get('/api/library/docs?all=1')).status).toBe(403);
    // ...mas o jogo continua acessível pelas rotas de jogador.
    expect((await asPlayer.get('/api/missions')).status).toBe(200);
    expect((await asPlayer.get('/api/library/docs')).status).toBe(200);
  });

  it('valida entrada: senha curta, e-mail inválido, apelido inválido', async () => {
    const anon = new Client(env.app);
    expect((await anon.post('/api/auth/register', { username: 'fulano_curto', email: 'a@b.invalid', password: 'curta', name: 'Fulano', nickname: 'fulano_x' })).status).toBe(400);
    expect((await anon.post('/api/auth/register', { username: 'fulano_email', email: 'nao-e-email', password: PASSWORD, name: 'Fulano', nickname: 'fulano_y' })).status).toBe(400);
    const nick = await anon.post('/api/auth/register', { username: 'fulano_nick', email: 'f@b.invalid', password: PASSWORD, name: 'Fulano', nickname: 'x' });
    expect(nick.status).toBe(400);
    expect(nick.body.error).toBe('validation');
  });

  it('recusa e-mail e apelido duplicados (sem diferenciar maiúsculas)', async () => {
    const anon = new Client(env.app);
    const base = { password: PASSWORD, name: 'Duplicado Teste' };
    expect((await anon.post('/api/auth/register', { ...base, username: 'dup_user', email: 'dup@teste.invalid', nickname: 'dup_nick' })).status).toBe(201);
    expect((await anon.post('/api/auth/register', { ...base, username: 'dup_user2', email: 'DUP@teste.invalid', nickname: 'outro_nick' })).status).toBe(409);
    expect((await anon.post('/api/auth/register', { ...base, username: 'dup_user3', email: 'dup2@teste.invalid', nickname: 'DUP_NICK' })).status).toBe(409);
  });

  it('login com conta demo funciona; senha errada e e-mail inexistente dão a mesma mensagem genérica', async () => {
    const anon = new Client(env.app);
    const ok = await anon.post('/api/auth/login', { email: 'colaborador@energia.demo', password: PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.user.role).toBe('COLABORADOR');
    const wrongPw = await anon.post('/api/auth/login', { email: 'colaborador@energia.demo', password: 'Errada@123' });
    const noUser = await anon.post('/api/auth/login', { email: 'ninguem@energia.demo', password: PASSWORD });
    const noUsername = await anon.post('/api/auth/login', { identifier: 'ninguem_mesmo', password: PASSWORD });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(noUsername.status).toBe(401);
    expect(wrongPw.body.message).toBe(noUser.body.message);
    expect(noUsername.body.message).toBe(noUser.body.message);
  });

  it('token ausente, malformado ou adulterado é recusado com 401', async () => {
    const anon = new Client(env.app);
    expect((await anon.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(env.app, 'lixo').get('/api/auth/me')).status).toBe(401);
    const c = await loginAs(env.app, 'colaborador@energia.demo');
    const tampered = new Client(env.app, `${c.token!.slice(0, -4)}AAAA`);
    expect((await tampered.get('/api/auth/me')).status).toBe(401);
    // Token "alg: none" forjado.
    const forged = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from('{"sub":"x","role":"ADMIN"}').toString('base64url')}.`;
    expect((await new Client(env.app, forged).get('/api/auth/me')).status).toBe(401);
  });

  it('cria conta apenas com usuário e senha (sem e-mail) e entra normalmente', async () => {
    const anon = new Client(env.app);
    const username = 'sem_email_1';
    const r = await anon.post('/api/auth/register', { username, password: PASSWORD });
    expect(r.status).toBe(201);
    expect(r.body.user).toMatchObject({ username, nickname: username });
    expect(r.body.user.email).toBe(`${username}@jogador.energiaworld.local`);
    const login = await anon.post('/api/auth/login', { identifier: username, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.user.id).toBe(r.body.user.id);
    const me = await new Client(env.app, login.body.token).get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.profile).toMatchObject({ sector: null, characterCreatedAt: null });
  });

  it('usuário desativado perde o acesso imediatamente (inclusive com token antigo) e não consegue logar', async () => {
    const { client, email, username } = await registerPlayer(env.app, 'inativo');
    expect((await client.get('/api/auth/me')).status).toBe(200);
    await env.db.query('UPDATE users SET active = false WHERE lower(email) = lower($1)', [email]);
    expect((await client.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(env.app).post('/api/auth/login', { email, password: PASSWORD })).status).toBe(401);
    expect((await new Client(env.app).post('/api/auth/login', { identifier: username, password: PASSWORD })).status).toBe(401);
  });

  it('token emitido antes de tokens_valid_after é recusado', async () => {
    const { client, email } = await registerPlayer(env.app, 'revogado');
    await env.db.query('UPDATE users SET tokens_valid_after = now() + interval \'1 minute\' WHERE lower(email) = lower($1)', [email]);
    expect((await client.get('/api/auth/me')).status).toBe(401);
  });

  it('papel vem do banco, não do token (rebaixar é imediato)', async () => {
    const c = await loginAs(env.app, 'instrutor@energia.demo');
    expect((await c.get('/api/library/docs?all=1')).status).toBe(200);
    await env.db.query(`UPDATE users SET role = 'COLABORADOR' WHERE email = 'instrutor@energia.demo'`);
    expect((await c.get('/api/library/docs?all=1')).status).toBe(403);
    await env.db.query(`UPDATE users SET role = 'INSTRUTOR' WHERE email = 'instrutor@energia.demo'`);
  });
});

describe('limite de requisições', () => {
  it('login é restrito por IP e responde 429 no formato ApiError', async () => {
    const limited = await makeEnv({ AUTH_RATE_LIMIT_MAX: '3' });
    try {
      const anon = new Client(limited.app);
      const codes: number[] = [];
      for (let i = 0; i < 5; i++) codes.push((await anon.post('/api/auth/login', { email: 'x@y.invalid', password: 'qualquer-coisa' })).status);
      expect(codes.slice(0, 3)).toEqual([401, 401, 401]);
      const last = await anon.post('/api/auth/login', { email: 'x@y.invalid', password: 'qualquer-coisa' });
      expect(last.status).toBe(429);
      expect(last.body.error).toBe('rate_limited');
    } finally {
      await limited.close();
    }
  });
});
