import { describe, expect, it } from 'vitest';
import {
  isPoleInspected,
  isPoleRepaired,
  maintenanceSummary,
  markPoleInspected,
  markPoleRepaired,
  resetPoleMaintenanceForTests,
} from './poleMaintenance';
import { gameEvents } from './events';

describe('poleMaintenance', () => {
  it('registra inspeção preventiva, conclusão de reparo e emite pole:repaired', () => {
    resetPoleMaintenanceForTests();
    let fired = '';
    const off = gameEvents.on('pole:repaired', (p) => {
      fired = `${p.poleCode}:${p.defectId}`;
    });

    expect(isPoleRepaired('pole-rede-mt-02')).toBe(false);
    markPoleInspected('pole-rede-mt-01');
    expect(isPoleInspected('pole-rede-mt-01')).toBe(true);
    expect(isPoleRepaired('pole-rede-mt-01')).toBe(false);

    markPoleRepaired('pole-rede-mt-02', 'MT-02', 'isolador_trincado');
    expect(isPoleRepaired('pole-rede-mt-02')).toBe(true);
    expect(fired).toBe('MT-02:isolador_trincado');
    expect(maintenanceSummary().repaired).toBe(1);
    expect(maintenanceSummary().inspected).toBe(2);

    off();
  });
});
