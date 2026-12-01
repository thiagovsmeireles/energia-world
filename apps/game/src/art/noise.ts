/** Ruído determinístico (sem Math.random) — a mesma entrada gera sempre a mesma arte. */

/** Hash inteiro 2D → [0, 1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Ruído de valor 2D, opcionalmente periódico (`period` em células) para texturas sem emenda.
 * `scale` = tamanho da célula em pixels.
 */
export function valueNoise(x: number, y: number, scale: number, seed = 0, period = 0): number {
  const fx = x / scale, fy = y / scale;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = smooth(fx - x0), ty = smooth(fy - y0);
  const wrap = (v: number) => (period > 0 ? ((v % period) + period) % period : v);
  const a = hash2(wrap(x0), wrap(y0), seed), b = hash2(wrap(x0 + 1), wrap(y0), seed);
  const c = hash2(wrap(x0), wrap(y0 + 1), seed), d = hash2(wrap(x0 + 1), wrap(y0 + 1), seed);
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}

/** Soma de oitavas (fBm) de ruído de valor, periódica quando `tile` > 0 (em pixels). */
export function fbm(x: number, y: number, baseScale: number, octaves: number, seed = 0, tile = 0): number {
  let sum = 0, amp = 1, norm = 0, scale = baseScale;
  for (let o = 0; o < octaves; o++) {
    const period = tile > 0 ? Math.max(1, Math.round(tile / scale)) : 0;
    sum += valueNoise(x, y, scale, seed + o * 101, period) * amp;
    norm += amp; amp *= 0.5; scale = Math.max(1, scale / 2);
  }
  return sum / norm;
}

/** Matriz de Bayer 4x4 normalizada (pontilhado ordenado). */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function bayer(x: number, y: number): number {
  return (BAYER4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;
}

/** Gerador pseudoaleatório (mulberry32) para composições procedurais. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash de string → semente inteira. */
export function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
