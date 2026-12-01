import { describe, expect, it } from 'vitest';
import { WALK_SPEED, directionToward, oppositeDirection, resolveMovement } from './input';

const none = { up: false, down: false, left: false, right: false };

describe('resolveMovement', () => {
  it('sem teclas: parado e mantém a direção', () => {
    expect(resolveMovement(none, WALK_SPEED, 'left')).toEqual({ vx: 0, vy: 0, dir: 'left', moving: false });
  });
  it('4 direções cardinais', () => {
    expect(resolveMovement({ ...none, right: true }, 100)).toMatchObject({ vx: 100, vy: 0, dir: 'right', moving: true });
    expect(resolveMovement({ ...none, up: true }, 100)).toMatchObject({ vx: 0, vy: -100, dir: 'up' });
  });
  it('diagonal é normalizada (mesma velocidade que reto)', () => {
    const m = resolveMovement({ ...none, down: true, right: true }, 100);
    expect(Math.hypot(m.vx, m.vy)).toBeCloseTo(100, 5);
  });
  it('teclas opostas se anulam', () => {
    expect(resolveMovement({ ...none, left: true, right: true }, 100).moving).toBe(false);
  });
  it('na diagonal mantém a direção anterior quando válida, senão prefere horizontal', () => {
    expect(resolveMovement({ ...none, up: true, right: true }, 100, 'up').dir).toBe('up');
    expect(resolveMovement({ ...none, up: true, right: true }, 100, 'down').dir).toBe('right');
  });
});

describe('direções', () => {
  it('oposta e direção dominante', () => {
    expect(oppositeDirection('up')).toBe('down');
    expect(directionToward(5, -20)).toBe('up');
    expect(directionToward(-30, 4)).toBe('left');
    expect(directionToward(0, 0, 'right')).toBe('right');
  });
});
