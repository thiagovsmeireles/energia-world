/**
 * Profundidades (depth) do mundo. Sprites de personagens/objetos usam o próprio Y (≤ altura do mapa).
 * Camadas fixas ficam muito acima para nunca se misturarem com o ordenamento por Y.
 */
export const DEPTH = {
  ground: -10000,
  wires: 6000,
  rain: 19000,
  lightOverlay: 20000,
  glow: 20100,
  vignette: 20200,
  marker: 21000,
  nameTag: 21100,
  bubble: 21500,
  prompt: 21600,
  fade: 30000,
} as const;
