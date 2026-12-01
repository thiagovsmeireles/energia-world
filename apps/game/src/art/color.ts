import { alpha, blue, green, hex, red, rgba, type Color } from './raster';

/** Utilitários de cor: HSL, mistura e rampas com deslocamento de matiz (pixel art profissional). */

export interface Hsl { h: number; s: number; l: number }

export function rgbToHsl(r: number, g: number, b: number): Hsl {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360 / 360;
  s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}

export function colorToHsl(c: Color): Hsl { return rgbToHsl(red(c), green(c), blue(c)); }
export function hslColor(h: number, s: number, l: number, a = 255): Color {
  const [r, g, b] = hslToRgb(h, s, l);
  return rgba(r, g, b, a);
}

/** Interpola duas cores (t=0 → a, t=1 → b). */
export function mix(a: Color, b: Color, t: number): Color {
  const k = Math.max(0, Math.min(1, t));
  const m = (x: number, y: number) => Math.round(x + (y - x) * k);
  return rgba(m(red(a), red(b)), m(green(a), green(b)), m(blue(a), blue(b)), m(alpha(a), alpha(b)));
}

/** Aproxima um ângulo de matiz de outro por no máximo `amount` graus. */
function hueToward(h: number, target: number, amount: number) {
  let d = ((target - h + 540) % 360) - 180;
  if (Math.abs(d) > amount) d = Math.sign(d) * amount;
  return h + d;
}

/**
 * Sombreia uma cor: `amount` < 0 escurece (matiz → azul frio), > 0 clareia (matiz → amarelo quente).
 * Técnica de "hue shifting" usada em pixel art para evitar sombras acinzentadas.
 */
export function shade(c: Color, amount: number): Color {
  const { h, s, l } = colorToHsl(c);
  const a = alpha(c);
  if (amount < 0) {
    const k = -amount;
    const nh = s < 0.06 ? 215 : hueToward(h, 230, 18 * k);
    const ns = s < 0.06 ? Math.min(0.12, s + 0.08 * k) : Math.min(1, s + 0.1 * k);
    return hslColor(nh, ns, l * (1 - 0.55 * k), a);
  }
  const k = amount;
  const nh = s < 0.06 ? 45 : hueToward(h, 52, 14 * k);
  const ns = s < 0.06 ? Math.min(0.1, s + 0.05 * k) : Math.max(0, s - 0.08 * k);
  return hslColor(nh, ns, l + (1 - l) * 0.55 * k, a);
}

/**
 * Rampa de 5 tons: [sombra profunda, sombra, base, luz, brilho].
 * Cores muito claras (ex.: capacete branco) são rebaixadas para haver espaço de brilho.
 */
export function ramp(base: Color | string): Color[] {
  let c = typeof base === 'string' ? hex(base) : base;
  const hsl = colorToHsl(c);
  if (hsl.l > 0.9) c = hslColor(hsl.h, hsl.s, 0.86);
  if (hsl.l < 0.12) c = hslColor(hsl.h, hsl.s, 0.16);
  return [shade(c, -0.75), shade(c, -0.4), c, shade(c, 0.35), shade(c, 0.7)];
}

/** Escurece/clareia simples (sem deslocamento de matiz). */
export function lighten(c: Color, k: number): Color {
  return k >= 0 ? mix(c, rgba(255, 255, 255, alpha(c)), k) : mix(c, rgba(0, 0, 0, alpha(c)), -k);
}

/**
 * Tons-modelo de recoloração (paleta "template"). Camadas recoloríveis
 * (pele, cabelo, capacete, uniforme, calçado, distintivo) são desenhadas com
 * EXATAMENTE estes cinzas; a composição troca cada um pelo tom da rampa escolhida.
 * Artistas que substituírem camadas em assets/ devem usar os mesmos cinzas.
 */
export const TEMPLATE_RAMP: readonly Color[] = [
  hex('#303030'), hex('#585858'), hex('#808080'), hex('#a8a8a8'), hex('#d0d0d0'),
];

/** Troca exata dos tons-modelo por uma rampa (preserva alfa). */
export function recolorMap(target: Color[]): Map<number, Color> {
  const m = new Map<number, Color>();
  TEMPLATE_RAMP.forEach((t, i) => m.set(t >>> 8, target[i] ?? target[target.length - 1]!));
  return m;
}
