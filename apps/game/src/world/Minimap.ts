import { TILE, TILE_SIZE, type RegionMeta } from '@energia/game-core';
import { averageTileColor, generateTileset } from '../art/tiles';
import { hex, type Raster } from '../art/raster';
import type { RegionData } from '../core/region';
import { propsOf } from '../core/region';

/**
 * Minimapa em DOM (canvas) no canto da tela: relevo da região, jogador, NPCs, POIs e portais.
 * É um componente independente: a interface da etapa 2 pode movê-lo (`element`) ou ocultá-lo (`setVisible`).
 */
const MAX_CANVAS_PX = 180;

let tilesetCache: Raster | null = null;
function tilesetColors(): Raster {
  return (tilesetCache ??= generateTileset());
}

const css = (n: number) => `rgb(${(n >>> 24) & 255},${(n >>> 16) & 255},${(n >>> 8) & 255})`;

export interface MinimapDots {
  player: { x: number; y: number };
  npcs: { x: number; y: number }[];
  vehicles: { x: number; y: number }[];
  remote: { x: number; y: number }[];
}

export class Minimap {
  readonly element: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private base: HTMLCanvasElement | null = null;
  private region: RegionData | null = null;
  private title: HTMLDivElement;
  private ticks = 0;
  private px = 1;

  constructor(parent: HTMLElement) {
    ensureStyle();
    this.element = document.createElement('div');
    this.element.className = 'ew-minimap';
    this.element.setAttribute('aria-label', 'Minimapa');
    this.canvas = document.createElement('canvas');
    this.title = document.createElement('div');
    this.title.className = 'ew-minimap-title';
    this.element.append(this.canvas, this.title);
    parent.appendChild(this.element);
  }

  setRegion(region: RegionData, meta: RegionMeta) {
    this.region = region;
    this.title.textContent = meta.name;
    this.px = Math.max(1, Math.min(3, Math.floor(MAX_CANVAS_PX / Math.max(region.tilesW, region.tilesH))));
    const px = this.px;
    const w = region.tilesW * px, h = region.tilesH * px;
    this.canvas.width = w; this.canvas.height = h;
    const base = document.createElement('canvas');
    base.width = w; base.height = h;
    const ctx = base.getContext('2d')!;
    const ts = tilesetColors();
    const cache = new Map<number, string>();
    const color = (gid: number) => {
      let c = cache.get(gid);
      if (!c) { c = css(averageTileColor(ts, gid)); cache.set(gid, c); }
      return c;
    };
    const grassColor = color(region.ground[0] || TILE.GRASS);
    ctx.fillStyle = grassColor;
    ctx.fillRect(0, 0, w, h);
    for (let ty = 0; ty < region.tilesH; ty++) for (let tx = 0; tx < region.tilesW; tx++) {
      const g = region.ground[ty * region.tilesW + tx] || TILE.GRASS;
      const c = color(g);
      if (c !== grassColor) {
        ctx.fillStyle = c;
        ctx.fillRect(tx * px, ty * px, px, px);
      }
      const o = region.obstacles[ty * region.tilesW + tx];
      if (o) {
        ctx.fillStyle = o === TILE.TREE || o === TILE.PINE || o === TILE.HEDGE ? '#1d4a2c' : o === TILE.WATER_BLOCK ? '#2a6688' : '#6b6f74';
        ctx.fillRect(tx * px, ty * px, px, px);
      }
    }
    for (const b of region.byType.building) {
      ctx.fillStyle = css(hex(String(propsOf(b).roof ?? '#5B6770')));
      ctx.fillRect((b.x / TILE_SIZE) * px, (b.y / TILE_SIZE) * px, Math.max(2, (b.width / TILE_SIZE) * px), Math.max(2, (b.height / TILE_SIZE) * px));
    }
    for (const p of region.byType.portal) {
      ctx.fillStyle = '#F2B705';
      ctx.fillRect((p.x / TILE_SIZE) * px, (p.y / TILE_SIZE) * px, Math.max(3, (p.width / TILE_SIZE) * px), Math.max(3, (p.height / TILE_SIZE) * px));
    }
    this.base = base;
  }

  setVisible(v: boolean) {
    this.element.style.display = v ? '' : 'none';
  }

  /** Redesenha (limitado a ~10 Hz pelo chamador). */
  draw(d: MinimapDots) {
    if (!this.base || !this.region) return;
    const px = this.px;
    const ctx = this.canvas.getContext('2d')!;
    ctx.drawImage(this.base, 0, 0);
    const dot = (p: { x: number; y: number }, c: string, s: number) => {
      ctx.fillStyle = '#0a1620';
      ctx.fillRect((p.x / TILE_SIZE) * px - s / 2 - 1, (p.y / TILE_SIZE) * px - s / 2 - 1, s + 2, s + 2);
      ctx.fillStyle = c;
      ctx.fillRect((p.x / TILE_SIZE) * px - s / 2, (p.y / TILE_SIZE) * px - s / 2, s, s);
    };
    for (const n of d.npcs) dot(n, '#5ad6ff', 3);
    for (const v of d.vehicles) dot(v, '#ffffff', 3);
    for (const r of d.remote) dot(r, '#2BB673', 3);
    this.ticks++;
    dot(d.player, this.ticks % 6 < 3 ? '#F2B705' : '#ffffff', 4);
    for (const poi of this.region.byType.poi) {
      ctx.strokeStyle = 'rgba(242,183,5,.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect((poi.x / TILE_SIZE) * px + 0.5, (poi.y / TILE_SIZE) * px + 0.5, (poi.width / TILE_SIZE) * px - 1, (poi.height / TILE_SIZE) * px - 1);
    }
  }

  destroy() {
    this.element.remove();
  }
}

let styled = false;
export function ensureStyle() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.ew-minimap{position:fixed;top:104px;right:12px;z-index:20;background:linear-gradient(180deg,#593014,#3e200c);border:3px solid #2b180a;box-shadow:inset 0 0 0 2px #b56d33,0 4px 0 #1f1106,0 8px 18px rgba(0,0,0,.5);padding:4px;pointer-events:none;border-radius:4px}
.ew-minimap canvas{display:block;image-rendering:pixelated;width:100%;max-width:196px;height:auto;border:1px solid #2b180a}
.ew-minimap-title{font:900 10px/1.4 system-ui,'Segoe UI',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#f6e6c5;text-align:center;padding-top:3px}
@media (pointer:coarse),(max-width:820px){.ew-minimap{top:112px;right:8px;transform:scale(.52);transform-origin:top right}}
@media (max-height:460px) and (pointer:coarse),(max-height:460px) and (max-width:920px){.ew-minimap{top:84px;right:8px;transform:scale(.48);transform-origin:top right}}
.ew-banner{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:21;text-align:center;pointer-events:none;color:#F4EFE6;font-family:system-ui,'Segoe UI',sans-serif;text-shadow:0 2px 8px rgba(0,0,0,.8);opacity:0;animation:ew-banner 4.2s ease both}
.ew-banner b{display:block;font-size:30px;letter-spacing:.14em;text-transform:uppercase;color:#F2B705}
.ew-banner span{display:block;font-size:13px;letter-spacing:.06em;margin-top:4px}
.ew-banner i{display:block;height:2px;width:160px;margin:8px auto 0;background:linear-gradient(90deg,transparent,#F2B705,transparent)}
@keyframes ew-banner{0%{opacity:0;transform:translate(-50%,-8px)}12%,78%{opacity:1;transform:translate(-50%,0)}100%{opacity:0;transform:translate(-50%,-4px)}}
`;
  document.head.appendChild(s);
}

/** Faixa com o nome da região ao entrar. */
export function showRegionBanner(parent: HTMLElement, name: string, subtitle: string) {
  ensureStyle();
  parent.querySelectorAll('.ew-banner').forEach((e) => e.remove());
  const el = document.createElement('div');
  el.className = 'ew-banner';
  const b = document.createElement('b'); b.textContent = name;
  const sp = document.createElement('span'); sp.textContent = subtitle;
  el.append(b, sp, document.createElement('i'));
  parent.appendChild(el);
  window.setTimeout(() => el.remove(), 4300);
}
