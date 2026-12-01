import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE } from '@energia/game-core';
import type { ServerChatMsg } from '@energia/shared';
import type { WorldController } from '../core/gameApi';
import type { ChatMessageSnapshot } from '../../../../apps/cloudflare-mp/src/protocol';
import { RoomEngine, type HistoryStore, type ManagedSocket } from '../../../../apps/cloudflare-mp/src/roomLogic';
import { CfWebsocketSession, buildCfWsUrl, type CfWebSocketLike } from './cfMultiplayer';

function createMemoryDoServer(roomName: string) {
  const historyItems: ChatMessageSnapshot[] = [];
  const history: HistoryStore = {
    recent: (limit) => historyItems.slice(-limit),
    append: (msg) => {
      historyItems.push(msg);
      if (historyItems.length > 40) historyItems.splice(0, historyItems.length - 40);
    },
  };
  const sockets: ClientSocketPair[] = [];
  let seq = 0;
  const engine = new RoomEngine(
    roomName,
    () => sockets.map((s) => s.serverSide),
    history,
    () => Date.now(),
    () => `cf-p-${++seq}`,
  );

  class ClientSocketPair implements CfWebSocketLike {
    readyState = 1;
    onopen: ((ev: unknown) => void) | null = null;
    onmessage: ((ev: { data: unknown }) => void) | null = null;
    onclose: ((ev: { code?: number; reason?: string }) => void) | null = null;
    onerror: ((ev: unknown) => void) | null = null;
    private attachment: unknown = null;

    readonly serverSide: ManagedSocket = {
      send: (data: string) => {
        if (this.readyState !== 1) return;
        queueMicrotask(() => this.onmessage?.({ data }));
      },
      close: (code?: number, reason?: string) => {
        if (this.readyState === 3) return;
        this.readyState = 3;
        this.onclose?.({ code, reason });
      },
      serializeAttachment: (value: unknown) => {
        this.attachment = JSON.parse(JSON.stringify(value));
      },
      deserializeAttachment: () => this.attachment,
    };

    constructor() {
      sockets.push(this);
      engine.onConnect(this.serverSide);
      queueMicrotask(() => this.onopen?.({}));
    }

    send(data: string) {
      if (this.readyState !== 1) return;
      engine.onMessage(this.serverSide, data);
    }

    close(code?: number, reason?: string) {
      if (this.readyState === 3) return;
      this.readyState = 3;
      const idx = sockets.indexOf(this);
      if (idx >= 0) sockets.splice(idx, 1);
      engine.onClose(this.serverSide);
      this.onclose?.({ code, reason });
    }
  }

  return {
    createSocket: () => new ClientSocketPair(),
  };
}

function fakeWorld() {
  const remotes = new Map<string, { nickname: string; x: number; y: number }>();
  const says: { who: string; text: string }[] = [];
  const controller = {
    remote: {
      add: (p: { id: string; nickname: string; x: number; y: number }) => {
        remotes.set(p.id, { nickname: p.nickname, x: p.x, y: p.y });
      },
      move: (id: string, x: number, y: number) => {
        const cur = remotes.get(id);
        if (cur) remotes.set(id, { ...cur, x, y });
      },
      say: (id: string, text: string) => {
        says.push({ who: id, text });
      },
      remove: (id: string) => {
        remotes.delete(id);
      },
      clear: () => {
        remotes.clear();
      },
      setAppearance: () => {},
    },
    say: (_id: string, text: string) => {
      says.push({ who: 'player', text });
    },
  } as unknown as WorldController;

  return { controller, remotes, says };
}

const flush = () => new Promise<void>((r) => setTimeout(r, 15));

describe('CfWebsocketSession integrado ao RoomEngine (Cloudflare DO)', () => {
  it('monta URL WebSocket correta normalizando https e códigos de sala', () => {
    expect(buildCfWsUrl('https://energia-world-mp.thiago.workers.dev/', 'Equipe 01!')).toBe(
      'wss://energia-world-mp.thiago.workers.dev/ws/equipe-01',
    );
    expect(buildCfWsUrl('http://127.0.0.1:8787', '')).toBe('ws://127.0.0.1:8787/ws/vila-publica');
  });

  it('sincroniza jogadores, movimento, regiões, histórico e saída entre dois clientes', async () => {
    const server = createMemoryDoServer('equipe-cf');
    const w1 = fakeWorld();
    const w2 = fakeWorld();
    const chats1: ServerChatMsg[] = [];
    const chats2: ServerChatMsg[] = [];
    const hist3: ServerChatMsg[] = [];

    const s1 = new CfWebsocketSession(
      'https://energia.workers.dev',
      'equipe-cf',
      {
        nickname: 'Thiago',
        appearance: DEFAULT_APPEARANCE,
        region: 'vila',
        x: 100,
        y: 200,
        dir: 'down',
        moving: false,
      },
      {
        createSocket: server.createSocket,
        getWorld: () => w1.controller,
        localUserId: 'u-1',
        onChat: (m) => chats1.push(m),
        onHistory: () => {},
        onSystem: () => {},
        onCounts: () => {},
      },
    );

    const s2 = new CfWebsocketSession(
      'https://energia.workers.dev',
      'equipe-cf',
      {
        nickname: 'Bel',
        appearance: DEFAULT_APPEARANCE,
        region: 'vila',
        x: 180,
        y: 240,
        dir: 'left',
        moving: false,
      },
      {
        createSocket: server.createSocket,
        getWorld: () => w2.controller,
        localUserId: 'u-2',
        onChat: (m) => chats2.push(m),
        onHistory: () => {},
        onSystem: () => {},
        onCounts: () => {},
      },
    );

    await flush();
    expect(s1.active).toBe(true);
    expect(s2.active).toBe(true);
    expect([...w1.remotes.values()].map((p) => p.nickname)).toEqual(['Bel']);
    expect([...w2.remotes.values()].map((p) => p.nickname)).toEqual(['Thiago']);

    // Movimento sincronizado (incluindo estado de veículo)
    s1.sendMove(333, 444, 'right', true, { id: 'linha_viva', angle: 0.5, role: 'driver', seat: 0 });
    await flush();
    expect([...w2.remotes.values()][0]).toMatchObject({ nickname: 'Thiago', x: 333, y: 444 });

    // Chat na sala e chat global
    expect(s1.sendChat('Alô na vila!', 'sala')).toBe(true);
    await flush();
    expect(chats1.some((c) => c.from === 'u-1' && c.text === 'Alô na vila!')).toBe(true);
    expect(chats2.some((c) => c.text === 'Alô na vila!')).toBe(true);
    expect(w2.says.some((s) => s.text === 'Alô na vila!')).toBe(true);

    // Jogador 2 vai para outra região: some do mapa da vila e não recebe chat 'sala', mas recebe 'global'
    s2.setRegion('rede', { x: 80, y: 90, dir: 'down' });
    await flush();
    expect(w1.remotes.size).toBe(0);

    s1.sendChat('Só vila', 'sala');
    s1.sendChat('Aviso geral', 'global');
    await flush();
    expect(chats2.some((c) => c.text === 'Só vila')).toBe(false);
    expect(chats2.some((c) => c.text === 'Aviso geral')).toBe(true);

    // Novo jogador entrando depois recebe o histórico salvo pelo DO
    const w3 = fakeWorld();
    const s3 = new CfWebsocketSession(
      'https://energia.workers.dev',
      'equipe-cf',
      {
        nickname: 'Ana',
        appearance: DEFAULT_APPEARANCE,
        region: 'vila',
        x: 90,
        y: 90,
        dir: 'down',
        moving: false,
      },
      {
        createSocket: server.createSocket,
        getWorld: () => w3.controller,
        onChat: () => {},
        onHistory: (h) => hist3.push(...h),
        onSystem: () => {},
        onCounts: () => {},
      },
    );
    await flush();
    expect(hist3.some((m) => m.text === 'Aviso geral')).toBe(true);

    // Desconexão remove avatar remoto
    s1.destroy();
    await flush();
    expect(w3.remotes.size).toBe(0);

    s2.destroy();
    s3.destroy();
  });
});
