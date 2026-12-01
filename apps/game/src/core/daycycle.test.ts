import { describe, expect, it } from 'vitest';
import { ambientFor, baseAmbient, phaseLabel, wrapTime } from './daycycle';

describe('ciclo dia/noite', () => {
  it('meio-dia é luz plena e sem lâmpadas; noite é azulada com lâmpadas acesas', () => {
    const day = baseAmbient(0.3), night = baseAmbient(0.93);
    expect(day).toMatchObject({ r: 1, g: 1, b: 1, lamps: 0 });
    expect(night.r).toBeLessThan(0.6);
    expect(night.b).toBeGreaterThan(night.r);
    expect(night.lamps).toBe(1);
  });
  it('é contínuo no fim do ciclo (t=1 volta ao t=0) e envolve o tempo', () => {
    expect(baseAmbient(1)).toEqual(baseAmbient(0));
    expect(wrapTime(1.25)).toBeCloseTo(0.25);
    expect(wrapTime(-0.25)).toBeCloseTo(0.75);
  });
  it('chuva escurece e liga as lâmpadas; subestação tem clima industrial', () => {
    const base = baseAmbient(0.3);
    expect(ambientFor('chuva', 0.3).r).toBeLessThan(base.r);
    expect(ambientFor('chuva', 0.3).lamps).toBeGreaterThan(0);
    expect(ambientFor('industrial', 0.3).b).toBeGreaterThan(ambientFor('industrial', 0.3).r);
    expect(ambientFor('dia', 0.3)).toEqual(base);
  });
  it('rótulos de fase', () => {
    expect(phaseLabel(0.3)).toBe('dia');
    expect(phaseLabel(0.78)).toBe('entardecer');
    expect(phaseLabel(0.95)).toBe('noite');
  });
});
