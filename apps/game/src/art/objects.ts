import { mix } from './color';
import { disc, hline, line, outlineSilhouette, polygon, rect, rectOutline, shadowEllipse, vline } from './paint';
import { BRAND_COLORS, DETAIL, INK, RAMPS, SHADOW } from './palette';
import { createRaster, hex, withAlpha, type MemoryRaster, type Raster } from './raster';

/**
 * Estruturas elétricas reconhecíveis (ilustrativas): postes com cruzeta, isoladores, transformador,
 * chave fusível, para-raios, luminárias e refletores. Todos os sprites são ancorados na base.
 */

export const POLE_W = 64;
export const POLE_H = 124;
/** Âncora (px) da base do poste dentro do sprite. */
export const POLE_BASE = { x: 32, y: 116 };
/** Pontos de fixação dos condutores (relativos à base do poste). */
export const POLE_ATTACH = [{ dx: -20, dy: -103 }, { dx: 0, dy: -107 }, { dx: 20, dy: -103 }] as const;

const CONC = RAMPS.polecrete;
const WOOD = RAMPS.wood;
const PORC = RAMPS.porcelain;
const STEEL = RAMPS.steel;

/** Fuste de poste de concreto (seção circular com degradê). */
function shaft(r: Raster, cx: number, top: number, bottom: number, w = 8) {
  for (let y = top; y <= bottom; y++) {
    const taper = y > bottom - 22 ? Math.round(((y - (bottom - 22)) / 22) * 2) : 0;
    const ww = w + taper, x0 = cx - Math.floor(ww / 2);
    rect(r, x0, y, ww, 1, CONC[2]!);
    rect(r, x0, y, 2, 1, CONC[4]!);
    rect(r, x0 + 2, y, 1, 1, CONC[3]!);
    rect(r, x0 + ww - 2, y, 1, 1, CONC[1]!);
    rect(r, x0 + ww - 1, y, 1, 1, CONC[0]!);
    if ((y - top) % 18 === 0) rect(r, x0, y, ww, 1, CONC[1]!);
  }
}

export function paintInsulator(r: Raster, cx: number, y: number, k = 1) {
  // topo escuro, saias de porcelana e pino de aço
  const rows: [number, number, number][] = [[3, 2, 0], [7, 2, 1], [3, 1, 2], [9, 2, 3], [3, 1, 4], [11, 2, 5]];
  let yy = y;
  for (const [w, h, i] of rows) {
    const ww = w * k, hh = h * k, x0 = cx - Math.floor(ww / 2);
    const base = i === 0 ? PORC[1]! : PORC[3]!;
    rect(r, x0, yy, ww, hh, base);
    rect(r, x0, yy, Math.max(1, Math.floor(ww / 4)), hh, PORC[4]!);
    rect(r, x0 + ww - Math.max(1, Math.floor(ww / 4)), yy, Math.max(1, Math.floor(ww / 4)), hh, PORC[1]!);
    rect(r, x0, yy + hh - 1, ww, 1, PORC[0]!);
    yy += hh;
  }
  rect(r, cx - k, yy, 3 * k, 2 * k, STEEL[1]!);
  rect(r, cx - k, yy, k, 2 * k, STEEL[3]!);
}

export function paintFuse(r: Raster, x: number, y: number, k = 1) {
  const len = 14 * k;
  for (let i = 0; i < len; i++) {
    const xx = x + Math.round((i / len) * 3 * k);
    rect(r, xx - k, y + i, 3 * k, 1, i < k * 1.5 || i > len - k * 1.5 ? DETAIL.copper : PORC[3]!);
    px1(r, xx - k, y + i, PORC[4]!);
    px1(r, xx + 2 * k - 1, y + i, PORC[1]!);
  }
  rect(r, x - 2 * k, y - k, 3 * k, k, STEEL[2]!); // suporte
  rect(r, x - 3 * k, y - k * 2, k, 3 * k, STEEL[1]!);
  disc(r, x + 3 * k, y + len, 1.5 * k, 1.2 * k, DETAIL.copper);
}

const px1 = (r: Raster, x: number, y: number, c: number) => r.setPixel(x, y, c);

export function paintArrester(r: Raster, cx: number, y: number, k = 1) {
  const h = 11 * k, w = 4 * k;
  const x0 = cx - Math.floor(w / 2);
  rect(r, x0, y, w, h, hex('#5f7a62'));
  rect(r, x0, y, k, h, hex('#86a38a'));
  rect(r, x0 + w - k, y, k, h, hex('#3d5441'));
  for (let i = 1; i < 4; i++) rect(r, x0 - k, y + i * 3 * k - k, w + 2 * k, k, hex('#46604a'));
  rect(r, x0 - k, y - 2 * k, w + 2 * k, 2 * k, STEEL[2]!);
  rect(r, x0 - k, y + h, w + 2 * k, k, STEEL[1]!);
}

export function paintTransformer(r: Raster, cx: number, y: number, k = 1) {
  const w = 16 * k, h = 20 * k;
  const x0 = cx - Math.floor(w / 2);
  const T = RAMPS.transformerGrey;
  // buchas de alta (porcelana) e baixa
  for (const bx of [x0 + 3 * k, x0 + w - 5 * k]) { rect(r, bx, y - 7 * k, 2 * k, 7 * k, PORC[3]!); rect(r, bx - k, y - 5 * k, 4 * k, k, PORC[2]!); rect(r, bx - k, y - 3 * k, 4 * k, k, PORC[2]!); rect(r, bx, y - 7 * k, k, 7 * k, PORC[4]!); }
  rect(r, cx - k, y - 4 * k, 2 * k, 4 * k, RAMPS.metal[2]!);
  // tampa e tanque
  rect(r, x0 - k, y, w + 2 * k, 3 * k, T[3]!);
  rect(r, x0 - k, y, w + 2 * k, k, T[4]!);
  rect(r, x0, y + 3 * k, w, h - 3 * k, T[2]!);
  rect(r, x0, y + 3 * k, 3 * k, h - 3 * k, T[3]!);
  rect(r, x0 + w - 3 * k, y + 3 * k, 3 * k, h - 3 * k, T[1]!);
  rect(r, x0 + w - k, y + 3 * k, k, h - 3 * k, T[0]!);
  rect(r, x0, y + h - k, w, k, T[0]!);
  rect(r, x0, y + 8 * k, w, k, T[1]!); rect(r, x0, y + 14 * k, w, k, T[1]!);
  rect(r, cx - 3 * k, y + 10 * k, 6 * k, 3 * k, BRAND_COLORS.yellow); // placa de identificação
  rect(r, cx - 3 * k, y + 12 * k, 6 * k, k, BRAND_COLORS.yellowDark);
  rectOutline(r, x0 - k, y, w + 2 * k, h, INK);
}

function paintCrossarm(r: Raster, cx: number, y: number, len: number) {
  const x0 = cx - Math.floor(len / 2);
  rect(r, x0, y, len, 5, WOOD[2]!);
  rect(r, x0, y, len, 1, WOOD[3]!);
  rect(r, x0, y + 4, len, 1, WOOD[1]!);
  rect(r, x0, y, 1, 5, WOOD[0]!); rect(r, x0 + len - 1, y, 1, 5, WOOD[0]!);
  // mãos-francesas
  line(r, cx - 6, y + 19, x0 + 8, y + 5, STEEL[2]!);
  line(r, cx - 5, y + 19, x0 + 9, y + 5, STEEL[1]!);
  line(r, cx + 6, y + 19, x0 + len - 8, y + 5, STEEL[2]!);
  line(r, cx + 5, y + 19, x0 + len - 9, y + 5, STEEL[1]!);
  rect(r, cx - 5, y - 1, 11, 7, CONC[1]!); rect(r, cx - 4, y, 9, 5, STEEL[2]!); // cinta de fixação
  rect(r, cx - 4, y, 9, 1, STEEL[4]!);
}

function groundShadow(r: Raster, bx: number, by: number, len: number) {
  polygon(r, [[bx - 4, by - 1], [bx + 4, by - 1], [bx + len, by + 3], [bx + len - 6, by + 5], [bx, by + 3]], withAlpha(hex('#0a1620'), 70));
  shadowEllipse(r, bx, by, 8, 3, SHADOW);
}

export function generatePole(kind: 'normal' | 'trafo'): MemoryRaster {
  const r = createRaster(POLE_W, POLE_H);
  const { x: cx, y: base } = POLE_BASE;
  groundShadow(r, cx, base, 30);
  shaft(r, cx, 22, base, 8);
  rect(r, cx - 6, base - 1, 13, 2, CONC[1]!); // sapata
  paintCrossarm(r, cx, 24, 46);
  // isoladores de pino (3 fases)
  paintInsulator(r, cx, 13);
  paintInsulator(r, cx - 20, 17);
  paintInsulator(r, cx + 20, 17);
  // identificação do poste
  rect(r, cx - 3, base - 38, 7, 8, BRAND_COLORS.yellow); rect(r, cx - 2, base - 36, 5, 1, INK); rect(r, cx - 2, base - 34, 3, 1, INK);
  if (kind === 'trafo') {
    // chave fusível pendurada na cruzeta, para-raios e transformador
    paintFuse(r, cx + 16, 30);
    paintArrester(r, cx - 14, 36);
    paintTransformer(r, cx + 9, 52);
    line(r, cx + 4, 51, cx + 1, 30, INK); line(r, cx + 13, 51, cx + 18, 42, INK);
    line(r, cx - 14, 47, cx - 14, base - 4, hex('#6a7a52')); // aterramento
  } else {
    rect(r, cx + 4, 40, 3, 6, RAMPS.metal[1]!); // eletroduto/placa
    vline(r, cx + 4, 40, base - 10, RAMPS.metal[1]!);
  }
  outlineSilhouette(r, INK, undefined, 200);
  return r;
}

export function generateLamp(): MemoryRaster {
  const r = createRaster(44, 72);
  const bx = 14, base = 66;
  shadowEllipse(r, bx + 3, base, 7, 3, SHADOW);
  polygon(r, [[bx - 2, base - 1], [bx + 2, base - 1], [bx + 24, base + 2], [bx + 18, base + 4]], withAlpha(hex('#0a1620'), 56));
  for (let y = 12; y <= base; y++) { rect(r, bx - 2, y, 4, 1, STEEL[2]!); r.setPixel(bx - 2, y, STEEL[4]!); r.setPixel(bx + 1, y, STEEL[0]!); }
  rect(r, bx - 4, base - 3, 8, 3, STEEL[1]!);
  // braço curvo e luminária
  for (let i = 0; i < 18; i++) { const y = 12 - Math.round(Math.sin((i / 18) * Math.PI * 0.6) * 4); rect(r, bx + i, y, 1, 3, STEEL[2]!); r.setPixel(bx + i, y, STEEL[4]!); }
  rect(r, bx + 14, 11, 14, 5, STEEL[3]!); rect(r, bx + 14, 11, 14, 1, STEEL[4]!); rect(r, bx + 14, 15, 14, 1, STEEL[0]!);
  rect(r, bx + 16, 16, 10, 2, DETAIL.lampOn);
  outlineSilhouette(r, INK, undefined, 200);
  return r;
}

export function generateFloodlight(): MemoryRaster {
  const r = createRaster(56, 112);
  const bx = 24, base = 106;
  shadowEllipse(r, bx + 4, base, 10, 4, SHADOW);
  polygon(r, [[bx - 3, base - 1], [bx + 3, base - 1], [bx + 30, base + 3], [bx + 22, base + 5]], withAlpha(hex('#0a1620'), 56));
  for (let y = 22; y <= base; y++) { rect(r, bx - 3, y, 6, 1, STEEL[2]!); r.setPixel(bx - 3, y, STEEL[4]!); r.setPixel(bx + 2, y, STEEL[0]!); }
  for (let y = 30; y < base - 6; y += 14) { line(r, bx - 3, y, bx + 2, y + 14, STEEL[1]!); line(r, bx + 2, y, bx - 3, y + 14, STEEL[1]!); }
  rect(r, bx - 6, base - 4, 12, 4, STEEL[1]!);
  rect(r, bx - 16, 16, 34, 4, STEEL[3]!); rect(r, bx - 16, 16, 34, 1, STEEL[4]!);
  for (const dx of [-14, -4, 6, 14]) { rect(r, bx + dx - 3, 20, 7, 6, STEEL[1]!); rect(r, bx + dx - 3, 20, 7, 1, STEEL[3]!); rect(r, bx + dx - 2, 24, 5, 2, DETAIL.lampOn); }
  outlineSilhouette(r, INK, undefined, 200);
  return r;
}

export const STRUCTURE_W = 112;
export const STRUCTURE_H = 184;
export const STRUCTURE_BASE = { x: 56, y: 172 };

/** Estrutura demonstrativa A: poste com 2 cruzetas, isoladores, chaves fusíveis, para-raios e transformador. */
export function generateStructureA(): MemoryRaster {
  const r = createRaster(STRUCTURE_W, STRUCTURE_H);
  const { x: cx, y: base } = STRUCTURE_BASE;
  // base de concreto com faixa de sinalização
  disc(r, cx, base + 2, 38, 8, hex('#9d988d')); disc(r, cx, base + 1, 36, 7, hex('#b9b4a7'));
  for (let i = -34; i < 34; i += 10) polygon(r, [[cx + i, base + 6], [cx + i + 5, base + 6], [cx + i + 8, base - 3], [cx + i + 3, base - 3]], withAlpha(BRAND_COLORS.yellow, 230));
  disc(r, cx, base - 1, 22, 5, hex('#c9c4b7'));
  polygon(r, [[cx - 4, base - 1], [cx + 4, base - 1], [cx + 52, base + 6], [cx + 42, base + 10], [cx + 8, base + 4]], withAlpha(hex('#0a1620'), 64));
  shaft(r, cx, 20, base - 2, 10);
  paintCrossarm(r, cx, 22, 60);
  paintInsulator(r, cx, 10);
  paintInsulator(r, cx - 26, 15);
  paintInsulator(r, cx + 26, 15);
  // segunda cruzeta (derivação) com chaves fusíveis
  rect(r, cx - 24, 62, 48, 5, WOOD[2]!); rect(r, cx - 24, 62, 48, 1, WOOD[3]!); rect(r, cx - 24, 66, 48, 1, WOOD[1]!);
  rect(r, cx - 5, 61, 11, 7, STEEL[2]!);
  for (const dx of [-18, 0, 18]) paintFuse(r, cx + dx, 69, 1);
  paintArrester(r, cx - 30, 52);
  paintArrester(r, cx + 30, 52);
  line(r, cx - 30, 64, cx - 30, base - 8, hex('#6a7a52'));
  // transformador no poste (lado direito) e ligações
  paintTransformer(r, cx + 22, 98);
  paintTransformer(r, cx - 22, 98);
  line(r, cx - 18, 97, cx - 16, 80, INK); line(r, cx + 26, 97, cx + 18, 80, INK);
  // conduítes e placas
  vline(r, cx + 5, 82, base - 10, RAMPS.metal[1]!);
  rect(r, cx - 4, base - 44, 9, 10, BRAND_COLORS.yellow); rect(r, cx - 3, base - 42, 7, 1, INK); rect(r, cx - 3, base - 40, 5, 1, INK); rect(r, cx - 3, base - 38, 6, 1, INK);
  outlineSilhouette(r, INK, undefined, 200);
  return r;
}

/** Ícones 48x48 de cada componente do Visualizador Técnico (chaves cmp_* de StructureComponent.sprite). */
export function generateComponentIcon(key: string): MemoryRaster {
  const r = createRaster(48, 48);
  const bg = mix(hex('#1c2b38'), hex('#26405a'), 0.5);
  disc(r, 24, 24, 23, 23, bg);
  switch (key) {
    case 'cmp_poste': shaft(r, 24, 4, 42, 12); break;
    case 'cmp_cruzeta': {
      rect(r, 4, 16, 40, 7, WOOD[2]!); rect(r, 4, 16, 40, 2, WOOD[3]!); rect(r, 4, 22, 40, 1, WOOD[1]!);
      shaft(r, 24, 4, 44, 8); rect(r, 18, 15, 12, 9, STEEL[2]!);
      line(r, 22, 36, 10, 23, STEEL[3]!); line(r, 26, 36, 38, 23, STEEL[3]!);
      break;
    }
    case 'cmp_isolador': paintInsulator(r, 24, 6, 2); break;
    case 'cmp_condutor': {
      for (let i = 0; i < 3; i++) { line(r, 4, 14 + i * 8, 44, 24 + i * 4, i === 1 ? STEEL[4]! : STEEL[3]!); line(r, 4, 15 + i * 8, 44, 25 + i * 4, STEEL[1]!); }
      for (let x = 8; x < 44; x += 6) hline(r, x, x + 1, 17 + Math.round((x / 44) * 11), DETAIL.copper);
      break;
    }
    case 'cmp_pararaios': paintArrester(r, 24, 12, 3); break;
    case 'cmp_chave': paintFuse(r, 18, 8, 2); break;
    case 'cmp_trafo': paintTransformer(r, 24, 14, 1); disc(r, 24, 24, 0, 0, bg); break;
    default: throw new Error(`Componente desconhecido: ${key}`);
  }
  outlineSilhouette(r, INK, undefined, 200);
  return r;
}

export const COMPONENT_KEYS = ['cmp_poste', 'cmp_cruzeta', 'cmp_isolador', 'cmp_condutor', 'cmp_pararaios', 'cmp_chave', 'cmp_trafo'] as const;
