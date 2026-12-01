import { BRAND } from '@energia/shared';
import { hex, type Color } from './raster';

/**
 * Paleta-mestra do ENERGIA WORLD. Todas as rampas vão do mais escuro ao mais claro
 * e deslocam o matiz (sombras frias, luzes quentes). Contorno único: INK.
 */
const h = (s: string) => hex(s);
const rampOf = (...s: string[]) => s.map(h);

export const INK: Color = h('#141c26');
export const INK_SOFT: Color = h('#26323f');
/** Sombra projetada (azul-petróleo translúcido). */
export const SHADOW: Color = hex('#0a1620', 92);
export const SHADOW_SOFT: Color = hex('#0a1620', 56);
export const WHITE: Color = h('#f4f6f2');

export const BRAND_COLORS = {
  yellow: h(BRAND.primary),
  yellowDark: h(BRAND.primaryDark),
  petrol: h(BRAND.secondary),
  petrolDark: h(BRAND.secondaryDark),
  green: h(BRAND.accent),
  red: h(BRAND.danger),
  orange: h('#E8772E'),
  paper: h(BRAND.paper),
} as const;

export const RAMPS = {
  grass: rampOf('#2c5638', '#386b40', '#478048', '#5d9650', '#7cae5e'),
  grassDark: rampOf('#2a5335', '#34643c', '#437944', '#559049', '#6ba85a'),
  leaves: rampOf('#173a2a', '#21502f', '#2d6636', '#3f7d3f', '#5b974b', '#7fb35a'),
  pine: rampOf('#12302a', '#1a4232', '#235539', '#2f6a41', '#448150'),
  asphalt: rampOf('#23282f', '#2d333b', '#373e47', '#434b55', '#525b66'),
  concrete: rampOf('#7f7b74', '#96918a', '#aba69c', '#bfbaaf', '#d3cfc4'),
  sidewalk: rampOf('#8b867c', '#a09a8f', '#b4aea2', '#c6c1b5', '#d8d3c7'),
  plaza: rampOf('#8a6b55', '#a07c62', '#b48e70', '#c6a283', '#d8b898'),
  dirt: rampOf('#4f3a2b', '#634832', '#78583c', '#8d6a49', '#a5815c'),
  gravel: rampOf('#4f555b', '#646a70', '#7b8186', '#93989c', '#b0b4b6'),
  sand: rampOf('#a5865a', '#b99766', '#cca974', '#dabb88', '#e8cfa2'),
  water: rampOf('#173f5a', '#1f5272', '#2a6688', '#3f81a2', '#6aa7c4'),
  wood: rampOf('#3d281c', '#523525', '#6a4630', '#83583c', '#9f7150'),
  metal: rampOf('#2f363d', '#454e57', '#5f6973', '#7e8891', '#a8b1b8'),
  steel: rampOf('#4a535b', '#636d76', '#7f8992', '#9da6ad', '#c4cacf'),
  polecrete: rampOf('#5e5c58', '#77746e', '#918d85', '#aaa59b', '#c4bfb4'),
  porcelain: rampOf('#5f6e78', '#8796a0', '#aebcc4', '#d0dbe0', '#eef3f5'),
  glass: rampOf('#1b3346', '#24475f', '#2f5d78', '#4d7f98', '#8fb6c6'),
  rock: rampOf('#45484c', '#5a5e62', '#72767a', '#8c9093', '#aaadaf'),
  hedge: rampOf('#1d4229', '#275532', '#33693a', '#447f45', '#5e9654'),
  transformerGrey: rampOf('#3e4a52', '#56646d', '#71808a', '#8f9ea7', '#b5c2c9'),
  rubber: rampOf('#16181b', '#202327', '#2b2f34', '#3a3f45', '#4d535a'),
} as const;

/** Cores fixas de detalhes. */
export const DETAIL = {
  reflective: h('#cfd6d8'),
  reflectiveHi: h('#eef2f2'),
  belt: h('#2a2420'),
  eye: h('#1a2230'),
  mouth: h('#8a4a3e'),
  glovesBase: h('#d9a21b'),
  glovesShadow: h('#a8740e'),
  glassesFrame: h('#1c242c'),
  glassesLens: hex('#9fd3e6', 220),
  cone: h('#e8641e'),
  coneStripe: h('#f1f1ea'),
  hazard: h('#f2b705'),
  spark: h('#fff3a8'),
  copper: h('#b86b3a'),
  lampOn: h('#fff2c4'),
  windowLit: h('#f6d68a'),
} as const;
