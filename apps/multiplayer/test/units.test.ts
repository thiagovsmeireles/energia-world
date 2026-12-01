import { describe, expect, it, vi } from 'vitest';
import { LocalPresence } from 'colyseus';
import { buildAllMaps, TILE_SIZE, type TiledMap } from '@energia/game-core';
import type { ModerationStatus, ServerChatMsg } from '@energia/contracts';
import { ConfigError, DEV_INTERNAL_API_KEY, DEV_JWT_SECRET, loadConfig } from '../src/config';
import { ApiRequestError, ApiUnavailableError, HttpApiClient } from '../src/services/apiClient';
import { AuthError, createTokenVerifier } from '../src/services/auth';
import { ChatBus, parseEnvelope, shouldDeliver } from '../src/services/chatBus';
import { CHAT_HISTORY_MAX, VolatileChatHistory } from '../src/services/chatHistory';
import { RegionWorld, WorldRegistry } from '../src/services/collision';
import { silentLogger } from '../src/services/logger';
import { ModerationCache, isApiMuted } from '../src/services/moderationCache';
import { MovementBudget, maxSpeedFor } from '../src/services/movement';
import { PresenceRegistry } from '../src/services/presence';
import { RateGate } from '../src/services/rateGate';
import { cleanId, cleanText, moderateLabel, sanitizeNickname } from '../src/services/text';
import { parseAppearance, parseBlock, parseChat, parseCoop, parseMove, parseReport, parseVehicle } from '../src/validation/messages';
import { tokenFor } from './helpers';

/** Mapa sintético 20x10 tiles com uma parede vertical fina (1 tile) na coluna 10. */
function thinWallMap(): TiledMap {
  const width = 20;
  const height = 10;
  const data = new Array<number>(width * height).fill(0);
  for (let y = 0; y < height; y++) data[y * width + 10] = 1;
  return {
    width,
    height,
    layers: [
      { type: 'tilelayer', name: 'obstaculos', data },
      { type: 'objectgroup', name: 'objetos', objects: [{ id: 1, name: 'default', type: 'spawn', x: 64, y: 128, width: 32, height: 32, properties: [] }] },
    ],
  } as unknown as TiledMap;
}

describe('RegionWorld (colisão autoritativa)', () => {
  it('parede fina não pode ser atravessada por um salto (varredura do segmento)', () => {
    const w = new RegionWorld('vila', thinWallMap());
    const a = { x: 9 * TILE_SIZE - 20, y: 160 };
    const b = { x: 11 * TILE_SIZE + 20, y: 160 };
    expect(w.isBlocked(a)).toBe(false);
    expect(w.isBlocked(b)).toBe(false);
    expect(w.isPathClear(a, b)).toBe(false);
    expect(w.isPathClear(a, { x: a.x - 30, y: a.y })).toBe(true);
  });

  it('limites do mapa são sólidos', () => {
    const w = new RegionWorld('vila', thinWallMap());
    expect(w.isBlocked({ x: 2, y: 100 })).toBe(true);
    expect(w.isBlocked({ x: 100, y: -1 })).toBe(true);
    expect(w.isBlocked({ x: w.widthPx + 1, y: 100 })).toBe(true);
  });

  it('spawn nunca nasce dentro de sólido e vem dos objetos do mapa real', () => {
    const reg = new WorldRegistry();
    const maps = buildAllMaps();
    for (const region of ['vila', 'rede', 'campo', 'subestacao', 'cidade'] as const) {
      const w = reg.get(region);
      expect(w.widthPx).toBe(maps[region].width * TILE_SIZE);
      const names = w.spawnNames();
      expect(names.length).toBeGreaterThan(0);
      for (const n of names) expect(w.isBlocked(w.spawnPoint(n))).toBe(false);
      expect(w.isBlocked(w.spawnPoint('inexistente'))).toBe(false);
    }
  });

  it('veículos: entrar só a até 64 px do objeto com o vehicleId', () => {
    const w = new WorldRegistry().get('vila');
    expect(w.hasVehicle('caminhonete')).toBe(true);
    expect(w.hasVehicle('linha_viva')).toBe(false);
    const [p] = w.vehiclePoints('caminhonete');
    expect(w.isNearVehicle('caminhonete', p)).toBe(true);
    expect(w.isNearVehicle('caminhonete', { x: p.x, y: p.y - 500 })).toBe(false);
    // retângulo do caminhão lido do próprio mapa (não depende de coordenadas fixas): o limite é 64 px da borda
    const truck = buildAllMaps().vila.layers.find((l) => l.type === 'objectgroup')!.objects.find((o) => o.type === 'vehicle' && o.properties.some((pr) => pr.name === 'vehicleId' && pr.value === 'caminhonete'))!;
    const midY = truck.y + truck.height / 2;
    expect(w.isNearVehicle('caminhonete', { x: truck.x - 60, y: midY })).toBe(true);
    expect(w.isNearVehicle('caminhonete', { x: truck.x - 70, y: midY })).toBe(false);
  });
});

describe('MovementBudget (relógio do servidor)', () => {
  it('aceita o ritmo normal e recusa velocidade sustentada acima do limite', () => {
    const b = new MovementBudget(0);
    let t = 0;
    let accepted = 0;
    for (let i = 0; i < 100; i++) {
      t += 50;
      if (b.tryConsume(26, 260, t)) accepted++; // 520 px/s
    }
    expect(accepted).toBeLessThan(100);
    const ok = new MovementBudget(0);
    t = 0;
    for (let i = 0; i < 100; i++) {
      t += 50;
      expect(ok.tryConsume(10, 260, t)).toBe(true); // 200 px/s
    }
  });

  it('rejeição não consome orçamento e salto gigante é recusado', () => {
    const b = new MovementBudget(0);
    expect(b.tryConsume(5000, 260, 10)).toBe(false);
    expect(b.tryConsume(20, 260, 20)).toBe(true);
  });

  it('velocidade de veículo vem do cadastro; desconhecido cai para a pé', () => {
    expect(maxSpeedFor('')).toBe(260);
    expect(maxSpeedFor('caminhonete')).toBe(220);
    expect(maxSpeedFor('nao-existe')).toBe(260);
  });
});

describe('RateGate', () => {
  it('permite até max por janela e libera depois', () => {
    const g = new RateGate(3, 1000);
    expect([g.allow(0), g.allow(10), g.allow(20), g.allow(30)]).toEqual([true, true, true, false]);
    expect(g.allow(1005)).toBe(true);
  });
});

describe('configuração', () => {
  it('desenvolvimento usa segredos de dev compartilhados com a API e avisa', () => {
    const c = loadConfig({});
    expect(c.jwtSecret).toBe(DEV_JWT_SECRET);
    expect(c.internalApiKey).toBe(DEV_INTERNAL_API_KEY);
    expect(c.port).toBe(2567);
    expect(c.host).toBe('127.0.0.1');
    expect(c.redisUrl).toBeNull();
    expect(c.warnings.length).toBeGreaterThan(0);
  });

  it('produção RECUSA segredos de dev, ausentes ou curtos', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(ConfigError);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: DEV_JWT_SECRET, INTERNAL_API_KEY: DEV_INTERNAL_API_KEY })).toThrow(ConfigError);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'curto', INTERNAL_API_KEY: 'x'.repeat(40) })).toThrow(/pelo menos/);
    const ok = loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'k'.repeat(48), INTERNAL_API_KEY: 'z'.repeat(32) });
    expect(ok.isProduction).toBe(true);
  });

  it('valida porta e URLs', () => {
    expect(() => loadConfig({ PORT_MULTIPLAYER: 'abc' })).toThrow(ConfigError);
    expect(() => loadConfig({ API_URL: 'ftp://x' })).toThrow(ConfigError);
    expect(loadConfig({ REDIS_URL: 'redis://127.0.0.1:6379' }).redisUrl).toBe('redis://127.0.0.1:6379');
  });
});

describe('verificação do JWT', () => {
  const verify = createTokenVerifier(DEV_JWT_SECRET);
  it('extrai identidade e normaliza o apelido', () => {
    const id = verify(tokenFor('u1', { role: 'INSTRUTOR', nick: 'Ze‮<b>', teamId: 'eq1' }));
    expect(id).toMatchObject({ userId: 'u1', role: 'INSTRUTOR', teamId: 'eq1' });
    expect(id.nickname).not.toContain('‮');
  });
  it('rejeita ausente, inválido, expirado e papel desconhecido', () => {
    const reason = (t: unknown) => {
      try {
        verify(t);
      } catch (e) {
        return (e as AuthError).reason;
      }
      return 'ok';
    };
    expect(reason(undefined)).toBe('missing');
    expect(reason('')).toBe('missing');
    expect(reason('abc.def.ghi')).toBe('invalid');
    expect(reason(tokenFor('u', { expiresInMs: -60_000 }))).toBe('expired');
    expect(reason(tokenFor('u', { role: 'ROOT' }))).toBe('invalid');
    expect(reason('a'.repeat(5000))).toBe('invalid');
  });
});

describe('cliente da API interna', () => {
  const status: ModerationStatus = { userId: 'u', active: true, muted: false, mutedUntil: null, blocked: [] };
  const make = (fetchImpl: typeof fetch) => new HttpApiClient({ baseUrl: 'http://api.test', internalKey: 'k-interna', timeoutMs: 500, fetchImpl });

  it('envia x-internal-key e lê ModerationStatus', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify(status), { status: 200 }));
    expect(await make(f as unknown as typeof fetch).getModerationStatus('u')).toEqual(status);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/internal/users/u/moderation');
    expect((init.headers as Record<string, string>)['x-internal-key']).toBe('k-interna');
  });
  it('404 → null; 5xx/rede/corpo inválido → ApiUnavailableError', async () => {
    expect(await make((async () => new Response('', { status: 404 })) as typeof fetch).getModerationStatus('u')).toBeNull();
    await expect(make((async () => new Response('', { status: 503 })) as typeof fetch).getModerationStatus('u')).rejects.toBeInstanceOf(ApiUnavailableError);
    await expect(make((async () => new Response('', { status: 401 })) as typeof fetch).getModerationStatus('u')).rejects.toBeInstanceOf(ApiUnavailableError);
    await expect(make((async () => { throw new Error('ECONNREFUSED'); }) as unknown as typeof fetch).getModerationStatus('u')).rejects.toBeInstanceOf(ApiUnavailableError);
    await expect(make((async () => new Response('{"x":1}', { status: 200 })) as typeof fetch).getModerationStatus('u')).rejects.toBeInstanceOf(ApiUnavailableError);
  });
  it('denúncia: POST JSON; 4xx → ApiRequestError; 5xx → ApiUnavailableError', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 201 }));
    await make(f as unknown as typeof fetch).createReport({ reporterId: 'a', targetUserId: 'b', messageId: 'm', excerpt: 'x', reason: 'ofensa' });
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toMatchObject({ reporterId: 'a', targetUserId: 'b', messageId: 'm' });
    await expect(make((async () => new Response('', { status: 422 })) as typeof fetch).createReport({ reporterId: 'a', targetUserId: 'b', messageId: 'm', excerpt: 'x', reason: 'r' })).rejects.toBeInstanceOf(ApiRequestError);
    await expect(make((async () => new Response('', { status: 500 })) as typeof fetch).createReport({ reporterId: 'a', targetUserId: 'b', messageId: 'm', excerpt: 'x', reason: 'r' })).rejects.toBeInstanceOf(ApiUnavailableError);
  });
});

describe('ModerationCache', () => {
  it('usa cache dentro do TTL e consulta de novo depois; API fora mantém último status conhecido', async () => {
    let now = 0;
    let calls = 0;
    let down = false;
    const api = {
      async getModerationStatus(userId: string) {
        calls++;
        if (down) throw new ApiUnavailableError('fora');
        return { userId, active: true, muted: calls > 1, mutedUntil: null, blocked: [] } satisfies ModerationStatus;
      },
      async createReport() {},
    };
    const cache = new ModerationCache(api, silentLogger, 30_000, () => now);
    expect((await cache.check('u')).status?.muted).toBe(false);
    now = 10_000;
    await cache.get('u');
    expect(calls).toBe(1);
    now = 31_000;
    expect((await cache.check('u')).status?.muted).toBe(true);
    down = true;
    now = 70_000;
    const r = await cache.check('u');
    expect(r.outcome).toBe('unavailable');
    expect(r.status?.muted).toBe(true);
    const failedCalls = calls;
    await cache.check('u');
    expect(calls).toBe(failedCalls); // backoff: não martela a API fora do ar
  });

  it('isApiMuted respeita mutedUntil', () => {
    const base = { userId: 'u', active: true, blocked: [] };
    expect(isApiMuted({ ...base, muted: true, mutedUntil: null }, 0)).toBe(true);
    expect(isApiMuted({ ...base, muted: true, mutedUntil: new Date(5000).toISOString() }, 1000)).toBe(true);
    expect(isApiMuted({ ...base, muted: true, mutedUntil: new Date(5000).toISOString() }, 6000)).toBe(false);
    expect(isApiMuted({ ...base, muted: false, mutedUntil: null }, 0)).toBe(false);
    expect(isApiMuted(null, 0)).toBe(false);
  });
});

const msg = (over: Partial<ServerChatMsg>): ServerChatMsg => ({ id: 'm1', channel: 'sala', from: 'a', fromName: 'A', text: 'oi', at: 1, ...over });

describe('regras de entrega do chat', () => {
  const r = (userId: string, teamId = '', blocked: string[] = []) => ({ userId, teamId, blocked: new Set(blocked) });
  it('sala/global entregam a todos exceto bloqueadores', () => {
    expect(shouldDeliver(msg({ channel: 'global' }), '', r('b'))).toBe(true);
    expect(shouldDeliver(msg({ channel: 'global' }), '', r('b', '', ['a']))).toBe(false);
  });
  it('equipe exige a mesma equipe (e equipe vazia nunca casa)', () => {
    expect(shouldDeliver(msg({ channel: 'equipe' }), 't1', r('b', 't1'))).toBe(true);
    expect(shouldDeliver(msg({ channel: 'equipe' }), 't1', r('b', 't2'))).toBe(false);
    expect(shouldDeliver(msg({ channel: 'equipe' }), '', r('b', ''))).toBe(false);
  });
  it('privado só ao destinatário', () => {
    expect(shouldDeliver(msg({ channel: 'privado', to: 'b' }), '', r('b'))).toBe(true);
    expect(shouldDeliver(msg({ channel: 'privado', to: 'b' }), '', r('c'))).toBe(false);
  });
  it('envelope do barramento é validado defensivamente', () => {
    expect(parseEnvelope(null)).toBeNull();
    expect(parseEnvelope({ msg: msg({ channel: 'sala' }), teamId: '' })).toBeNull();
    expect(parseEnvelope({ msg: msg({ channel: 'privado' }), teamId: '' })).toBeNull();
    expect(parseEnvelope({ msg: msg({ channel: 'global' }), teamId: '' })).not.toBeNull();
    expect(parseEnvelope({ msg: { ...msg({ channel: 'global' }), text: 'x'.repeat(500) }, teamId: '' })).toBeNull();
  });
  it('ChatBus publica e entrega via presença (pub/sub local)', async () => {
    const bus = new ChatBus(new LocalPresence());
    const got: string[] = [];
    const off = await bus.subscribe((e) => got.push(e.msg.id));
    await bus.publish({ msg: msg({ channel: 'global', id: 'x1' }), teamId: '' });
    await bus.publish({ msg: msg({ channel: 'sala', id: 'ruim' }), teamId: '' } as never);
    off();
    expect(got).toEqual(['x1']);
  });
});

describe('histórico volátil', () => {
  it('limita o tamanho, resolve por autor respeitando visibilidade e não duplica', () => {
    const h = new VolatileChatHistory();
    for (let i = 0; i < CHAT_HISTORY_MAX + 10; i++) h.add({ msg: msg({ id: `m${i}`, from: i % 2 ? 'a' : 'b' }), teamId: '' });
    h.add({ msg: msg({ id: 'm59' }), teamId: '' });
    expect(h.find('m0')).toBeUndefined();
    expect(h.find('m59')).toBeDefined();
    h.add({ msg: msg({ id: 'priv', from: 'a', channel: 'privado', to: 'c' }), teamId: '' });
    expect(h.latestFrom('a', { userId: 'b', teamId: '' })?.msg.id).not.toBe('priv');
    expect(h.latestFrom('a', { userId: 'c', teamId: '' })?.msg.id).toBe('priv');
    expect(h.forNewcomer(new Set(['a'])).every((m) => m.from !== 'a')).toBe(true);
    expect(h.forNewcomer(new Set()).some((m) => m.id === 'priv')).toBe(false);
    h.clear();
    expect(h.find('m59')).toBeUndefined();
  });
});

describe('registro de presença', () => {
  it('lista uma entrada por usuário, ignora antigas e remove ao sair', async () => {
    let now = 1_000_000;
    const reg = new PresenceRegistry(new LocalPresence(), () => now, 60_000);
    await reg.upsert('r1', 's1', { userId: 'u1', nickname: 'Zé', region: 'vila', roomKind: 'regiao', teamId: '' });
    await reg.upsert('r2', 's2', { userId: 'u2', nickname: 'Ana', region: 'rede', roomKind: 'regiao', teamId: 't' });
    expect((await reg.list()).map((u) => u.nickname)).toEqual(['Ana', 'Zé']);
    expect(await reg.isOnline('u1')).toBe(true);
    await reg.remove('r1', 's1');
    expect(await reg.isOnline('u1')).toBe(false);
    now += 120_000;
    expect(await reg.list()).toEqual([]);
  });
});

describe('texto e validação de mensagens', () => {
  it('cleanText remove controles/bidi e colapsa espaços', () => {
    expect(cleanText('  oi ‮  mundo\u0000 ', 50)).toBe('oi mundo');
    expect(cleanText(5, 10)).toBeNull();
    expect(sanitizeNickname('')).toBe('Jogador');
  });
  it('cleanId só aceita identificadores simples', () => {
    expect(cleanId('abc-123_x')).toBe('abc-123_x');
    expect(cleanId('<script>')).toBeNull();
    expect(cleanId('a'.repeat(65))).toBeNull();
  });
  it('moderateLabel recusa links e mascara ofensas', () => {
    expect(moderateLabel('veja http://x.example', 40)).toBeNull();
    expect(moderateLabel('Treinamento Linha Viva', 40)).toBe('Treinamento Linha Viva');
    expect(moderateLabel('merda', 40)).not.toContain('merda');
  });
  it('parsers descartam entradas inválidas e normalizam as válidas', () => {
    expect(parseMove({ x: 1, y: 2, dir: 'up', moving: true, seq: 3 })).toEqual({ x: 1, y: 2, dir: 'up', moving: true, seq: 3 });
    expect(parseMove({ x: 1, y: 2, dir: 'up', moving: true })).toBeNull();
    expect(parseChat({ channel: 'privado', text: 'oi', to: 'u2' })).toEqual({ channel: 'privado', text: 'oi', to: 'u2' });
    expect(parseChat({ channel: 'privado', text: 'oi' })).toBeNull();
    expect(parseVehicle({ action: 'enter', vehicleId: 'cesto' })).toEqual({ action: 'enter', vehicleId: 'cesto' });
    expect(parseVehicle({ action: 'roubar', vehicleId: 'cesto' })).toBeNull();
    expect(parseBlock({ userId: 'u2', blocked: true })).toEqual({ userId: 'u2', blocked: true });
    expect(parseReport({ reason: 'ab', messageId: 'm' })).toBeNull();
    expect(parseReport({ reason: 'ofensivo', messageId: 'm1' })).toEqual({ reason: 'ofensivo', messageId: 'm1' });
    expect(parseReport({ reason: 'ofensivo' })).toBeNull();
    expect(parseCoop({ missionId: 'm1', nodeId: 'n1', label: 'Etapa concluída' })).toEqual({ missionId: 'm1', nodeId: 'n1', label: 'Etapa concluída' });
    expect(parseCoop({ missionId: 'm1', nodeId: 'n1', label: 'http://x.example' })).toBeNull();
    const look = parseAppearance({ appearance: { skin: 2, ppe: { helmet: false, boots: false, gloves: false }, extra: 'x' }, track: 'LINHA_VIVA' });
    expect(look?.appearance.skin).toBe(2);
    expect(look?.appearance.ppe).toMatchObject({ helmet: true, boots: true, gloves: false });
    expect(look?.track).toBe('LINHA_VIVA');
    expect(parseAppearance({ appearance: 5 })).toBeNull();
  });
});
