import { describe, expect, it } from 'vitest';
import { buildingDoorCandidate, resolveTarget, distanceTo, pointInRect, type Candidate } from './interaction';
import type { MapObject } from '@energia/game-core';

const npc = (id: string, x: number, y: number): Candidate => ({ kind: 'npc', id, label: id, verb: 'Falar com', x, y, radius: 46 });

describe('resolveTarget', () => {
  it('retorna null quando ninguém está ao alcance', () => {
    expect(resolveTarget({ x: 0, y: 0, dir: 'down' }, [npc('a', 200, 200)])).toBeNull();
  });
  it('escolhe o mais próximo', () => {
    const t = resolveTarget({ x: 0, y: 0, dir: 'down' }, [npc('longe', 40, 0), npc('perto', 10, 0)]);
    expect(t?.id).toBe('perto');
  });
  it('prefere o alvo na direção em que o jogador olha em distâncias parecidas', () => {
    const t = resolveTarget({ x: 0, y: 0, dir: 'right' }, [npc('esq', -20, 0), npc('dir', 24, 0)]);
    expect(t?.id).toBe('dir');
  });
  it('mede a distância até a borda de retângulos', () => {
    const c: Candidate = { kind: 'object', id: 'q', label: 'q', verb: 'Usar', x: 100, y: 100, rect: { x: 80, y: 80, w: 40, h: 40 }, radius: 20 };
    expect(distanceTo(100, 100, c)).toBe(0);
    expect(distanceTo(140, 100, c)).toBe(20);
    expect(resolveTarget({ x: 150, y: 100, dir: 'left' }, [c])).toBeNull();
    expect(resolveTarget({ x: 135, y: 100, dir: 'left' }, [c])?.id).toBe('q');
  });
  it('pointInRect', () => {
    expect(pointInRect(5, 5, { x: 0, y: 0, w: 10, h: 10 })).toBe(true);
    expect(pointInRect(10, 5, { x: 0, y: 0, w: 10, h: 10 })).toBe(false);
  });
});

describe('buildingDoorCandidate', () => {
  it('cria uma porta utilizável para uma residência sem action no mapa', () => {
    const house: MapObject = {
      id: 7, name: 'casa1', type: 'building', x: 24 * 32, y: 24 * 32, width: 5 * 32, height: 4 * 32,
      properties: [{ name: 'doorX', type: 'int', value: 26 }, { name: 'label', type: 'string', value: 'Residência 1' }],
    };
    const door = buildingDoorCandidate(house);
    expect(door).toMatchObject({ kind: 'building', id: 'casa1', label: 'Residência 1', verb: 'Entrar em', x: 26 * 32 + 16, y: 28 * 32, radius: 48 });
    expect(resolveTarget({ x: door.x, y: door.y + 20, dir: 'up' }, [door])?.id).toBe('casa1');
  });
});
