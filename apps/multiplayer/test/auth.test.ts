import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROOMS } from '@energia/shared';
import { DEV_JWT_SECRET } from '../src/config';
import { connect, leaveAll, rejection, startTestServer, tokenFor, waitFor, type TestServer } from './helpers';

let server: TestServer;
beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await server.stop();
});

describe('GET /health', () => {
  it('responde conforme HealthResponse', async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/health`);
    const body = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, service: 'multiplayer', presence: 'local' });
    expect(typeof body.version).toBe('string');
    expect(typeof body.time).toBe('string');
  });

  it('rotas desconhecidas devolvem 404 JSON', async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/qualquer`);
    expect(res.status).toBe(404);
  });
});

describe('autenticação por JWT (onAuth)', () => {
  it('rejeita entrada sem token', async () => {
    const err = await rejection(connect(server, 'x', { token: '' }));
    expect(err.code).toBe(4401);
  });

  it('rejeita token malformado', async () => {
    const err = await rejection(connect(server, 'x', { token: 'nao-e-um-jwt' }));
    expect(err.code).toBe(4401);
  });

  it('rejeita token assinado com outro segredo', async () => {
    const err = await rejection(connect(server, 'x', { token: tokenFor('x', { secret: 'outro-segredo-qualquer-0123456789abcdef' }) }));
    expect(err.code).toBe(4401);
  });

  it('rejeita token expirado com mensagem própria', async () => {
    const err = await rejection(connect(server, 'x', { token: tokenFor('x', { expiresInMs: -60_000 }) }));
    expect(err.code).toBe(4401);
    expect(err.message).toMatch(/expirada/i);
  });

  it('rejeita token sem papel válido', async () => {
    const err = await rejection(connect(server, 'x', { token: tokenFor('x', { role: 'SUPERUSUARIO' }) }));
    expect(err.code).toBe(4401);
  });

  it('não cria sala para quem não se autentica', async () => {
    const before = await fetch(`http://127.0.0.1:${server.port}/health`);
    expect(before.status).toBe(200);
    await rejection(connect(server, 'x', { token: 'invalido', region: 'campo' }));
    // nenhuma sala de 'campo' foi criada: um novo jogador cria a primeira
    const p = await connect(server, 'primeiro', { region: 'campo' });
    await waitFor(() => p.me(), 3000, 'estado');
    expect(p.me()?.userId).toBe('primeiro');
    await leaveAll([p]);
  });

  it('aceita token válido e preenche o estado com a identidade verificada', async () => {
    const p = await connect(server, 'u-ok', { nick: 'Maria', role: 'TECNICO_SEGURANCA', teamId: 'eq-1' });
    const me = await waitFor(() => p.me(), 3000, 'estado');
    expect(me).toMatchObject({ userId: 'u-ok', nickname: 'Maria', role: 'TECNICO_SEGURANCA', teamId: 'eq-1', connected: true, track: '' });
    await leaveAll([p]);
  });

  it('rejeita conta inativa (moderação da API)', async () => {
    server.api.set({ userId: 'inativo', active: false });
    const err = await rejection(connect(server, 'inativo'));
    expect(err.code).toBe(4403);
  });

  it('rejeita usuário inexistente (404 da API)', async () => {
    const original = server.api.unknownUsersExist;
    server.api.unknownUsersExist = false;
    try {
      const err = await rejection(connect(server, 'fantasma'));
      expect(err.code).toBe(4403);
    } finally {
      server.api.unknownUsersExist = original;
    }
  });

  it('API fora do ar: permite entrar (fallback só com moderação local)', async () => {
    server.api.down = true;
    try {
      const p = await connect(server, 'fallback-user');
      expect(p.room.roomId).toBeTruthy();
      await leaveAll([p]);
    } finally {
      server.api.down = false;
    }
  });

  it('API fora do ar não reabilita contas conhecidas como inativas (cache)', async () => {
    server.api.set({ userId: 'inativo-2', active: false });
    await rejection(connect(server, 'inativo-2'));
    server.api.down = true;
    try {
      const err = await rejection(connect(server, 'inativo-2'));
      expect(err.code).toBe(4403);
    } finally {
      server.api.down = false;
    }
  });

  it('o segredo de desenvolvimento é o esperado (compartilhado com a API)', () => {
    expect(DEV_JWT_SECRET).toBe('dev-only-insecure-jwt-secret-change-me-0000000000');
  });

  it('sala de treinamento também exige autenticação', async () => {
    const err = await rejection(connect(server, 'x', { token: 'invalido', roomName: ROOMS.training, mode: 'create' }));
    expect(err.code).toBe(4401);
  });
});
