import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIMITS, MSG } from '@energia/shared';
import { connect, leaveAll, sleep, startTestServer, waitFor, type TestPlayer, type TestServer } from './helpers';

let server: TestServer;
const players: TestPlayer[] = [];

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await leaveAll(players);
  await server.stop();
});

async function join(userId: string, o: Parameters<typeof connect>[2] = {}): Promise<TestPlayer> {
  const p = await connect(server, userId, o);
  players.push(p);
  await waitFor(() => p.me(), 3000, `estado de ${userId}`);
  return p;
}

describe('salas por região', () => {
  it('dois clientes da mesma região se veem e sincronizam posição', async () => {
    const a = await join('w-a', { nick: 'Ana' });
    const b = await join('w-b', { nick: 'Beto' });
    expect(a.room.roomId).toBe(b.room.roomId);
    await waitFor(() => a.players().size === 2 && b.players().size === 2, 3000, 'ambos visíveis');
    expect([...a.players().values()].map((p) => p.nickname).sort()).toEqual(['Ana', 'Beto']);

    const { x, y } = a.me()!;
    a.room.send(MSG.move, { x: x + 12, y, dir: 'right', moving: true, seq: 1 });
    await waitFor(() => b.players().get(a.room.sessionId)?.x === x + 12, 3000, 'B vê o movimento de A');
    const seenByB = b.players().get(a.room.sessionId)!;
    expect(seenByB).toMatchObject({ dir: 'right', moving: true, y });
    expect(a.corrections).toHaveLength(0);
  });

  it('regiões diferentes não se misturam', async () => {
    const a = await join('r-a', { region: 'rede' });
    const b = await join('r-b', { region: 'subestacao' });
    expect(a.room.roomId).not.toBe(b.room.roomId);
    await sleep(150);
    expect(a.players().size).toBe(1);
    expect(b.players().size).toBe(1);
    expect(a.me()?.userId).toBe('r-a');
  });

  it('nasce no spawn pedido (objetos do mapa) e usa o padrão quando inexistente', async () => {
    const def = await join('s-default', { region: 'vila' });
    const leste = await join('s-leste', { region: 'vila', spawn: 'leste' });
    const bogus = await join('s-bogus', { region: 'vila', spawn: 'nao-existe' });
    expect(leste.me()!.x).not.toBe(def.me()!.x);
    expect({ x: bogus.me()!.x, y: bogus.me()!.y }).toEqual({ x: def.me()!.x, y: def.me()!.y });
  });

  it('região inválida é recusada no matchmaking', async () => {
    await expect(connect(server, 's-bad', { region: 'marte' as never })).rejects.toMatchObject({ code: 4400 });
  });

  it('aparência inicial é sanitizada com EPI obrigatório', async () => {
    const p = await join('app-init');
    const look = JSON.parse(p.me()!.appearance) as { ppe: { helmet: boolean; boots: boolean } };
    expect(look.ppe.helmet).toBe(true);
    expect(look.ppe.boots).toBe(true);
  });

  it('um usuário por sala: nova sessão substitui a anterior', async () => {
    const first = await join('dup-user', { region: 'cidade' });
    const second = await join('dup-user', { region: 'cidade' });
    await waitFor(() => second.players().size === 1, 3000, 'apenas a sessão nova resta');
    expect([...second.players().keys()]).toEqual([second.room.sessionId]);
    expect(first.system.some((m) => /outra sessão/i.test(m.text))).toBe(true);
  });
});

describe('movimento autoritativo', () => {
  it('speed-hack: salto maior que a velocidade permitida é corrigido', async () => {
    const p = await join('m-speed', { region: 'campo' });
    const { x, y } = p.me()!;
    p.room.send(MSG.move, { x: x + 900, y, dir: 'right', moving: true, seq: 5 });
    await waitFor(() => p.corrections.length > 0, 3000, 'correção');
    expect(p.corrections[0]).toEqual({ x, y, seq: 5 });
    await sleep(100);
    expect(p.me()).toMatchObject({ x, y });
  });

  it('velocidade sustentada acima do limite é corrigida mesmo em passos pequenos', async () => {
    const p = await join('m-sustained', { region: 'vila' });
    const start = p.me()!;
    let x = start.x;
    let seq = 1;
    const t0 = Date.now();
    // 40 px por mensagem a ~20 msg/s ≈ 800 px/s, bem acima de 260 px/s * 1.35
    for (let i = 0; i < 30; i++) {
      x += 40;
      p.room.send(MSG.move, { x, y: start.y, dir: 'right', moving: true, seq: seq++ });
      await sleep(50);
    }
    await sleep(150);
    const elapsed = Date.now() - t0;
    expect(p.corrections.length).toBeGreaterThan(0);
    const walked = p.me()!.x - start.x;
    // teto teórico: rajada inicial (0,5 s) + folga fixa + velocidade * tolerância * tempo decorrido
    const ceiling = LIMITS.maxSpeedPxPerSec * 1.35 * (0.5 + elapsed / 1000) + 16 + 40;
    expect(walked).toBeLessThan(ceiling);
  });

  it('velocidade legítima (a pé) não gera correção', async () => {
    const p = await join('m-legit', { region: 'vila' });
    let { x } = p.me()!;
    const { y } = p.me()!;
    let seq = 1;
    for (let i = 0; i < 20; i++) {
      x += 6; // 6 px a cada 50 ms = 120 px/s
      p.room.send(MSG.move, { x, y, dir: 'right', moving: true, seq: seq++ });
      await sleep(50);
    }
    await waitFor(() => p.me()!.x === x, 2000, 'posição final aceita');
    expect(p.corrections).toHaveLength(0);
  });

  it('atravessar/entrar em parede (sólido do mapa) é corrigido', async () => {
    const p = await join('m-wall', { region: 'vila' });
    const { x, y } = p.me()!;
    // à esquerda do spawn da vila há um sólido a ~100 px; alvo dentro dele, dentro do orçamento de velocidade
    p.room.send(MSG.move, { x: x - 116, y, dir: 'left', moving: true, seq: 1 });
    await waitFor(() => p.corrections.length > 0, 3000, 'correção por colisão');
    expect(p.corrections[0]).toEqual({ x, y, seq: 1 });
    expect(p.me()).toMatchObject({ x, y });
  });

  it('posição fora do mapa é corrigida', async () => {
    const p = await join('m-oob', { region: 'vila' });
    const { x, y } = p.me()!;
    p.room.send(MSG.move, { x: x, y: -40, dir: 'up', moving: true, seq: 1 });
    await waitFor(() => p.corrections.length > 0, 3000, 'correção');
    expect(p.me()).toMatchObject({ x, y });
  });

  it('entradas inválidas são ignoradas sem derrubar a sala', async () => {
    const p = await join('m-garbage', { region: 'vila' });
    const other = await join('m-garbage-2', { region: 'vila' });
    const { x, y } = p.me()!;
    for (const bad of [null, 'texto', 42, [], {}, { x: 'a', y: 1, dir: 'up', moving: true, seq: 1 }, { x: NaN, y: 1, dir: 'up', moving: true, seq: 1 }, { x, y, dir: 'diagonal', moving: true, seq: 1 }, { x, y, dir: 'up', moving: 'sim', seq: 1 }, { x, y, dir: 'up', moving: true, seq: -1 }, { x: Infinity, y, dir: 'up', moving: true, seq: 1 }]) {
      p.room.send(MSG.move, bad);
    }
    p.room.send('tipo-desconhecido', { a: 1 });
    await sleep(150);
    expect(p.corrections).toHaveLength(0);
    // a sala continua funcional
    p.room.send(MSG.move, { x: x + 4, y, dir: 'right', moving: false, seq: 2 });
    await waitFor(() => other.players().get(p.room.sessionId)?.x === x + 4, 3000, 'sala segue funcionando');
  });

  it('limita a taxa de mensagens de movimento (~20/s)', async () => {
    const p = await join('m-rate', { region: 'vila' });
    const { x, y } = p.me()!;
    const dirs = ['up', 'down', 'left', 'right'];
    // 100 mensagens válidas em rajada: só as 25 primeiras da janela de 1 s são processadas
    for (let i = 1; i <= 100; i++) p.room.send(MSG.move, { x, y, dir: dirs[i % 4], moving: true, seq: i });
    await sleep(400);
    expect(p.me()!.dir).toBe(dirs[25 % 4]);
    expect(p.corrections).toHaveLength(0);
  });
});
