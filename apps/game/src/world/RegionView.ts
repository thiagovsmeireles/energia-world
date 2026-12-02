import Phaser from 'phaser';
import { TILE_SIZE, prop } from '@energia/game-core';
import { buildingTextureKey, TILESET_KEY } from '../art/manifest';
import { obstacleTextureKey, TREE_H } from '../art/obstacles';
import { POLE_ATTACH, POLE_BASE, POLE_H, POLE_W, STRUCTURE_BASE, STRUCTURE_H, STRUCTURE_W } from '../art/objects';
import { DEPTH } from './depths';
import { propsOf, type RegionData } from '../core/region';

/**
 * Parte ESTÁTICA visual de uma região: chão (tilemap), obstáculos com profundidade, prédios, postes
 * e condutores, estruturas, luminárias e decoração. Usada pelo mundo e pelo fundo da tela de título.
 */

export interface LampSpot {
  x: number;
  y: number;
  /** raio do brilho (px do mundo) */
  radius: number;
  kind: 'lamp' | 'refletor';
}

export interface RegionView {
  tilemap: Phaser.Tilemaps.Tilemap;
  lamps: LampSpot[];
  /** retângulos (px) dos prédios para consulta (minimapa, sombras) */
  buildings: { id: string; x: number; y: number; w: number; h: number; roof: string }[];
}

const DEPTH_GROUND = DEPTH.ground;
const DEPTH_WIRES = DEPTH.wires;

function poleTextureKey(structureCode: string, kind: string): string {
  const c = structureCode.toUpperCase();
  if (kind === 'trafo' || c === 'ET') return 'obj_pole_trafo';
  if (c === 'ESTAI') return 'obj_pole_estai';
  if (c.startsWith('U')) return 'obj_pole_mono';
  if (c.startsWith('CE')) return 'obj_pole_compacta';
  if (c.startsWith('SI')) return 'obj_pole_bt';
  if (c.startsWith('B') || c.startsWith('M')) return 'obj_pole_beco';
  if (c.endsWith('3') || c.endsWith('4')) return 'obj_pole_anchor';
  return 'obj_pole';
}

/** Ponto de ancoragem (base) do sprite de decoração: centro-inferior do objeto. */
function decorKey(sprite: string) {
  return `dc_${sprite}`;
}

export function createRegionView(scene: Phaser.Scene, region: RegionData): RegionView {
  const mapKey = `map:${region.id}`;
  if (!scene.cache.tilemap.exists(mapKey)) {
    scene.cache.tilemap.add(mapKey, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: region.map });
  }
  const tilemap = scene.make.tilemap({ key: mapKey });
  const tileset = tilemap.addTilesetImage('energia_tiles', TILESET_KEY, TILE_SIZE, TILE_SIZE, 0, 0);
  if (!tileset) throw new Error('Tileset "energia_tiles" não encontrado no mapa.');
  const ground = tilemap.createLayer('chao', tileset, 0, 0);
  ground?.setDepth(DEPTH_GROUND);

  // obstáculos como sprites com profundidade por Y
  for (let ty = 0; ty < region.tilesH; ty++) {
    for (let tx = 0; tx < region.tilesW; tx++) {
      const gid = region.obstacles[ty * region.tilesW + tx]!;
      if (!gid) continue;
      const key = obstacleTextureKey(gid, tx, ty);
      if (!key || !scene.textures.exists(key)) continue;
      const tall = key.startsWith('ob_tree') || key.startsWith('ob_pine');
      const img = scene.add.image(tx * TILE_SIZE + TILE_SIZE / 2, ty * TILE_SIZE + TILE_SIZE - (tall ? 3 : 0), key);
      if (tall) img.setOrigin(0.5, (TREE_H - 6) / TREE_H);
      else img.setOrigin(0.5, 1);
      img.setDepth(ty * TILE_SIZE + TILE_SIZE);
    }
  }

  const buildings: RegionView['buildings'] = [];
  for (const b of region.byType.building) {
    const key = buildingTextureKey(region.id, b.name);
    if (scene.textures.exists(key)) scene.add.image(b.x, b.y, key).setOrigin(0, 0).setDepth(b.y + b.height);
    buildings.push({ id: b.name, x: b.x, y: b.y, w: b.width, h: b.height, roof: prop<string>(b, 'roof', '#5B6770') });
  }

  const lamps: LampSpot[] = [];
  for (const l of region.byType.lamp) {
    const bx = l.x + l.width / 2, by = l.y + l.height - 2;
    if (l.name === 'refletor') {
      if (scene.textures.exists('obj_refletor')) scene.add.image(bx, by, 'obj_refletor').setOrigin(24 / 56, 106 / 112).setDepth(by);
      lamps.push({ x: bx, y: by - 84, radius: 120, kind: 'refletor' });
    } else {
      if (scene.textures.exists('obj_lamp')) scene.add.image(bx, by, 'obj_lamp').setOrigin(14 / 44, 66 / 72).setDepth(by);
      lamps.push({ x: bx + 21, y: by - 49, radius: 70, kind: 'lamp' });
    }
  }

  // postes + condutores
  const poles = region.byType.pole.map((p) => ({ obj: p, props: propsOf(p), bx: p.x + p.width / 2, by: p.y + p.height - 2 }));
  for (const p of poles) {
    const preferred = poleTextureKey(String(p.props.structureCode ?? ''), String(p.props.kind ?? 'normal'));
    const key = scene.textures.exists(preferred) ? preferred : (p.props.kind === 'trafo' ? 'obj_pole_trafo' : 'obj_pole');
    if (scene.textures.exists(key)) scene.add.image(p.bx, p.by, key).setOrigin(POLE_BASE.x / POLE_W, POLE_BASE.y / POLE_H).setDepth(p.by);
  }
  const lines = new Map<string, typeof poles>();
  for (const p of poles) {
    const k = String(p.props.line ?? 'linha');
    (lines.get(k) ?? lines.set(k, []).get(k)!).push(p);
  }
  const wires = scene.add.graphics().setDepth(DEPTH_WIRES);
  for (const chain of lines.values()) {
    chain.sort((a, b) => a.bx - b.bx || a.by - b.by);
    for (let i = 0; i + 1 < chain.length; i++) drawSpan(wires, chain[i]!, chain[i + 1]!);
  }

  // estruturas inspecionáveis
  for (const s of region.byType.structure) {
    if (!scene.textures.exists('obj_structure_a')) break;
    const bx = s.x + s.width / 2, by = s.y + s.height - 6;
    scene.add.image(bx, by, 'obj_structure_a').setOrigin(STRUCTURE_BASE.x / STRUCTURE_W, STRUCTURE_BASE.y / STRUCTURE_H).setDepth(by);
  }

  // decoração
  for (const d of region.byType.decor) {
    const props = propsOf(d);
    const sprite = String(props.sprite ?? '');
    if (!sprite || sprite === 'none') continue;
    if (sprite === 'ramal') { drawDrop(wires, props, d.x, d.y); continue; }
    const key = decorKey(sprite);
    if (!scene.textures.exists(key)) continue;
    scene.add.image(d.x + d.width / 2, d.y + d.height, key).setOrigin(0.5, 1).setDepth(d.y + d.height);
  }

  return { tilemap, lamps, buildings };
}

type PoleRef = { bx: number; by: number };

function drawSpan(g: Phaser.GameObjects.Graphics, a: PoleRef, b: PoleRef) {
  const dist = Math.hypot(b.bx - a.bx, b.by - a.by);
  const sag = Math.min(12, dist * 0.07);
  POLE_ATTACH.forEach((att) => {
    const x0 = a.bx + att.dx, y0 = a.by + att.dy, x1 = b.bx + att.dx, y1 = b.by + att.dy;
    const pts: Phaser.Math.Vector2[] = [];
    const segs = Math.max(6, Math.round(dist / 8));
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push(new Phaser.Math.Vector2(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * sag));
    }
    g.lineStyle(1, 0x0f141a, 1);
    g.strokePoints(pts, false);
    g.lineStyle(1, 0x77828d, 0.55);
    g.strokePoints(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y - 1)), false);
  });
}

/** Ramal de ligação: do poste (tile fromX/fromY) ao beiral da residência. */
function drawDrop(g: Phaser.GameObjects.Graphics, props: Record<string, string | number | boolean>, hx: number, hy: number) {
  const px = Number(props.fromX) * TILE_SIZE + TILE_SIZE / 2 + POLE_ATTACH[2]!.dx;
  const py = Number(props.fromY) * TILE_SIZE + TILE_SIZE - 2 + POLE_ATTACH[2]!.dy + 6;
  const tx = hx + 14, ty = hy + 20;
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push(new Phaser.Math.Vector2(px + (tx - px) * t, py + (ty - py) * t + Math.sin(Math.PI * t) * 6));
  }
  g.lineStyle(1, 0x0f141a, 1);
  g.strokePoints(pts, false);
}
