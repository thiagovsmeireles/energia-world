import { TILE_SIZE } from '@energia/game-core';
import type { Rect } from './interaction';
import { propsOf, type RegionData } from './region';

/**
 * Grade de colisão da região (lógica pura, compartilhável com o servidor autoritativo):
 *  - tiles != 0 na camada 'obstaculos' (tile inteiro);
 *  - objetos 'building' e 'decor' com solid=true (retângulo do objeto);
 *  - extras APENAS do cliente (mais restritivos que o servidor): base de postes e de estruturas.
 */
export interface CollisionMap {
  widthPx: number;
  heightPx: number;
  /** retângulos sólidos já mesclados (tiles contíguos e objetos) */
  rects: Rect[];
  /** true se o retângulo (px) toca algo sólido ou sai do mapa */
  isBlocked(r: Rect): boolean;
  isTileSolid(tx: number, ty: number): boolean;
}

/** Base sólida de um poste (pés), em torno do ponto (cx, baseY). */
export function poleBase(cx: number, baseY: number): Rect {
  return { x: cx - 5, y: baseY - 8, w: 10, h: 8 };
}

function mergeTileRects(solid: boolean[], w: number, h: number): Rect[] {
  // 1) runs horizontais
  const runs: { x: number; y: number; w: number }[] = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      if (!solid[y * w + x]) { x++; continue; }
      let e = x;
      while (e < w && solid[y * w + e]) e++;
      runs.push({ x, y, w: e - x });
      x = e;
    }
  }
  // 2) une runs idênticas em linhas consecutivas
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const open = new Map<string, { x: number; y: number; w: number; h: number }>();
  for (let y = 0; y < h; y++) {
    const seen = new Set<string>();
    for (const r of runs.filter((q) => q.y === y)) {
      const k = `${r.x}:${r.w}`;
      seen.add(k);
      const cur = open.get(k);
      if (cur && cur.y + cur.h === y) cur.h++;
      else { const n = { x: r.x, y, w: r.w, h: 1 }; open.set(k, n); rects.push(n); }
    }
    for (const k of [...open.keys()]) if (!seen.has(k)) open.delete(k);
  }
  return rects.map((r) => ({ x: r.x * TILE_SIZE, y: r.y * TILE_SIZE, w: r.w * TILE_SIZE, h: r.h * TILE_SIZE }));
}

export function buildCollision(region: RegionData, opts: { clientExtras?: boolean } = {}): CollisionMap {
  const { tilesW: w, tilesH: h } = region;
  const solid = region.obstacles.map((t) => t !== 0);
  const rects = mergeTileRects(solid, w, h);
  const objectRects: Rect[] = [];
  for (const b of region.byType.building) objectRects.push({ x: b.x, y: b.y, w: b.width, h: b.height });
  for (const d of region.byType.decor) if (propsOf(d).solid === true) objectRects.push({ x: d.x, y: d.y, w: d.width, h: d.height });
  if (opts.clientExtras) {
    for (const p of region.byType.pole) objectRects.push(poleBase(p.x + p.width / 2, p.y + p.height - 2));
    for (const s of region.byType.structure) objectRects.push({ x: s.x + s.width / 2 - 14, y: s.y + s.height - 18, w: 28, h: 14 });
  }
  const all = [...rects, ...objectRects];
  const widthPx = w * TILE_SIZE, heightPx = h * TILE_SIZE;

  const isTileSolid = (tx: number, ty: number) => tx < 0 || ty < 0 || tx >= w || ty >= h || solid[ty * w + tx]!;

  return {
    widthPx,
    heightPx,
    rects: all,
    isTileSolid,
    isBlocked(r: Rect) {
      if (r.x < 0 || r.y < 0 || r.x + r.w > widthPx || r.y + r.h > heightPx) return true;
      const x0 = Math.floor(r.x / TILE_SIZE), x1 = Math.floor((r.x + r.w - 0.001) / TILE_SIZE);
      const y0 = Math.floor(r.y / TILE_SIZE), y1 = Math.floor((r.y + r.h - 0.001) / TILE_SIZE);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isTileSolid(tx, ty)) return true;
      for (const o of objectRects) if (r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y) return true;
      return false;
    },
  };
}

/** Hitbox dos pés (px) de um personagem a pé com os pés em (x, y). */
export const FOOT_W = 12;
export const FOOT_H = 8;
export function footRect(x: number, y: number): Rect {
  return { x: x - FOOT_W / 2, y: y - FOOT_H, w: FOOT_W, h: FOOT_H };
}
