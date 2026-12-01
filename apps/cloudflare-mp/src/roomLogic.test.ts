import { describe, expect, it } from 'vitest';
import { normalizeCfRoomCode, type ChatMessageSnapshot, type ServerPacket } from './protocol';
import { RoomEngine, type HistoryStore, type ManagedSocket } from './roomLogic';

class FakeSocket implements ManagedSocket {
  sent: ServerPacket[] = [];
  closed = false;
  private attachment: unknown = null;

  send(data: string) {
    this.sent.push(JSON.parse(data) as ServerPacket);
  }

  close() {
    this.closed = true;
  }

  serializeAttachment(value: unknown) {
    this.attachment = JSON.parse(JSON.stringify(value));
  }

  deserializeAttachment() {
    return this.attachment;
  }
}

function createMemoryHistory(): HistoryStore {
  const items: ChatMessageSnapshot[] = [];
  return {
    recent: (limit) => items.slice(-limit),
    append: (msg) => {
      items.push(msg);
      if (items.length > 40) items.splice(0, items.length - 40);
    },
  };
}

describe('Cloudflare Durable Objects RoomEngine', () => {
  it('normaliza códigos de sala com acentos e espaços', () => {
    expect(normalizeCfRoomCode('Equipe 01 — Norte!')).toBe('equipe-01-norte');
    expect(normalizeCfRoomCode('')).toBe('vila-publica');
  });

  it('sincroniza entrada, movimento, troca de região e saída via WebSocket', () => {
    const sockets: FakeSocket[] = [];
    const history = createMemoryHistory();
    let seq = 0;
    const engine = new RoomEngine('equipe-01', () => sockets, history, () => 1_700_000_000_000, () => `p-${++seq}`);

    const s1 = new FakeSocket();
    const s2 = new FakeSocket();
    sockets.push(s1, s2);
    engine.onConnect(s1);
    engine.onConnect(s2);

    engine.onMessage(
      s1,
      JSON.stringify({ t: 'hello', nickname: 'Thiago', appearanceJson: '{"hairColor":"#111"}', region: 'vila', x: 120, y: 340, dir: 'down' }),
    );
    engine.onMessage(
      s2,
      JSON.stringify({ t: 'hello', nickname: 'Ana', appearanceJson: '{}', region: 'vila', x: 180, y: 360, dir: 'up' }),
    );

    const welcome2 = s2.sent.find((p) => p.t === 'welcome');
    expect(welcome2?.t === 'welcome' && welcome2.players.map((p) => p.nickname)).toEqual(['Thiago']);
    expect(s1.sent.some((p) => p.t === 'join' && p.player.nickname === 'Ana' && p.totalInRoom === 2)).toBe(true);

    engine.onMessage(s1, JSON.stringify({ t: 'move', region: 'vila', x: 250, y: 400, dir: 'right', moving: true }));
    expect(s2.sent.some((p) => p.t === 'move' && p.id === 'p-1' && p.x === 250 && p.moving)).toBe(true);

    engine.onMessage(s1, JSON.stringify({ t: 'region', region: 'rede', x: 50, y: 80, dir: 'down' }));
    expect(s2.sent.some((p) => p.t === 'profile' && p.player.region === 'rede')).toBe(true);
    expect(engine.getStats()).toEqual({ room: 'equipe-01', online: 2, byRegion: { rede: 1, vila: 1 } });

    sockets.splice(sockets.indexOf(s1), 1);
    engine.onClose(s1);
    expect(s2.sent.some((p) => p.t === 'leave' && p.id === 'p-1' && p.totalInRoom === 1)).toBe(true);
  });

  it('sobrevive à hibernação reconstruindo RoomEngine usando apenas attachments serializados', () => {
    const sockets: FakeSocket[] = [];
    const history = createMemoryHistory();
    let clock = 1000;
    const engine1 = new RoomEngine('vila-publica', () => sockets, history, () => clock, () => 'p-a');

    const s1 = new FakeSocket();
    sockets.push(s1);
    engine1.onConnect(s1);
    engine1.onMessage(s1, JSON.stringify({ t: 'hello', nickname: 'Bel', appearanceJson: '{}', region: 'vila', x: 100, y: 200, dir: 'down' }));

    // Simula Durable Object acordando da hibernação: nova instância RoomEngine!
    const engine2 = new RoomEngine('vila-publica', () => sockets, history, () => (clock += 5000), () => 'p-b');
    const s2 = new FakeSocket();
    sockets.push(s2);
    engine2.onConnect(s2);
    engine2.onMessage(s2, JSON.stringify({ t: 'hello', nickname: 'João', appearanceJson: '{}', region: 'vila', x: 140, y: 220, dir: 'left' }));

    const welcome2 = s2.sent.find((p) => p.t === 'welcome');
    expect(welcome2?.t === 'welcome' && welcome2.players.map((p) => p.nickname)).toEqual(['Bel']);
  });

  it('isola chat da sala por região, entrega global para todos e aplica moderação + rate limit', () => {
    const sockets: FakeSocket[] = [];
    const history = createMemoryHistory();
    let seq = 0;
    let clock = 10_000;
    const engine = new RoomEngine('vila-publica', () => sockets, history, () => (clock += 10), () => `id-${++seq}`);

    const s1 = new FakeSocket();
    const s2 = new FakeSocket();
    sockets.push(s1, s2);
    engine.onConnect(s1);
    engine.onConnect(s2);
    engine.onMessage(s1, JSON.stringify({ t: 'hello', nickname: 'Um', appearanceJson: '{}', region: 'vila', x: 10, y: 10, dir: 'down' }));
    engine.onMessage(s2, JSON.stringify({ t: 'hello', nickname: 'Dois', appearanceJson: '{}', region: 'rede', x: 10, y: 10, dir: 'down' }));

    // Chat canal 'sala' não vaza de 'vila' para 'rede'
    engine.onMessage(s1, JSON.stringify({ t: 'chat', channel: 'sala', text: 'Oi vila!' }));
    expect(s1.sent.some((p) => p.t === 'chat' && p.msg.text === 'Oi vila!')).toBe(true);
    expect(s2.sent.some((p) => p.t === 'chat' && p.msg.text === 'Oi vila!')).toBe(false);

    // Chat canal 'global' entrega nas duas regiões e mascara palavra ofensiva
    engine.onMessage(s1, JSON.stringify({ t: 'chat', channel: 'global', text: 'Bora porra!' }));
    expect(s2.sent.some((p) => p.t === 'chat' && p.msg.text === 'Bora *****!')).toBe(true);
    expect(s1.sent.some((p) => p.t === 'system' && p.kind === 'moderacao')).toBe(true);

    // Rate limit após 8 mensagens em menos de 10s
    for (let i = 0; i < 8; i++) {
      engine.onMessage(s1, JSON.stringify({ t: 'chat', channel: 'global', text: `msg ${i}` }));
    }
    expect(s1.sent.some((p) => p.t === 'system' && p.kind === 'aviso')).toBe(true);
  });

  it('sincroniza motorista e 2 passageiros de caminhão via WebSocket', () => {
    const sockets: FakeSocket[] = [];
    const history = createMemoryHistory();
    let seq = 0;
    const engine = new RoomEngine('equipe-01', () => sockets, history, () => 1_700_000_000_000, () => `v-${++seq}`);

    const drv = new FakeSocket();
    const p1 = new FakeSocket();
    const p2 = new FakeSocket();
    sockets.push(drv, p1, p2);
    engine.onConnect(drv);
    engine.onConnect(p1);
    engine.onConnect(p2);

    engine.onMessage(drv, JSON.stringify({ t: 'hello', nickname: 'Motorista', appearanceJson: '{}', region: 'vila', x: 100, y: 200, dir: 'right' }));
    engine.onMessage(p1, JSON.stringify({ t: 'hello', nickname: 'Passageiro1', appearanceJson: '{}', region: 'vila', x: 110, y: 200, dir: 'down' }));
    engine.onMessage(p2, JSON.stringify({ t: 'hello', nickname: 'Passageiro2', appearanceJson: '{}', region: 'vila', x: 120, y: 200, dir: 'down' }));

    engine.onMessage(
      drv,
      JSON.stringify({
        t: 'move',
        region: 'vila',
        x: 300,
        y: 250,
        dir: 'right',
        moving: true,
        vehicle: { id: 'cesto', angle: 0, role: 'driver', seat: 0 },
      }),
    );
    engine.onMessage(
      p1,
      JSON.stringify({
        t: 'move',
        region: 'vila',
        x: 300,
        y: 250,
        dir: 'right',
        moving: false,
        vehicle: { id: 'cesto', angle: 0, role: 'passenger', seat: 1, driverId: 'v-1' },
      }),
    );
    engine.onMessage(
      p2,
      JSON.stringify({
        t: 'move',
        region: 'vila',
        x: 300,
        y: 250,
        dir: 'right',
        moving: false,
        vehicle: { id: 'cesto', angle: 0, role: 'passenger', seat: 2, driverId: 'v-1' },
      }),
    );

    const driverMoveInP1 = p1.sent.find((m) => m.t === 'move' && m.id === 'v-1');
    const pass2InDrv = drv.sent.find((m) => m.t === 'move' && m.id === 'v-3');
    expect(driverMoveInP1?.t === 'move' && driverMoveInP1.vehicle).toMatchObject({ id: 'cesto', role: 'driver', seat: 0 });
    expect(pass2InDrv?.t === 'move' && pass2InDrv.vehicle).toMatchObject({ id: 'cesto', role: 'passenger', seat: 2, driverId: 'v-1' });
  });
});
