import type { RegionMeta } from '@energia/game-core';

/** Ciclo dia/entardecer/noite e clima por região (lógica pura, testável). */

export interface Ambient {
  /** cor multiplicadora (0..1) aplicada sobre o mundo */
  r: number;
  g: number;
  b: number;
  /** intensidade das lâmpadas/refletores (0 = apagadas, 1 = plenas) */
  lamps: number;
}

type Key = [number, number, number, number, number];

/** t (0..1), r, g, b, lamps — ciclo completo; o último quadro volta ao primeiro. */
const KEYS: Key[] = [
  [0.0, 0.9, 0.82, 0.82, 0.5],
  [0.1, 1.0, 0.96, 0.9, 0.1],
  [0.3, 1.0, 1.0, 1.0, 0],
  [0.6, 1.0, 0.97, 0.9, 0],
  [0.74, 0.98, 0.72, 0.58, 0.5],
  [0.84, 0.62, 0.56, 0.76, 1],
  [0.93, 0.5, 0.54, 0.74, 1],
  [1.0, 0.9, 0.82, 0.82, 0.5],
];

/** Duração padrão de um ciclo completo (ms). */
export const DAY_LENGTH_MS = 6 * 60 * 1000;
export const DEFAULT_START_TIME = 0.3;

export function wrapTime(t: number): number {
  return ((t % 1) + 1) % 1;
}

export function baseAmbient(time: number): Ambient {
  const t = wrapTime(time);
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i]!, b = KEYS[i + 1]!;
    if (t >= a[0] && t <= b[0]) {
      const k = (t - a[0]) / (b[0] - a[0]);
      const s = k * k * (3 - 2 * k);
      const m = (x: number, y: number) => x + (y - x) * s;
      return { r: m(a[1], b[1]), g: m(a[2], b[2]), b: m(a[3], b[3]), lamps: m(a[4], b[4]) };
    }
  }
  return { r: 1, g: 1, b: 1, lamps: 0 };
}

/** Ambiente final de uma região: ciclo + clima (chuva escurece/esfria; subestação tem clima industrial). */
export function ambientFor(kind: RegionMeta['ambient'], time: number): Ambient {
  const a = baseAmbient(time);
  switch (kind) {
    case 'chuva': return { r: a.r * 0.78, g: a.g * 0.84, b: a.b * 0.92, lamps: Math.max(a.lamps, 0.55) };
    case 'industrial': return { r: a.r * 0.86, g: a.g * 0.91, b: a.b * 0.98, lamps: Math.max(a.lamps, 0.45) };
    default: return a;
  }
}

export function ambientToHex(a: Ambient): number {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  return (c(a.r) << 16) | (c(a.g) << 8) | c(a.b);
}

/** Rótulo curto da fase do dia (para diagnóstico/interface). */
export function phaseLabel(time: number): 'amanhecer' | 'dia' | 'entardecer' | 'noite' {
  const t = wrapTime(time);
  if (t < 0.1) return 'amanhecer';
  if (t < 0.68) return 'dia';
  if (t < 0.86) return 'entardecer';
  return 'noite';
}
