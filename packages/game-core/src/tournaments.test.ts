import { describe, expect, it } from 'vitest';
import {
  TOURNAMENT_GAMES,
  VILA_RALLY_CHECKPOINTS,
  formatCountdown,
  getTournamentStatus,
} from './tournaments';
import { buildAllMaps } from './regions';
import { TILE_SIZE } from './tiles';

describe('agenda e catálogo de mini-torneios (BRT)', () => {
  it('ativa exatamente nas janelas 12h–14h e 19h–21h BRT', () => {
    // 12:30 BRT = 15:30 UTC
    const lunch = getTournamentStatus(new Date('2026-12-01T15:30:00Z'));
    expect(lunch.active).toBe(true);
    expect(lunch.windowId).toBe('almoco');
    expect(lunch.windowKey).toBe('2026-12-01-almoco');
    expect(lunch.remainingSec).toBe(5400);

    // 19:45 BRT = 22:45 UTC
    const night = getTournamentStatus(new Date('2026-12-01T22:45:00Z'));
    expect(night.active).toBe(true);
    expect(night.windowId).toBe('noite');
    expect(night.windowKey).toBe('2026-12-01-noite');
    expect(night.remainingSec).toBe(4500);
  });

  it('entra em modo treino fora das janelas e calcula contagem regressiva correta', () => {
    // 10:00 BRT = 13:00 UTC -> falta 2h para 12h
    const morning = getTournamentStatus(new Date('2026-12-01T13:00:00Z'));
    expect(morning.active).toBe(false);
    expect(morning.windowId).toBeNull();
    expect(morning.windowKey).toBe('2026-12-01-treino');
    expect(morning.nextWindowId).toBe('almoco');
    expect(morning.startsInSec).toBe(7200);
    expect(formatCountdown(7200)).toBe('02h 00m 00s');

    // 16:00 BRT = 19:00 UTC -> falta 3h para 19h
    const afternoon = getTournamentStatus(new Date('2026-12-01T19:00:00Z'));
    expect(afternoon.active).toBe(false);
    expect(afternoon.nextWindowId).toBe('noite');
    expect(afternoon.startsInSec).toBe(10800);

    // 22:00 BRT = 01:00 UTC do dia seguinte -> falta 14h para 12h
    const lateNight = getTournamentStatus(new Date('2026-12-02T01:00:00Z'));
    expect(lateNight.active).toBe(false);
    expect(lateNight.nextWindowId).toBe('almoco');
    expect(lateNight.startsInSec).toBe(14 * 3600);
  });

  it('checkpoints do Rally da Vila ficam dentro dos limites e sobre vias livres de obstáculos', () => {
    expect(TOURNAMENT_GAMES).toHaveLength(3);
    expect(VILA_RALLY_CHECKPOINTS).toHaveLength(6);
    const vila = buildAllMaps().vila;
    const obsLayer = vila.layers.find((l) => l.name === 'obstaculos')!;
    const obs = obsLayer.type === 'tilelayer' ? obsLayer.data : [];

    for (const cp of VILA_RALLY_CHECKPOINTS) {
      expect(cp.tx).toBeGreaterThan(2);
      expect(cp.tx).toBeLessThan(vila.width - 2);
      expect(cp.ty).toBeGreaterThan(2);
      expect(cp.ty).toBeLessThan(vila.height - 2);
      expect(cp.tx * TILE_SIZE).toBeGreaterThan(0);
      expect(obs[cp.ty * vila.width + cp.tx]).toBe(0);
    }
  });
});
