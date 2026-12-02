import type { CharacterAppearance, Direction } from '@energia/shared';
import { PALETTES } from '@energia/game-core';
import { mix, ramp } from '../color';
import { disc, mirrorX, outlineSilhouette, rect, shadowEllipse, px } from '../paint';
import { BRAND_COLORS, DETAIL, INK, SHADOW } from '../palette';
import { createRaster, hex, type Color, type MemoryRaster, type Raster } from '../raster';
import { CHAR_ANIMS, CHAR_ANIM_NAMES, CHAR_COLS, CHAR_DIRS, CHAR_H, CHAR_ROWS, CHAR_W, type CharAnim } from './layout';

/**
 * Compositor de personagem: desenha cada quadro (direção x animação) a partir da
 * CharacterAppearance. O capacete e o calçado de segurança são SEMPRE desenhados
 * (a aparência é normalizada por sanitizeAppearance antes de chegar aqui).
 *
 * Convenções do quadro (32x48): centro X = 16; pés em y = 44; o espaço acima do
 * capacete (y < 7) é reservado ao marcador de alerta.
 */

interface Arm { hx: number; hy: number }
interface Pose {
  /** deslocamento vertical do tronco/cabeça (+ = desce) */
  bob: number;
  /** elevação dos pés (px) e deslocamento horizontal (vista lateral) */
  legs: [{ lift: number; dx: number }, { lift: number; dx: number }];
  /** mão relativa ao ombro: [braço distante, braço próximo] (vista lateral) / [esquerdo, direito] (frente/costas) */
  arms: [Arm, Arm];
  mark?: boolean;
  /** a ferramenta fica na mão do braço indicado (0|1) */
  toolArm: 0 | 1;
  /** a ferramenta está em uso (animação) */
  toolActive?: boolean;
  shake?: number;
}

export interface CharacterArtStyle {
  /** Ajustes visuais locais de NPC, sem alterar o modelo de aparência salvo na API. */
  noHelmet?: boolean;
  headphones?: boolean;
  fringe?: boolean;
  doctorCoat?: boolean;
  hairColor?: string;
}

const ARM_DOWN: Arm = { hx: 0, hy: 11 };

function poseFor(anim: CharAnim, i: number, side: boolean): Pose {
  const base: Pose = { bob: 0, legs: [{ lift: 0, dx: 0 }, { lift: 0, dx: 0 }], arms: [{ ...ARM_DOWN }, { ...ARM_DOWN }], toolArm: 1 };
  switch (anim) {
    case 'idle': {
      base.bob = [0, 0, 1, 1][i % 4]!;
      base.arms[0].hy = 11 - (i >= 2 ? 1 : 0);
      base.arms[1].hy = 11 - (i >= 2 ? 1 : 0);
      return base;
    }
    case 'walk': {
      const ph = (i / 6) * Math.PI * 2;
      const s = Math.sin(ph), c = Math.cos(ph);
      base.bob = Math.abs(c) > 0.7 ? 0 : 1;
      base.legs[0] = { lift: Math.max(0, s) * 3.2, dx: side ? Math.round(s * 4) : 0 };
      base.legs[1] = { lift: Math.max(0, -s) * 3.2, dx: side ? Math.round(-s * 4) : 0 };
      const swing = side ? Math.round(s * 4) : 0;
      base.arms[0] = { hx: side ? -swing : 0, hy: 11 - (side ? 0 : Math.round(s * 2)) };
      base.arms[1] = { hx: side ? swing : 0, hy: 11 + (side ? 0 : Math.round(s * 2)) };
      return base;
    }
    case 'interact': {
      const f = [0, 1, 2][i % 3]!;
      base.arms[1] = side ? { hx: 4 + f * 2, hy: 5 - f } : { hx: -1 - f, hy: 6 - f * 2 };
      base.toolArm = 0;
      return base;
    }
    case 'use': {
      const f = i % 4;
      const up = f % 2 === 0;
      base.arms[0] = side ? { hx: 5, hy: up ? 3 : 7 } : { hx: 3, hy: up ? 5 : 8 };
      base.arms[1] = side ? { hx: 4, hy: up ? 7 : 3 } : { hx: -3, hy: up ? 8 : 5 };
      base.bob = f === 1 || f === 3 ? 1 : 0;
      base.toolActive = true;
      return base;
    }
    case 'celebrate': {
      const f = i % 4;
      base.bob = [-2, -4, -2, 0][f]!;
      base.legs[0].lift = base.legs[1].lift = [1, 3, 1, 0][f]!;
      const wide = f % 2 === 1;
      base.arms[0] = { hx: wide ? -7 : -4, hy: wide ? -6 : -9 };
      base.arms[1] = { hx: wide ? 7 : 4, hy: wide ? -6 : -9 };
      base.toolArm = 0;
      return base;
    }
    case 'alert': {
      const f = i % 4;
      base.mark = f >= 1;
      base.shake = f === 2 ? 1 : 0;
      base.arms[1] = { hx: side ? 5 : 1, hy: side ? -2 : -10 };
      base.arms[0] = { hx: 0, hy: 10 };
      base.toolArm = 0;
      return base;
    }
  }
}

interface Look {
  gender: 'masculino' | 'feminino';
  skin: Color[]; hair: Color[]; helmet: Color[]; uniform: Color[]; pants: Color[]; boots: Color[]; badge: Color[];
  gloves: Color[]; hairStyle: string; glasses: boolean; hasGloves: boolean; tool: string; stripe: Color; stripeHi: Color;
  noHelmet: boolean; headphones: boolean; fringe: boolean; doctorCoat: boolean;
}

function lookOf(a: CharacterAppearance, style: CharacterArtStyle = {}): Look {
  const pick = <T>(arr: readonly T[], i: number) => arr[i] ?? arr[0]!;
  const uniform = ramp(pick(PALETTES.uniform, a.uniform));
  const hair = style.hairColor ? ramp(hex(style.hairColor)) : ramp(pick(PALETTES.hairColor, a.hairColor));
  return {
    gender: a.gender === 'feminino' ? 'feminino' : 'masculino',
    skin: ramp(pick(PALETTES.skin, a.skin)),
    hair,
    helmet: ramp(pick(PALETTES.helmet, a.helmet)),
    uniform,
    pants: uniform.map((c) => mix(c, INK, 0.28)),
    boots: ramp(pick(PALETTES.boots, a.boots)),
    badge: ramp(a.teamBadge),
    gloves: [DETAIL.glovesShadow, DETAIL.glovesShadow, DETAIL.glovesBase, mix(DETAIL.glovesBase, hex('#ffffff'), 0.25), mix(DETAIL.glovesBase, hex('#ffffff'), 0.45)],
    hairStyle: pick(PALETTES.hair, a.hair),
    glasses: a.ppe.glasses,
    hasGloves: a.ppe.gloves,
    tool: a.tool,
    stripe: DETAIL.reflective,
    stripeHi: DETAIL.reflectiveHi,
    noHelmet: style.noHelmet ?? false,
    headphones: style.headphones ?? false,
    fringe: style.fringe ?? false,
    doctorCoat: style.doctorCoat ?? false,
  };
}

/** Bloco sombreado (luz à esquerda). */
function block(r: Raster, x: number, y: number, w: number, h: number, rp: Color[]) {
  rect(r, x, y, w, h, rp[2]!);
  rect(r, x, y, 1, h, rp[3]!);
  rect(r, x + w - 1, y, 1, h, rp[1]!);
  rect(r, x, y + h - 1, w, 1, rp[1]!);
}

/** Membro espesso entre dois pontos (largura w). */
function limb(r: Raster, x0: number, y0: number, x1: number, y1: number, w: number, rp: Color[]) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    rect(r, x - Math.floor(w / 2), y, w, 1, rp[2]!);
    px(r, x - Math.floor(w / 2), y, rp[3]!);
    px(r, x - Math.floor(w / 2) + w - 1, y, rp[1]!);
  }
}

function hand(r: Raster, x: number, y: number, L: Look) {
  const c = L.hasGloves ? L.gloves : L.skin;
  rect(r, x - 1, y, 3, 3, c[2]!);
  px(r, x - 1, y, c[3]!);
  rect(r, x - 1, y + 2, 3, 1, c[1]!);
  if (L.hasGloves) px(r, x, y, c[4]!);
}

function stripes(r: Raster, x: number, w: number, ys: number[], L: Look) {
  for (const y of ys) { rect(r, x, y, w, 1, L.stripe); rect(r, x, y + 1, w, 1, mix(L.stripe, INK, 0.45)); px(r, x, y, L.stripeHi); }
}

function drawTool(r: Raster, x: number, y: number, L: Look, active: boolean, side: boolean) {
  switch (L.tool) {
    case 'prancheta': {
      const t = active ? 1 : 0;
      rect(r, x - 3, y - 2 - t, 7, 9, hex('#8a5a34'));
      rect(r, x - 2, y - 1 - t, 5, 7, hex('#eef0e6'));
      rect(r, x - 1, y - t, 3, 1, hex('#9aa3ab'));
      rect(r, x - 1, y + 2 - t, 3, 1, hex('#9aa3ab'));
      rect(r, x - 1, y - 3 - t, 3, 1, hex('#6f6f74'));
      break;
    }
    case 'radio': {
      rect(r, x - 2, y - 2, 4, 7, hex('#23282e'));
      rect(r, x - 1, y - 1, 2, 2, hex('#6aa7c4'));
      rect(r, x + 1, y - 5, 1, 4, hex('#3a424a'));
      px(r, x - 1, y + 2, DETAIL.hazard);
      break;
    }
    default: {
      // lanterna
      rect(r, x - 1, y - 1, 3, 6, hex('#2e3640'));
      rect(r, x - 2, y - 3, 5, 3, hex('#c9a227'));
      px(r, x, y - 3, DETAIL.spark);
      if (active || side) { px(r, x, y - 4, withDim(DETAIL.spark)); }
      break;
    }
  }
}
const withDim = (c: Color) => ((c & 0xffffff00) | 140) >>> 0;

function drawHairFront(r: Raster, cx: number, y: number, L: Look) {
  const h = L.hair;
  if (L.fringe) {
    rect(r, cx - 6, y + 1, 12, 3, h[2]!);
    rect(r, cx - 5, y + 3, 4, 2, h[2]!);
    rect(r, cx - 1, y + 3, 4, 1, h[1]!);
    rect(r, cx + 2, y + 3, 3, 2, h[2]!);
    px(r, cx - 4, y + 1, h[3]!); px(r, cx + 2, y + 1, h[3]!);
    rect(r, cx - 7, y + 3, 2, 7, h[2]!);
    rect(r, cx + 5, y + 3, 2, 7, h[2]!);
    return;
  }
  switch (L.hairStyle) {
    case 'Raspado': return;
    case 'Médio': rect(r, cx - 6, y + 2, 2, 5, h[2]!); rect(r, cx + 4, y + 2, 2, 5, h[2]!); px(r, cx - 6, y + 2, h[3]!); break;
    case 'Preso': rect(r, cx - 5, y + 2, 1, 4, h[2]!); rect(r, cx + 4, y + 2, 1, 4, h[2]!); break;
    case 'Coque': rect(r, cx - 6, y + 2, 2, 4, h[2]!); rect(r, cx + 4, y + 2, 2, 4, h[2]!); px(r, cx - 5, y + 2, h[3]!); break;
    case 'Longo':
      rect(r, cx - 7, y + 2, 2, 11, h[2]!); rect(r, cx + 5, y + 2, 2, 11, h[2]!);
      px(r, cx - 7, y + 3, h[3]!); px(r, cx + 6, y + 3, h[1]!);
      break;
    case 'Cacheado': rect(r, cx - 7, y + 1, 3, 5, h[2]!); rect(r, cx + 4, y + 1, 3, 5, h[2]!); px(r, cx - 7, y + 2, h[3]!); px(r, cx - 6, y + 4, h[1]!); px(r, cx + 6, y + 3, h[1]!); break;
    default:
      rect(r, cx - 5, y + 2, 1, L.gender === 'feminino' ? 5 : 3, h[2]!);
      rect(r, cx + 4, y + 2, 1, L.gender === 'feminino' ? 5 : 3, h[2]!);
      break;
  }
}

function drawHelmet(r: Raster, cx: number, y: number, L: Look, view: 'front' | 'back' | 'side', hasBolt: boolean) {
  const h = L.helmet;
  if (view === 'side') {
    // casquete de perfil + aba voltada para a direita
    disc(r, cx, y + 3, 6.2, 4.2, h[2]!);
    rect(r, cx - 6, y + 4, 12, 3, h[2]!);
    rect(r, cx - 6, y + 6, 14, 2, h[1]!);
    rect(r, cx - 5, y + 1, 7, 1, h[4]!);
    rect(r, cx - 4, y + 2, 2, 2, h[3]!);
    rect(r, cx + 3, y + 3, 3, 3, h[1]!);
    rect(r, cx - 6, y + 4, 1, 3, h[1]!);
    rect(r, cx + 1, y - 1, 1, 6, h[1]!); // nervura central
    if (hasBolt) { px(r, cx + 3, y + 4, BRAND_COLORS.petrol); px(r, cx + 4, y + 5, BRAND_COLORS.yellow); }
    return;
  }
  disc(r, cx, y + 3, 7, 4.4, h[2]!);
  rect(r, cx - 7, y + 4, 14, 3, h[2]!);
  rect(r, cx - 8, y + 6, 16, 2, h[1]!); // aba
  rect(r, cx - 4, y, 5, 1, h[4]!);
  rect(r, cx - 5, y + 1, 3, 2, h[3]!);
  rect(r, cx + 3, y + 2, 3, 4, h[1]!);
  rect(r, cx - 7, y + 6, 15, 1, h[2]!);
  rect(r, cx, y - 1, 1, 7, h[1]!); // nervura
  px(r, cx, y - 1, h[3]!);
  if (view === 'front' && hasBolt) {
    rect(r, cx - 2, y + 3, 5, 3, BRAND_COLORS.petrol);
    px(r, cx, y + 3, BRAND_COLORS.yellow); px(r, cx - 1, y + 4, BRAND_COLORS.yellow); px(r, cx, y + 4, BRAND_COLORS.yellow); px(r, cx - 1, y + 5, BRAND_COLORS.yellow);
  }
  if (view === 'back') rect(r, cx - 5, y + 6, 11, 1, h[0]!);
}

function drawHeadphones(r: Raster, cx: number, y: number, L: Look, view: 'front' | 'back' | 'side') {
  if (!L.headphones) return;
  const black = hex('#17191d');
  const edge = hex('#343a40');
  const shine = hex('#747d82');
  if (view === 'side') {
    rect(r, cx - 7, y + 2, 3, 8, black);
    rect(r, cx - 6, y + 3, 1, 5, edge);
    rect(r, cx - 6, y + 5, 1, 2, shine);
    rect(r, cx - 5, y, 7, 2, black);
    px(r, cx - 3, y, edge);
    return;
  }
  rect(r, cx - 5, y, 10, 2, black);
  rect(r, cx - 4, y - 1, 8, 1, edge);
  rect(r, cx - 9, y + 3, 3, 7, black);
  rect(r, cx + 6, y + 3, 3, 7, black);
  rect(r, cx - 8, y + 4, 1, 4, shine);
  rect(r, cx + 7, y + 4, 1, 4, edge);
  px(r, cx - 7, y + 6, edge);
  px(r, cx + 7, y + 6, shine);
}

function drawDoctorBlouse(r: Raster, cx: number, y: number, L: Look, side = false) {
  if (!L.doctorCoat) return;
  const green = ramp(hex('#13a765'));
  if (side) {
    rect(r, cx + 1, y + 3, 2, 7, green[2]!);
    px(r, cx + 1, y + 4, green[4]!);
    return;
  }
  rect(r, cx - 2, y + 3, 4, 8, green[2]!);
  rect(r, cx - 1, y + 3, 1, 7, green[4]!);
  rect(r, cx + 1, y + 3, 1, 7, green[1]!);
  // Jaleco aberto: lapelas claras emolduram a blusa verde.
  rect(r, cx - 4, y + 2, 2, 7, L.uniform[3]!);
  rect(r, cx + 3, y + 2, 2, 7, L.uniform[1]!);
}

function drawFront(r: Raster, L: Look, p: Pose, up: boolean, anim: CharAnim) {
  const cx = 16;
  const b = p.bob + (p.shake ?? 0) * 0;
  const sx = p.shake ?? 0;
  // pernas
  const legTop = 30;
  [0, 1].forEach((k) => {
    const lx = k === 0 ? 11 : 17;
    const lift = Math.round(p.legs[k]!.lift);
    const bottom = 44 - lift;
    block(r, lx, legTop, 4, bottom - legTop, L.pants);
    // botina
    block(r, lx - 1, bottom - 4, 6, 4, L.boots);
    rect(r, lx - 1, bottom - 1, 6, 1, INK);
    rect(r, lx, bottom - 4, 4, 1, L.boots[3]!);
  });
  if (anim === 'celebrate' || anim === 'walk') rect(r, 15, legTop, 2, 10, mix(L.pants[0]!, INK, 0.5));
  // braços (atrás do tronco nas bordas)
  const sy = 19 + b;
  const fem = L.gender === 'feminino';
  const armW = fem ? 3 : 4;
  const arms = p.arms;
  const armPos = [{ x: (fem ? 9 : 8) + sx, ...arms[0] }, { x: (fem ? 22 : 23) + sx, ...arms[1] }];
  armPos.forEach((a, k) => {
    const hx = a.x + (k === 0 ? a.hx : a.hx);
    limb(r, a.x, sy, hx, sy + a.hy - (a.hy > 0 ? 3 : 0), armW, L.uniform);
    hand(r, hx, sy + a.hy - 3, L);
  });
  // tronco (silhueta mais acinturada e ombros suaves para feminino; mais larga para masculino)
  if (fem) {
    block(r, 11 + sx, 18 + b, 10, 12, L.uniform);
    rect(r, 10 + sx, 18 + b, 12, 3, L.uniform[2]!);
    rect(r, 10 + sx, 18 + b, 1, 3, L.uniform[3]!);
    rect(r, 21 + sx, 18 + b, 1, 3, L.uniform[1]!);
    if (!L.doctorCoat) stripes(r, 11 + sx, 10, [22 + b, 26 + b], L);
    drawDoctorBlouse(r, 16 + sx, 18 + b, L);
    rect(r, 11 + sx, 29 + b, 10, 2, hex('#2a2420')); // cinto
  } else {
    block(r, 10 + sx, 18 + b, 12, 12, L.uniform);
    rect(r, 9 + sx, 18 + b, 14, 2, L.uniform[2]!);
    rect(r, 9 + sx, 18 + b, 1, 2, L.uniform[3]!);
    rect(r, 22 + sx, 18 + b, 1, 2, L.uniform[1]!);
    if (!L.doctorCoat) stripes(r, 10 + sx, 12, [22 + b, 26 + b], L);
    drawDoctorBlouse(r, 16 + sx, 18 + b, L);
    rect(r, 10 + sx, 29 + b, 12, 2, hex('#2a2420')); // cinto
  }
  px(r, 15 + sx, 29 + b, hex('#b99a3c')); px(r, 16 + sx, 29 + b, hex('#b99a3c'));
  if (!up) {
    // gola + crachá/distintivo
    rect(r, 13 + sx, 18 + b, 6, 2, mix(L.uniform[1]!, INK, 0.25));
    rect(r, 15 + sx, 18 + b, 2, 1, L.skin[1]!);
    rect(r, 12 + sx, 21 + b, 3, 3, L.badge[2]!);
    px(r, 12 + sx, 21 + b, L.badge[4]!);
    rect(r, 12 + sx, 23 + b, 3, 1, L.badge[1]!);
    if (fem && L.hairStyle === 'Longo') {
      rect(r, 10 + sx, 16 + b, 2, 6, L.hair[2]!);
      rect(r, 20 + sx, 16 + b, 2, 6, L.hair[2]!);
    }
  } else {
    rect(r, 13 + sx, 18 + b, 6, 1, mix(L.uniform[1]!, INK, 0.25));
  }
  // cabeça
  const hy = 7 + b;
  if (!up) {
    block(r, 12 + sx, hy + 6, 8, 6, L.skin);
    rect(r, 13 + sx, hy + 10, 6, 1, L.skin[1]!);
    rect(r, 14 + sx, hy + 11, 4, 1, L.skin[1]!);
    // olhos, rubor feminino discreto e boca
    px(r, 14 + sx, hy + 8, DETAIL.eye); px(r, 17 + sx, hy + 8, DETAIL.eye);
    if (fem) {
      px(r, 13 + sx, hy + 7, L.hair[1]!); px(r, 18 + sx, hy + 7, L.hair[1]!);
      const blush = mix(L.skin[2]!, hex('#e06c75'), 0.42);
      px(r, 13 + sx, hy + 9, blush); px(r, 18 + sx, hy + 9, blush);
      px(r, 15 + sx, hy + 10, mix(DETAIL.mouth, hex('#c4555e'), 0.5));
      px(r, 16 + sx, hy + 10, mix(DETAIL.mouth, hex('#c4555e'), 0.5));
    } else {
      px(r, 15 + sx, hy + 10, DETAIL.mouth); px(r, 16 + sx, hy + 10, DETAIL.mouth);
    }
    drawHairFront(r, cx + sx, hy + 3, L);
    if (L.glasses) {
      rect(r, 12 + sx, hy + 7, 8, 3, DETAIL.glassesFrame);
      rect(r, 13 + sx, hy + 8, 2, 1, DETAIL.glassesLens); rect(r, 17 + sx, hy + 8, 2, 1, DETAIL.glassesLens);
    }
    if (!L.noHelmet) drawHelmet(r, cx + sx, hy, L, 'front', true);
    drawHeadphones(r, cx + sx, hy + 1, L, 'front');
  } else {
    block(r, 12 + sx, hy + 6, 8, 6, L.hair);
    rect(r, 13 + sx, hy + 11, 6, 1, L.skin[1]!);
    if (L.hairStyle === 'Médio' || L.hairStyle === 'Cacheado') rect(r, 11 + sx, hy + 6, 10, 6, L.hair[2]!);
    if (L.hairStyle === 'Longo' || (fem && L.hairStyle === 'Curto')) {
      rect(r, 11 + sx, hy + 6, 10, L.hairStyle === 'Longo' ? 12 : 7, L.hair[2]!);
      if (L.hairStyle === 'Longo') rect(r, 12 + sx, hy + 18, 8, 2, L.hair[1]!);
    }
    if (L.hairStyle === 'Preso') rect(r, 15 + sx, hy + 9, 2, 5, L.hair[2]!);
    if (L.hairStyle === 'Coque') {
      disc(r, 16 + sx, hy + 9, 3, 2.5, L.hair[2]!);
      px(r, 15 + sx, hy + 8, L.hair[3]!);
    }
    if (!L.noHelmet) drawHelmet(r, cx + sx, hy, L, 'back', false);
    drawHeadphones(r, cx + sx, hy + 1, L, 'back');
  }
  if (p.mark) drawAlertMark(r, 16 + sx, 1);
  // ferramenta
  if (!up || p.toolArm === 0) drawToolFront(r, L, p, armPos, up);
}

function drawToolFront(r: Raster, L: Look, p: Pose, arms: { x: number; hx: number; hy: number }[], up: boolean) {
  if (L.doctorCoat) return;
  const a = arms[p.toolArm]!;
  const sy = 19 + p.bob;
  if (L.tool === 'prancheta' && !p.toolActive && p.toolArm === 1 && !up) {
    drawTool(r, a.x + a.hx + (p.toolArm === 1 ? 1 : -1), sy + a.hy - 6, L, false, false);
    hand(r, a.x + a.hx, sy + a.hy - 3, L);
  } else if (p.toolActive || p.toolArm === 0 && !up) {
    drawTool(r, a.x + a.hx, sy + a.hy - 6, L, !!p.toolActive, false);
    hand(r, a.x + a.hx, sy + a.hy - 3, L);
  } else if (L.tool === 'radio') {
    // rádio preso ao ombro
    drawTool(r, 20, 22 + p.bob, L, false, false);
  } else if (L.tool === 'lanterna') {
    drawTool(r, up ? 19 : 12, 31 + p.bob, L, false, false);
  } else if (up) {
    rect(r, 12, 30 + p.bob, 3, 4, hex('#3a3f45'));
  }
}

function drawAlertMark(r: Raster, x: number, y: number) {
  rect(r, x - 1, y, 3, 1, hex('#7a1d20'));
  rect(r, x - 1, y + 1, 3, 3, DETAIL.hazard);
  rect(r, x, y + 1, 1, 3, hex('#fff4b8'));
  rect(r, x - 1, y + 4, 3, 1, DETAIL.hazard);
  rect(r, x, y + 5, 1, 1, hex('#7a1d20'));
  px(r, x, y + 4, hex('#7a1d20'));
}

function drawSide(r: Raster, L: Look, p: Pose, anim: CharAnim) {
  const cx = 16;
  const b = p.bob;
  const sx = p.shake ?? 0;
  const drawLeg = (k: number, back: boolean) => {
    const lift = Math.round(p.legs[k]!.lift);
    const dx = p.legs[k]!.dx;
    const bottom = 44 - lift;
    const lx = 13 + dx;
    const col = back ? L.pants.map((c) => mix(c, INK, 0.2)) : L.pants;
    const bt = back ? L.boots.map((c) => mix(c, INK, 0.2)) : L.boots;
    block(r, lx, 30, 5, bottom - 30, col);
    // calçado com bico para a direita
    block(r, lx - 1, bottom - 4, 8, 4, bt);
    rect(r, lx - 1, bottom - 1, 8, 1, INK);
    rect(r, lx, bottom - 4, 5, 1, bt[3]!);
  };
  drawLeg(0, true);
  // braço distante
  const sy = 19 + b;
  const far = p.arms[0];
  limb(r, 15 + sx, sy, 15 + far.hx + sx, sy + far.hy - 3, 4, L.uniform.map((c) => mix(c, INK, 0.2)));
  hand(r, 15 + far.hx + sx, sy + far.hy - 3, { ...L, gloves: L.gloves.map((c) => mix(c, INK, 0.2)) });
  // mochila/cinto atrás + tronco
  const torsoW = L.gender === 'feminino' ? 8 : 9;
  block(r, 12 + sx, 18 + b, torsoW, 12, L.uniform);
  rect(r, 12 + sx, 18 + b, torsoW, 2, L.uniform[2]!);
  if (!L.doctorCoat) stripes(r, 12 + sx, torsoW, [22 + b, 26 + b], L);
  drawDoctorBlouse(r, 16 + sx, 18 + b, L, true);
  rect(r, 12 + sx, 29 + b, torsoW, 2, hex('#2a2420'));
  px(r, 11 + torsoW + sx, 29 + b, hex('#b99a3c'));
  rect(r, 13 + sx, 18 + b, 6, 1, mix(L.uniform[1]!, INK, 0.25));
  drawLeg(1, false);
  // cabeça de perfil
  const hy = 7 + b;
  block(r, 12 + sx, hy + 5, 8, 7, L.skin);
  rect(r, 19 + sx, hy + 8, 2, 2, L.skin[2]!); // nariz
  rect(r, 20 + sx, hy + 9, 1, 1, L.skin[1]!);
  px(r, 18 + sx, hy + 8, DETAIL.eye);
  if (L.gender === 'feminino') px(r, 17 + sx, hy + 9, mix(L.skin[2]!, hex('#e06c75'), 0.42));
  px(r, 18 + sx, hy + 11, DETAIL.mouth);
  rect(r, 12 + sx, hy + 5, 4, 7, L.hair[2]!); // cabelo atrás
  if (L.hairStyle === 'Raspado') rect(r, 12 + sx, hy + 5, 4, 7, L.skin[1]!);
  if (L.hairStyle === 'Preso') { rect(r, 10 + sx, hy + 8, 3, 5, L.hair[2]!); px(r, 10 + sx, hy + 12, L.hair[1]!); }
  if (L.hairStyle === 'Coque') { rect(r, 9 + sx, hy + 5, 4, 4, L.hair[2]!); px(r, 9 + sx, hy + 6, L.hair[3]!); }
  if (L.hairStyle === 'Longo') { rect(r, 10 + sx, hy + 5, 4, 12, L.hair[2]!); px(r, 10 + sx, hy + 9, L.hair[3]!); }
  if (L.hairStyle === 'Cacheado') { rect(r, 10 + sx, hy + 5, 3, 6, L.hair[2]!); px(r, 10 + sx, hy + 6, L.hair[3]!); }
  if (L.hairStyle === 'Médio') rect(r, 11 + sx, hy + 6, 3, 6, L.hair[2]!);
  rect(r, 14 + sx, hy + 10, 4, 1, L.skin[1]!);
  if (L.glasses) { rect(r, 16 + sx, hy + 7, 5, 3, DETAIL.glassesFrame); rect(r, 18 + sx, hy + 8, 2, 1, DETAIL.glassesLens); }
  if (!L.noHelmet) drawHelmet(r, cx + sx, hy, L, 'side', true);
  drawHeadphones(r, cx + sx, hy + 1, L, 'side');
  // braço próximo (sobre o tronco)
  const near = p.arms[1];
  limb(r, 16 + sx, sy, 16 + near.hx + sx, sy + near.hy - 3, 4, L.uniform);
  rect(r, 14 + sx + Math.min(0, near.hx), sy + 3, 4, 1, L.stripe);
  hand(r, 16 + near.hx + sx, sy + near.hy - 3, L);
  if (p.toolActive || p.toolArm === 0 || anim === 'idle' || anim === 'walk') {
    if (L.tool === 'prancheta' || p.toolActive) drawTool(r, 17 + near.hx + 3 + sx, sy + near.hy - 6, L, !!p.toolActive, true);
    else if (L.tool === 'radio') drawTool(r, 14 + sx, 22 + b, L, false, true);
    else drawTool(r, 13 + sx, 31 + b, L, false, true);
  }
  if (p.mark) drawAlertMark(r, 16 + sx, 1);
}

/** Desenha UM quadro (32x48) sem contorno/sombra de piso finais. */
function frameRaster(L: Look, dir: Direction, anim: CharAnim, i: number): MemoryRaster {
  const f = createRaster(CHAR_W, CHAR_H);
  const side = dir === 'left' || dir === 'right';
  const pose = poseFor(anim, i, side);
  shadowEllipse(f, 16, 44, 9, 2.4, SHADOW);
  const body = createRaster(CHAR_W, CHAR_H);
  if (side) drawSide(body, L, pose, anim);
  else drawFront(body, L, pose, dir === 'up', anim);
  outlineSilhouette(body, INK);
  const out = dir === 'left' ? mirrorX(body) : body;
  // sombra por baixo do corpo
  const merged = createRaster(CHAR_W, CHAR_H);
  mergeInto(merged, f);
  mergeInto(merged, out);
  return merged;
}

function mergeInto(dst: Raster, src: Raster) {
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const c = src.getPixel(x, y);
    if ((c & 255) !== 0) dst.blendPixel(x, y, c);
  }
}

/** Gera a spritesheet completa (CHAR_COLS x CHAR_ROWS quadros) de uma aparência. */
export function generateCharacterSheet(appearance: CharacterAppearance, style: CharacterArtStyle = {}): MemoryRaster {
  const L = lookOf(appearance, style);
  const sheet = createRaster(CHAR_COLS * CHAR_W, CHAR_ROWS * CHAR_H);
  CHAR_DIRS.forEach((dir, row) => {
    for (const anim of CHAR_ANIM_NAMES) {
      const def = CHAR_ANIMS[anim];
      for (let i = 0; i < def.count; i++) {
        const fr = frameRaster(L, dir, anim, i);
        const ox = (def.start + i) * CHAR_W, oy = row * CHAR_H;
        for (let y = 0; y < CHAR_H; y++) for (let x = 0; x < CHAR_W; x++) {
          const c = fr.getPixel(x, y);
          if ((c & 255) !== 0) sheet.setPixel(ox + x, oy + y, c);
        }
      }
    }
  });
  return sheet;
}

/** Quadro único (prévia, testes, ícones). */
export function generateCharacterFrame(appearance: CharacterAppearance, dir: Direction, anim: CharAnim, i: number, style: CharacterArtStyle = {}): MemoryRaster {
  return frameRaster(lookOf(appearance, style), dir, anim, i);
}

/** Cor representativa do capacete (testes de EPI e minimapa). */
export function helmetBaseColor(appearance: CharacterAppearance): Color {
  return lookOf(appearance).helmet[2]!;
}
export function bootsBaseColor(appearance: CharacterAppearance): Color {
  return lookOf(appearance).boots[2]!;
}

