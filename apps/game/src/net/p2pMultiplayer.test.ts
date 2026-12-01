import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE } from '@energia/game-core';
import type { ServerChatMsg } from '@energia/shared';
import {
  DEFAULT_P2P_ROOM,
  P2pSession,
  buildInviteUrl,
  normalizeRoomCode,
  readRoomCodeFromUrl,
  type P2pJoinRoomFn,
  type P2pRoomAdapter,
} from './p2pMultiplayer';

/** Transporte em memória para simular dois jogadores conectados via WebRTC/Trystero em testes unitários. */
function createFakeBus() {
  const rooms = new Map<string, Map<string, FakeRoom>>();

  class FakeRoom implements P2pRoomAdapter {
    ready = Promise.resolve();
    private joinHandlers = new Set<(ctx: { peerId: string }) => unknown>();
    private leaveHandlers = new Set<(ctx: { peerId: string }) => unknown>();
    private actions = new Map<string, Set<(data: unknown, ctx: { peerId: string }) => unknown>>();

    constructor(readonly peerId: string, readonly roomId: string) {}

    makeAction<T>(namespace: string) {
      let handlers = this.actions.get(namespace);
      if (!handlers) {
        handlers = new Set();
        this.actions.set(namespace, handlers);
      }
      return {
        send: async (data: T, opts?: { target?: string | string[] | null }) => {
          const peers = rooms.get(this.roomId);
          if (!peers) return;
          const targetList = typeof opts?.target === 'string'
            ? [opts.target]
            : Array.isArray(opts?.target)
              ? opts.target
              : null;
          for (const [otherId, otherRoom] of peers.entries()) {
            if (otherId === this.peerId) continue;
            if (targetList && !targetList.includes(otherId)) continue;
            const list = otherRoom.actions.get(namespace);
            if (!list) continue;
            for (const h of list) h(data, { peerId: this.peerId });
          }
        },
        onMessage: (handler: (data: T, ctx: { peerId: string }) => unknown) => {
          handlers!.add(handler as (data: unknown, ctx: { peerId: string }) => unknown);
          return () => { handlers!.delete(handler as (data: unknown, ctx: { peerId: string }) => unknown); };
        },
      };
    }

    onPeerJoin(handler: (ctx: { peerId: string }) => unknown) {
      this.joinHandlers.add(handler);
      return () => { this.joinHandlers.delete(handler); };
    }

    onPeerLeave(handler: (ctx: { peerId: string }) => unknown) {
      this.leaveHandlers.add(handler);
      return () => { this.leaveHandlers.delete(handler); };
    }

    notifyJoin(otherId: string) {
      for (const h of this.joinHandlers) h({ peerId: otherId });
    }

    notifyLeave(otherId: string) {
      for (const h of this.leaveHandlers) h({ peerId: otherId });
    }

    async leave() {
      const peers = rooms.get(this.roomId);
      if (!peers) return;
      peers.delete(this.peerId);
      for (const other of peers.values()) other.notifyLeave(this.peerId);
    }
  }

  function joinFor(peerId: string): P2pJoinRoomFn {
    return (_cfg, roomId) => {
      let map = rooms.get(roomId);
      if (!map) {
        map = new Map();
        rooms.set(roomId, map);
      }
      const room = new FakeRoom(peerId, roomId);
      const existing = [...map.entries()];
      map.set(peerId, room);
      queueMicrotask(() => {
        for (const [otherId, otherRoom] of existing) {
          otherRoom.notifyJoin(peerId);
          room.notifyJoin(otherId);
        }
      });
      return room;
    };
  }

  return { joinFor };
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
      say: (id: string, text: string) => { says.push({ who: id, text }); },
      remove: (id: string) => { remotes.delete(id); },
      clear: () => { remotes.clear(); },
      setAppearance: () => {},
      play: () => {},
      list: () => [],
    },
    say: (who: string, text: string) => { says.push({ who, text }); },
  };
  return { remotes, says, getWorld: () => controller as never };
}

describe('P2P Multiplayer Helpers & Sessão', () => {
  it('normaliza códigos de sala e constrói URL de convite limpa', () => {
    expect(normalizeRoomCode('')).toBe(DEFAULT_P2P_ROOM);
    expect(normalizeRoomCode('  Equipe Equatorial #01  ')).toBe('equipe-equatorial-01');
    expect(readRoomCodeFromUrl('?sala=Turma_A')).toBe('turma-a');
    expect(readRoomCodeFromUrl('?foo=1')).toBe(DEFAULT_P2P_ROOM);
    const invite = buildInviteUrl('turma-a', 'https://thiagovsmeireles.github.io/energia-world/?sandbox=1');
    expect(invite).toBe('https://thiagovsmeireles.github.io/energia-world/?sala=turma-a');
  });

  it('sincroniza avatares, regiões e chat entre dois colegas na mesma sala P2P', async () => {
    const bus = createFakeBus();
    const worldA = fakeWorld();
    const worldB = fakeWorld();
    const chatsB: ServerChatMsg[] = [];

    const alice = new P2pSession('turma-01', {
      nickname: 'Alice',
      appearance: DEFAULT_APPEARANCE,
      region: 'vila',
      x: 200,
      y: 600,
      dir: 'down',
      moving: false,
    }, {
      joinRoomFn: bus.joinFor('peer-alice'),
      getWorld: worldA.getWorld,
      onChat: () => undefined,
      onSystem: () => undefined,
      onCounts: () => undefined,
    });

    const bob = new P2pSession('turma-01', {
      nickname: 'Bob',
      appearance: DEFAULT_APPEARANCE,
      region: 'vila',
      x: 240,
      y: 610,
      dir: 'left',
      moving: false,
    }, {
      joinRoomFn: bus.joinFor('peer-bob'),
      getWorld: worldB.getWorld,
      onChat: (m) => chatsB.push(m),
      onSystem: () => undefined,
      onCounts: () => undefined,
    });

    await new Promise((r) => setTimeout(r, 15));

    // Ambos devem se ver na Vila
    expect(worldA.remotes.get('peer-bob')?.nickname).toBe('Bob');
    expect(worldB.remotes.get('peer-alice')?.nickname).toBe('Alice');
    expect(alice.regionPeerCount).toBe(1);

    // Movimento de Bob reflete no mundo de Alice
    bob.sendMove(310, 620, 'right', true);
    await new Promise((r) => setTimeout(r, 10));
    expect(worldA.remotes.get('peer-bob')).toMatchObject({ x: 310, y: 620 });

    // Se Bob muda para a região 'rede', ele desaparece do mundo de Alice (mas segue na sala)
    bob.setRegion('rede', { x: 100, y: 600 });
    await new Promise((r) => setTimeout(r, 10));
    expect(worldA.remotes.has('peer-bob')).toBe(false);
    expect(alice.peerCount).toBe(1);
    expect(alice.regionPeerCount).toBe(0);

    // Quando Alice também vai para 'rede', Bob reaparece
    alice.setRegion('rede', { x: 120, y: 600 });
    await new Promise((r) => setTimeout(r, 10));
    expect(worldA.remotes.has('peer-bob')).toBe(true);
    expect(worldB.remotes.has('peer-alice')).toBe(true);

    // Chat entrega mensagem + balão no avatar remoto
    alice.sendChat('Equipe pronta na Rede!', 'sala');
    await new Promise((r) => setTimeout(r, 10));
    expect(chatsB.some((m) => m.text === 'Equipe pronta na Rede!' && m.fromName === 'Alice')).toBe(true);
    expect(worldB.says.some((s) => s.who === 'peer-alice' && s.text === 'Equipe pronta na Rede!')).toBe(true);

    await alice.destroy();
    await bob.destroy();
  });
});
