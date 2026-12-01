import { mix, ramp } from './color';
import { hash2 } from './noise';
import { drawText, measureText } from './font';
import { disc, hline, rect, rectOutline, vline } from './paint';
import { BRAND_COLORS, DETAIL, INK, RAMPS, WHITE } from './palette';
import { createRaster, hex, withAlpha, type Color, type MemoryRaster, type Raster } from './raster';

/**
 * Edifícios em perspectiva 3/4: telhado visto de cima (faixa superior) e fachada frontal
 * (faixa inferior) com porta, janelas e placa. A imagem tem a largura da área do prédio
 * (w*32) + SHADOW_W de sombra à direita, e a altura exata da área (h*32).
 */
export const SHADOW_W = 14;

export type BuildingStyle = 'standard' | 'industrial' | 'garage' | 'house' | 'office' | 'store' | 'clinic';

export interface BuildingSpec {
  id: string;
  label: string;
  /** tamanho em tiles */
  w: number;
  h: number;
  roof: string;
  wall: string;
  /** coluna (em px, relativa ao prédio) do centro da porta */
  doorCenterX: number;
  style: BuildingStyle;
  showSign: boolean;
}

export function buildingStyleFor(id: string): BuildingStyle {
  if (id === 'consultorio') return 'clinic';
  if (id === 'garagem' || id === 'almox') return 'garage';
  if (id === 'casa_comando') return 'industrial';
  if (id.startsWith('casa')) return 'house';
  if (id.startsWith('predio_')) return id.includes('Mercado') || id.includes('Loja') ? 'store' : id.includes('Galp') ? 'industrial' : 'office';
  return 'standard';
}

function drawRoof(r: Raster, W: number, roofH: number, roof: string, style: BuildingStyle, seed: number) {
  const R = ramp(mix(hex(roof), hex("#7a7f82"), 0.28));
  rect(r, 0, 0, W, roofH, R[2]!);
  if (style === 'office' || style === 'store') {
    // laje plana com platibanda e equipamentos
    const g = RAMPS.concrete;
    rect(r, 0, 0, W, roofH, g[2]!);
    for (let y = 0; y < roofH; y++) for (let x = 0; x < W; x++) if (hash2(x, y, seed) < 0.1) r.setPixel(x, y, g[3]!); else if (hash2(x, y, seed + 1) > 0.95) r.setPixel(x, y, g[1]!);
    rect(r, 0, 0, W, 3, R[3]!); rect(r, 0, roofH - 4, W, 4, R[1]!); rect(r, 0, 0, 3, roofH, R[3]!); rect(r, W - 3, 0, 3, roofH, R[1]!);
    rect(r, 0, roofH - 1, W, 1, R[0]!);
    const units = Math.max(1, Math.floor(W / 80));
    for (let k = 0; k < units; k++) {
      const ux = 14 + Math.floor(((k + 0.5) * (W - 28)) / units) - 9, uy = 8 + (k % 2) * 6;
      if (uy + 14 > roofH - 4) continue;
      rect(r, ux, uy, 18, 12, RAMPS.steel[2]!); rect(r, ux, uy, 18, 2, RAMPS.steel[4]!); rect(r, ux, uy + 10, 18, 2, RAMPS.steel[0]!);
      disc(r, ux + 9, uy + 6, 5, 4, RAMPS.metal[1]!); disc(r, ux + 9, uy + 6, 3, 2, RAMPS.metal[0]!);
    }
    return;
  }
  if (style === 'industrial' || style === 'garage') {
    // chapa trapezoidal: nervuras verticais
    for (let x = 0; x < W; x++) {
      const m = x % 8;
      const tone = m === 0 ? R[3]! : m === 1 ? R[4]! : m < 4 ? R[2]! : m === 4 ? R[1]! : R[2]!;
      rect(r, x, 0, 1, roofH, tone);
    }
    for (let y = 0; y < roofH; y++) for (let x = 0; x < W; x++) if (hash2(x, y, seed) > 0.965) r.setPixel(x, y, R[1]!);
    rect(r, 0, 0, W, 3, R[4]!); rect(r, 0, 3, W, 1, R[1]!); rect(r, 0, roofH - 5, W, 5, R[1]!); rect(r, 0, roofH - 1, W, 1, R[0]!);
    // exaustores
    for (let x = 22; x < W - 20; x += 46) { const uy = 9 + ((x / 46) | 0) % 2 * 5; if (uy + 12 < roofH - 5) { disc(r, x, uy + 5, 7, 4, RAMPS.steel[3]!); disc(r, x, uy + 5, 4, 2, RAMPS.steel[1]!); rect(r, x - 7, uy + 8, 14, 2, RAMPS.steel[0]!); } }
    return;
  }
  // telha cerâmica/shingle: fileiras com defasagem
  const rowH = 5, cellW = 8;
  for (let y = 0; y < roofH; y++) {
    const row = Math.floor(y / rowH), ly = y % rowH;
    const off = (row % 2) * (cellW / 2);
    for (let x = 0; x < W; x++) {
      const lx = (x + off) % cellW;
      const v = hash2(Math.floor((x + off) / cellW), row, seed);
      let c = v < 0.18 ? R[1]! : v > 0.86 ? R[3]! : R[2]!;
      if (ly === 0) c = mix(c, R[3]!, 0.55);
      else if (ly === rowH - 1) c = R[1]!;
      if (lx === 0) c = mix(c, R[0]!, 0.5);
      r.setPixel(x, y, c);
    }
  }
  // luz do topo (cumeeira) e sombra do beiral
  rect(r, 0, 0, W, 3, R[4]!); rect(r, 0, 3, W, 1, mix(R[4]!, R[2]!, 0.5));
  for (let y = roofH - 6; y < roofH; y++) for (let x = 0; x < W; x++) r.blendPixel(x, y, withAlpha(INK, 40 + (y - (roofH - 6)) * 18));
  rect(r, 0, roofH - 1, W, 1, R[0]!);
  rect(r, 0, 0, 2, roofH, R[3]!); rect(r, W - 2, 0, 2, roofH, R[1]!);
  if (style === 'house') {
    // chaminé
    const cx = Math.floor(W * 0.7);
    rect(r, cx, 4, 9, 11, RAMPS.concrete[1]!); rect(r, cx, 4, 3, 11, RAMPS.concrete[3]!); rect(r, cx - 1, 3, 11, 3, RAMPS.concrete[4]!); rect(r, cx + 2, 4, 5, 2, INK);
  }
}

function drawWindow(r: Raster, x: number, y: number, w: number, h: number, lit: boolean, seed: number) {
  rect(r, x - 1, y - 1, w + 2, h + 2, RAMPS.concrete[4]!);
  rect(r, x - 1, y + h, w + 2, 2, RAMPS.concrete[2]!); // peitoril
  const g = RAMPS.glass;
  rect(r, x, y, w, h, lit ? DETAIL.windowLit : g[2]!);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (lit) { if (j > h - 4) r.setPixel(x + i, y + j, mix(DETAIL.windowLit, hex('#c88a3a'), 0.5)); continue; }
    const diag = (i + j * 2) % 14;
    r.setPixel(x + i, y + j, diag < 2 ? g[4]! : j < h / 2 ? g[2]! : g[1]!);
  }
  vline(r, x + Math.floor(w / 2), y, y + h - 1, RAMPS.concrete[4]!);
  hline(r, x, x + w - 1, y + Math.floor(h / 2), RAMPS.concrete[4]!);
  rectOutline(r, x - 1, y - 1, w + 2, h + 2, RAMPS.concrete[1]!);
  void seed;
}

function drawDoor(r: Raster, cx: number, top: number, bottom: number, R: Color[]) {
  const w = 26;
  const x = cx - w / 2;
  rect(r, x - 2, top - 2, w + 4, bottom - top + 2, RAMPS.metal[1]!);
  rect(r, x, top, w, bottom - top, RAMPS.glass[0]!);
  const g = RAMPS.glass;
  for (let j = 0; j < bottom - top - 3; j++) for (let i = 0; i < w; i++) {
    const diag = (i + j * 2) % 18;
    r.setPixel(x + i, top + j, diag < 3 ? g[3]! : j < 8 ? g[2]! : g[1]!);
  }
  vline(r, cx, top, bottom - 1, RAMPS.metal[2]!);
  vline(r, cx - 1, top, bottom - 1, RAMPS.metal[0]!);
  rect(r, cx - 4, top + 11, 2, 6, BRAND_COLORS.yellow); rect(r, cx + 2, top + 11, 2, 6, BRAND_COLORS.yellow);
  rect(r, x, bottom - 3, w, 3, RAMPS.metal[0]!);
  // marquise
  rect(r, x - 5, top - 6, w + 10, 5, R[2]!); rect(r, x - 5, top - 6, w + 10, 1, R[4]!); rect(r, x - 5, top - 2, w + 10, 2, R[0]!);
  for (let i = 0; i < w + 10; i += 6) rect(r, x - 5 + i, top - 5, 3, 3, R[3]!);
  // degrau/capacho
  rect(r, x - 3, bottom, w + 6, 1, RAMPS.concrete[1]!);
}

function drawSign(r: Raster, cx: number, y: number, label: string) {
  const tw = measureText(label);
  const w = tw + 12, x = Math.round(cx - w / 2);
  rect(r, x, y, w, 12, BRAND_COLORS.petrolDark);
  rect(r, x, y, w, 1, BRAND_COLORS.petrol);
  rect(r, x, y + 11, w, 1, INK);
  rect(r, x, y, 2, 12, BRAND_COLORS.yellow);
  rect(r, x + w - 2, y, 2, 12, BRAND_COLORS.yellow);
  drawText(r, x + 6, y + 3, label, WHITE, hex('#0a1620'));
}

export function generateBuilding(spec: BuildingSpec): MemoryRaster {
  const W = spec.w * 32, H = spec.h * 32;
  const r = createRaster(W + SHADOW_W, H);
  const seed = spec.id.length * 131 + spec.w * 17 + spec.h;
  const wallRamp = ramp(spec.wall);
  const R = ramp(mix(hex(spec.roof), hex("#7a7f82"), 0.28));
  const tall = spec.style === 'office' || spec.style === 'store';
  const wallH = spec.style === 'house' ? 36 : tall ? Math.min(H - 24, 78) : 60;
  const roofH = H - wallH;
  // sombra projetada à direita
  for (let y = 6; y < H; y++) for (let x = 0; x < SHADOW_W; x++) {
    const lim = SHADOW_W - Math.round((y < 14 ? 14 - y : 0) * 0.9);
    if (x < lim) r.blendPixel(W + x, y, withAlpha(hex('#0a1620'), 70 - x * 3));
  }
  drawRoof(r, W, roofH, spec.roof, spec.style, seed);
  // fachada
  rect(r, 0, roofH, W, wallH, wallRamp[2]!);
  for (let y = roofH; y < H; y++) for (let x = 0; x < W; x++) {
    const n = hash2(x >> 1, y >> 1, seed + 5);
    if (n < 0.1) r.setPixel(x, y, wallRamp[3]!); else if (n > 0.93) r.setPixel(x, y, wallRamp[1]!);
  }
  if (spec.style === 'industrial' || spec.style === 'garage') {
    for (let y = roofH + 4; y < H - 4; y += 6) hline(r, 2, W - 3, y, wallRamp[1]!);
  } else if (!tall) {
    for (let y = roofH + 5; y < H - 5; y += 5) for (let x = (y / 5 | 0) % 2 === 0 ? 0 : 5; x < W; x += 10) vline(r, x, y, y + 4, wallRamp[1]!);
  }
  for (let y = roofH; y < roofH + 4; y++) hline(r, 0, W - 1, y, withAlpha(INK, 110 - (y - roofH) * 24));
  // rodapé e cantos
  rect(r, 0, H - 4, W, 4, wallRamp[1]!); rect(r, 0, H - 4, W, 1, wallRamp[3]!);
  rect(r, 0, roofH, 2, wallH, wallRamp[3]!); rect(r, W - 2, roofH, 2, wallH, wallRamp[1]!);
  const doorX = Math.min(W - 24, Math.max(24, spec.doorCenterX));
  const wTop = roofH + (spec.style === 'house' ? 10 : 24);
  if (spec.style === 'garage') {
    // portões de enrolar
    const doors = Math.max(1, Math.floor((W - 20) / 70));
    for (let k = 0; k < doors; k++) {
      const gx = Math.round(((k + 0.5) * W) / doors);
      if (spec.showSign && Math.abs(gx - doorX) < 36 && doors === 1) continue;
      const gw = 48, top = roofH + 24;
      rect(r, gx - gw / 2 - 2, top - 2, gw + 4, H - top + 2, RAMPS.metal[1]!);
      for (let y = top; y < H - 3; y += 3) { rect(r, gx - gw / 2, y, gw, 2, RAMPS.steel[3]!); rect(r, gx - gw / 2, y + 2, gw, 1, RAMPS.steel[1]!); }
      rect(r, gx - gw / 2, top, gw, 2, BRAND_COLORS.yellow); for (let i = 0; i < gw; i += 8) rect(r, gx - gw / 2 + i, top, 4, 2, INK);
      rect(r, gx - 3, H - 8, 6, 3, RAMPS.metal[0]!);
    }
    if (spec.id === 'almox') {
      // gôndolas/placa de recebimento
      drawWindow(r, 12, wTop, 18, 14, false, seed);
    }
    const dw = 26;
    if (spec.id === 'almox' || doors === 1) drawDoor(r, W - 28, roofH + 26, H - 1, R);
    void dw;
  } else {
    const n = Math.max(1, Math.floor((W - 12) / (tall ? 36 : 52)));
    const rows = tall ? Math.max(1, Math.floor((wallH - 34) / 22)) : 1;
    for (let rr = 0; rr < rows; rr++) {
      for (let k = 0; k < n; k++) {
        const wx = Math.round(((k + 0.5) * W) / n) - 11;
        if (Math.abs(wx + 11 - doorX) < 28) continue;
        const wy = wTop + rr * 22 - (tall ? 10 : 0);
        if (wy + 16 > H - 6) continue;
        drawWindow(r, wx, wy, 22, 16, hash2(k, rr, seed) > 0.78, seed);
      }
    }
    drawDoor(r, doorX, roofH + (spec.style === "house" ? 12 : 26), H - 1, R);
  }
  if (spec.style === 'clinic') {
    // Emblema de cruz médica em pixel art no telhado do Consultório
    const cx = Math.floor(W / 2);
    const cy = Math.floor(roofH / 2);
    rect(r, cx - 12, cy - 12, 24, 24, WHITE);
    rectOutline(r, cx - 12, cy - 12, 24, 24, INK);
    rect(r, cx - 3, cy - 8, 6, 16, BRAND_COLORS.green);
    rect(r, cx - 8, cy - 3, 16, 6, BRAND_COLORS.green);
  }
  if (spec.showSign) drawSign(r, doorX, roofH + 6, spec.label);
  // contorno
  rectOutline(r, 0, 0, W, H, INK);
  hline(r, 0, W - 1, roofH - 1, INK);
  return r;
}
