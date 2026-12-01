import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIMITS, MSG, ROOMS } from '@energia/shared';
import { DEFAULT_TRAINING_TITLE } from '../src/rooms/roomClasses';
import { attach, connect, dropConnection, leaveAll, rejection, sleep, startTestServer, waitFor, type ConnectOptions, type TestPlayer, type TestServer } from './helpers';

let server: TestServer;
const players: TestPlayer[] = [];

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await leaveAll(players);
  await server.stop();
});

async function join(userId: string, o: ConnectOptions = {}): Promise<TestPlayer> {
  const p = await connect(server, userId, o);
  players.push(p);
  await waitFor(() => p.me(), 3000, `estado de ${userId}`);
  return p;
}

const createTraining = (userId: string, o: ConnectOptions = {}) => join(userId, { role: 'INSTRUTOR', roomName: ROOMS.training, mode: 'create', ...o });

describe('sala privada de treinamento', () => {
  it('colaborador NÃO cria; instrutor cria', async () => {
    const denied = await rejection(connect(server, 'tr-colab', { role: 'COLABORADOR', roomName: ROOMS.training, mode: 'create' }));
    expect(denied.code).toBe(4403);
    const viaJoinOrCreate = await rejection(connect(server, 'tr-colab', { role: 'COLABORADOR', roomName: ROOMS.training }));
    expect(viaJoinOrCreate.code).toBe(4403);

    const owner = await createTraining('tr-instrutor', { title: 'Treinamento NR-10 (demo)', region: 'campo' });
    expect(owner.room.roomId).toBeTruthy();
    const st = owner.room.state as { kind: string; title: string; ownerUserId: string; region: string };
    await waitFor(() => (owner.room.state as { kind?: string }).kind, 3000, 'estado da sala');
    expect(st).toMatchObject({ kind: 'treinamento', title: 'Treinamento NR-10 (demo)', ownerUserId: 'tr-instrutor', region: 'campo' });
  });

  it('todos os perfis de staff criam', async () => {
    for (const role of ['ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR']) {
      const p = await createTraining(`tr-staff-${role}`, { role });
      expect(p.room.roomId).toBeTruthy();
      await p.room.leave();
    }
  });

  it('qualquer autenticado entra pelo código; é privada (não entra por nome) e não mistura com a sala pública', async () => {
    const owner = await createTraining('tr2-owner', { title: 'Turma A', region: 'vila' });
    const guest = await join('tr2-guest', { role: 'COLABORADOR', roomName: ROOMS.training, mode: 'joinById', roomId: owner.room.roomId });
    await waitFor(() => owner.players().size === 2 && guest.players().size === 2, 3000, 'ambos na sala privada');
    const pub = await join('tr2-public', { region: 'vila' });
    expect(pub.room.roomId).not.toBe(owner.room.roomId);
    await sleep(100);
    expect(pub.players().size).toBe(1);

    // chat da sala privada fica restrito a ela
    owner.room.send(MSG.chat, { channel: 'sala', text: 'conteudo da turma' });
    await waitFor(() => guest.chat.length > 0, 3000);
    await sleep(100);
    expect(pub.chat).toHaveLength(0);

    // não há como entrar pelo nome (sala privada não é listada para matchmaking)
    const byName = await rejection(connect(server, 'tr2-nosy', { role: 'COLABORADOR', roomName: ROOMS.training, mode: 'joinOrCreate' }));
    expect(byName.code).toBe(4403);
  });

  it('entrada pelo código exige autenticação e código válido', async () => {
    const owner = await createTraining('tr3-owner');
    const bad = await rejection(connect(server, 'x', { token: 'invalido', roomName: ROOMS.training, mode: 'joinById', roomId: owner.room.roomId }));
    expect(bad.code).toBe(4401);
    const wrongId = await rejection(connect(server, 'tr3-guest', { roomName: ROOMS.training, mode: 'joinById', roomId: 'naoexiste' }));
    expect(wrongId.message).toMatch(/not found|inválid|n[aã]o/i);
  });

  it('título é moderado: link é descartado, ofensa mascarada, tamanho limitado', async () => {
    const link = await createTraining('tr4-a', { title: 'veja http://golpe.example' });
    const longTitle = await createTraining('tr4-b', { title: 'T'.repeat(200) });
    const rude = await createTraining('tr4-c', { title: 'Turma da merda' });
    await waitFor(() => (link.room.state as { title?: string }).title !== undefined, 3000);
    await waitFor(() => (longTitle.room.state as { title?: string }).title !== undefined, 3000);
    await waitFor(() => (rude.room.state as { title?: string }).title !== undefined, 3000);
    expect((link.room.state as { title: string }).title).toBe(DEFAULT_TRAINING_TITLE);
    expect((longTitle.room.state as { title: string }).title.length).toBeLessThanOrEqual(40);
    expect((rude.room.state as { title: string }).title.toLowerCase()).not.toContain('merda');
  });

  it('limite de clientes: a vaga seguinte é recusada', async () => {
    const owner = await createTraining('cap-owner');
    const guests: TestPlayer[] = [];
    for (let i = 1; i < LIMITS.privateRoomMaxClients; i++) {
      guests.push(await join(`cap-g${i}`, { role: 'COLABORADOR', roomName: ROOMS.training, mode: 'joinById', roomId: owner.room.roomId }));
    }
    await waitFor(() => owner.players().size === LIMITS.privateRoomMaxClients, 5000, 'sala cheia');
    const overflow = await rejection(connect(server, 'cap-over', { role: 'COLABORADOR', roomName: ROOMS.training, mode: 'joinById', roomId: owner.room.roomId }));
    expect(overflow.message).toMatch(/locked|full|cheia|lotad/i);
    await leaveAll(guests);
  });

  it('limite de salas abertas por criador', async () => {
    const opened: TestPlayer[] = [];
    for (let i = 0; i < 3; i++) opened.push(await createTraining('quota-owner'));
    const fourth = await rejection(connect(server, 'quota-owner', { role: 'INSTRUTOR', roomName: ROOMS.training, mode: 'create' }));
    expect(fourth.code).toBe(4429);
    // ao esvaziar uma sala a cota é devolvida
    await leaveAll(opened.slice(0, 1));
    for (let i = 0; i < 40; i++) {
      try {
        const p = await connect(server, 'quota-owner', { role: 'INSTRUTOR', roomName: ROOMS.training, mode: 'create' });
        players.push(p);
        return;
      } catch {
        await sleep(100);
      }
    }
    throw new Error('a cota de salas não foi devolvida após esvaziar uma sala');
  });
});

describe('capacidade da sala pública', () => {
  it('a vaga 25 de uma região cai em uma segunda sala (maxClients)', async () => {
    const group: TestPlayer[] = [];
    for (let i = 0; i < LIMITS.roomMaxClients; i++) group.push(await join(`pub-${i}`, { region: 'cidade' }));
    const first = group[0].room.roomId;
    expect(group.every((p) => p.room.roomId === first)).toBe(true);
    const extra = await join('pub-extra', { region: 'cidade' });
    expect(extra.room.roomId).not.toBe(first);
    await leaveAll(group);
  }, 30_000);
});

describe('veículos', () => {
  const nearTruck = { region: 'vila', spawn: 'sul' } as const;

  it('só entra a até 64 px do objeto veículo daquele vehicleId; sai zera; um por jogador', async () => {
    const p = await join('v-a', nearTruck);
    const { y } = p.me()!;
    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: 'caminhonete' });
    await waitFor(() => p.system.length > 0, 3000);
    expect(p.system[0].text).toMatch(/aproxime/i);
    expect(p.me()!.vehicleId).toBe('');

    // aproxima-se (movimento legítimo: 150 px dentro do orçamento inicial)
    p.room.send(MSG.move, { x: 1030, y, dir: 'right', moving: false, seq: 1 });
    await waitFor(() => p.me()!.x === 1030, 3000, 'posição aceita');
    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: 'caminhonete' });
    await waitFor(() => p.me()!.vehicleId === 'caminhonete', 3000, 'entrou no veículo');

    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: 'supervisao' });
    await waitFor(() => p.system.some((m) => /já está em um veículo/i.test(m.text)), 3000);
    expect(p.me()!.vehicleId).toBe('caminhonete');

    p.room.send(MSG.vehicle, { action: 'exit', vehicleId: 'caminhonete' });
    await waitFor(() => p.me()!.vehicleId === '', 3000, 'saiu');
  });

  it('veículo inexistente ou de outra região é recusado; ids inválidos ignorados', async () => {
    const p = await join('v-b', nearTruck);
    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: 'linha_viva' }); // existe no Campo, não na Vila
    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: 'trator-fantasma' });
    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: '<x>' });
    p.room.send(MSG.vehicle, null);
    await waitFor(() => p.system.length >= 2, 3000);
    expect(p.me()!.vehicleId).toBe('');
  });

  it('em veículo vale a velocidade máxima do veículo (maior que a pé, ainda limitada)', async () => {
    const p = await join('v-c', nearTruck);
    const { y } = p.me()!;
    p.room.send(MSG.move, { x: 1030, y, dir: 'right', moving: false, seq: 1 });
    await waitFor(() => p.me()!.x === 1030, 3000);
    p.room.send(MSG.vehicle, { action: 'enter', vehicleId: 'caminhonete' });
    await waitFor(() => p.me()!.vehicleId === 'caminhonete', 3000);
    p.room.send(MSG.move, { x: 1030 + 900, y, dir: 'right', moving: true, seq: 2 });
    await waitFor(() => p.corrections.length > 0, 3000, 'salto absurdo em veículo é corrigido');
  });
});

describe('aparência, emotes e cooperação', () => {
  it('aparência é sanitizada: EPI sempre ativo, índices limitados, campos desconhecidos descartados', async () => {
    const p = await join('ap-a');
    const observer = await join('ap-b');
    p.room.send(MSG.appearance, { appearance: { skin: 3, helmet: 99, uniform: 2, ppe: { helmet: false, boots: false, gloves: false, glasses: true }, teamBadge: '<script>', hack: 'x' } });
    await waitFor(() => JSON.parse(observer.players().get(p.room.sessionId)!.appearance).skin === 3, 3000, 'aparência replicada');
    const look = JSON.parse(observer.players().get(p.room.sessionId)!.appearance) as Record<string, unknown> & { ppe: Record<string, boolean> };
    expect(look.helmet).toBeLessThan(5);
    expect(look.uniform).toBe(2);
    expect(look.ppe).toEqual({ helmet: true, boots: true, gloves: false, glasses: true });
    expect(look.teamBadge).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(look).not.toHaveProperty('hack');
  });

  it('trilha é aceita só se válida', async () => {
    const p = await join('ap-track');
    p.room.send(MSG.appearance, { appearance: {}, track: 'LINHA_VIVA' });
    await waitFor(() => p.me()!.track === 'LINHA_VIVA', 3000);
    p.room.send(MSG.appearance, { appearance: {}, track: 'HACKER' });
    await sleep(100);
    expect(p.me()!.track).toBe('LINHA_VIVA');
  });

  it('emote: valida o tipo, define emoteAt e volta a vazio; excesso é limitado', async () => {
    const p = await join('em-a');
    const observer = await join('em-b');
    p.room.send(MSG.emote, { emote: 'dancar' });
    await sleep(100);
    expect(p.me()!.emote).toBe('');
    const t0 = Date.now();
    p.room.send(MSG.emote, { emote: 'comemorar' });
    await waitFor(() => observer.players().get(p.room.sessionId)?.emote === 'comemorar', 3000, 'emote replicado');
    expect(observer.players().get(p.room.sessionId)!.emoteAt).toBeGreaterThanOrEqual(t0);
    // limite: 2 por 3 s — o terceiro é descartado
    p.room.send(MSG.emote, { emote: 'acenar' });
    p.room.send(MSG.emote, { emote: 'interagir' });
    await sleep(150);
    expect(p.me()!.emote).toBe('acenar');
    await waitFor(() => p.me()!.emote === '', 5000, 'emote volta a vazio');
  });

  it('coop:progress vai só à MESMA equipe na sala, sem eco ao autor e com rótulo moderado', async () => {
    const a = await join('co-a', { region: 'campo', teamId: 'eq-co', nick: 'Ana' });
    const mate = await join('co-b', { region: 'campo', teamId: 'eq-co' });
    const rival = await join('co-c', { region: 'campo', teamId: 'eq-outra' });
    const mateElsewhere = await join('co-d', { region: 'vila', teamId: 'eq-co' });
    a.room.send(MSG.coopProgress, { missionId: 'm-demo', nodeId: 'no-1', label: 'Isolamento da area concluido' });
    await waitFor(() => mate.coop.length > 0, 3000, 'colega recebe');
    expect(mate.coop[0]).toMatchObject({ missionId: 'm-demo', nodeId: 'no-1', label: 'Isolamento da area concluido', fromUserId: 'co-a', nickname: 'Ana' });
    expect(typeof mate.coop[0].at).toBe('number');
    await sleep(200);
    expect(rival.coop).toHaveLength(0);
    expect(mateElsewhere.coop).toHaveLength(0);
    expect(a.coop).toHaveLength(0);

    a.room.send(MSG.coopProgress, { missionId: 'm-demo', nodeId: 'no-2', label: 'veja http://golpe.example' });
    a.room.send(MSG.coopProgress, { missionId: '<x>', nodeId: 'no-3', label: 'ok' });
    a.room.send(MSG.coopProgress, null);
    await sleep(200);
    expect(mate.coop).toHaveLength(1);
  });

  it('coop sem equipe não é repassado', async () => {
    const a = await join('co2-a', { region: 'rede', teamId: null });
    const b = await join('co2-b', { region: 'rede', teamId: null });
    a.room.send(MSG.coopProgress, { missionId: 'm', nodeId: 'n', label: 'etapa' });
    await sleep(200);
    expect(b.coop).toHaveLength(0);
  });
});

describe('reconexão', () => {
  it('queda dentro da janela: jogador permanece (connected=false) e volta com posição preservada', async () => {
    const p = await join('rc-a', { region: 'subestacao' });
    const observer = await join('rc-b', { region: 'subestacao' });
    const sessionId = p.room.sessionId;
    const { x, y } = p.me()!;
    p.room.send(MSG.move, { x: x + 20, y, dir: 'right', moving: false, seq: 1 });
    await waitFor(() => observer.players().get(sessionId)?.x === x + 20, 3000);

    const token = dropConnection(p);
    await waitFor(() => observer.players().get(sessionId)?.connected === false, 3000, 'marcado como desconectado');
    expect(observer.players().has(sessionId)).toBe(true);

    const room = await p.client!.reconnect(token);
    const back = attach('rc-a', room, p.client);
    players.push(back);
    await waitFor(() => observer.players().get(sessionId)?.connected === true, 3000, 'voltou a conectado');
    expect(room.sessionId).toBe(sessionId);
    expect(observer.players().get(sessionId)).toMatchObject({ x: x + 20, y });
    await waitFor(() => back.me(), 3000, 'estado após reconectar');
    expect(back.me()).toMatchObject({ x: x + 20, y, userId: 'rc-a' });

    // o jogador reconectado continua se movendo normalmente
    back.room.send(MSG.move, { x: x + 30, y, dir: 'right', moving: false, seq: 2 });
    await waitFor(() => observer.players().get(sessionId)?.x === x + 30, 3000, 'move após reconexão');
  });

  it('queda sem retorno: o jogador é removido ao fim da janela', async () => {
    const p = await join('rc2-a', { region: 'rede' });
    const observer = await join('rc2-b', { region: 'rede' });
    const sessionId = p.room.sessionId;
    await waitFor(() => observer.players().has(sessionId), 3000);
    dropConnection(p);
    await waitFor(() => observer.players().get(sessionId)?.connected === false, 3000);
    await waitFor(() => !observer.players().has(sessionId), 6000, 'removido após a janela');
  });

  it('saída consentida remove na hora', async () => {
    const p = await join('rc3-a', { region: 'campo' });
    const observer = await join('rc3-b', { region: 'campo' });
    const sessionId = p.room.sessionId;
    await waitFor(() => observer.players().has(sessionId), 3000);
    await p.room.leave();
    await waitFor(() => !observer.players().has(sessionId), 2000, 'removido');
  });

  it('token de reconexão inválido é recusado', async () => {
    const p = await join('rc4-a', { region: 'cidade' });
    const err = await rejection(p.client!.reconnect(`${p.room.roomId}:tokeninvalido`));
    expect(err.message).toMatch(/expired|invalid|token/i);
  });
});
