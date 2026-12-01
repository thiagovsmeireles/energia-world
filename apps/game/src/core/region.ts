import { REGIONS, TILE_SIZE, getRegionMeta, prop, type MapObject, type MapObjectType, type RegionMeta, type TiledMap } from '@energia/game-core';
import type { RegionId } from '@energia/shared';

/** Dados já classificados de uma região (a partir do mapa Tiled), independentes do Phaser. */
export interface RegionData {
  id: RegionId;
  meta: RegionMeta;
  map: TiledMap;
  tilesW: number;
  tilesH: number;
  widthPx: number;
  heightPx: number;
  ground: number[];
  obstacles: number[];
  objects: MapObject[];
  byType: Record<MapObjectType, MapObject[]>;
}

const TYPES: MapObjectType[] = ['building', 'npc', 'poi', 'interact', 'vehicle', 'portal', 'spawn', 'pole', 'structure', 'lamp', 'decor'];

export function parseRegion(id: RegionId, map: TiledMap): RegionData {
  const chao = map.layers.find((l) => l.type === 'tilelayer' && l.name === 'chao');
  const obst = map.layers.find((l) => l.type === 'tilelayer' && l.name === 'obstaculos');
  const og = map.layers.find((l) => l.type === 'objectgroup');
  if (!chao || chao.type !== 'tilelayer' || !obst || obst.type !== 'tilelayer' || !og || og.type !== 'objectgroup') {
    throw new Error(`Mapa da região "${id}" inválido: faltam as camadas chao/obstaculos/objetos.`);
  }
  const byType = Object.fromEntries(TYPES.map((t) => [t, [] as MapObject[]])) as Record<MapObjectType, MapObject[]>;
  for (const o of og.objects) byType[o.type]?.push(o);
  return {
    id,
    meta: getRegionMeta(id),
    map,
    tilesW: map.width,
    tilesH: map.height,
    widthPx: map.width * TILE_SIZE,
    heightPx: map.height * TILE_SIZE,
    ground: chao.data,
    obstacles: obst.data,
    objects: og.objects,
    byType,
  };
}

export const REGION_IDS: RegionId[] = REGIONS.map((r) => r.id);

/** Todas as propriedades de um objeto como dicionário simples. */
export function propsOf(o: MapObject): Record<string, string | number | boolean> {
  return Object.fromEntries(o.properties.map((p) => [p.name, p.value]));
}

export interface SpawnPoint { x: number; y: number }

/** Ponto de nascimento (pés do personagem) do spawn nomeado; 'default' ou o primeiro como alternativa. */
export function findSpawn(region: RegionData, name: string): SpawnPoint {
  const spawns = region.byType.spawn;
  const s = spawns.find((o) => o.name === name) ?? spawns.find((o) => o.name === 'default') ?? spawns[0];
  if (!s) return { x: region.widthPx / 2, y: region.heightPx / 2 };
  return { x: s.x + s.width / 2, y: s.y + s.height - 4 };
}

/** Pés (px) de um NPC a partir do tile definido em NPCS. */
export function npcFeet(tile: [number, number]): SpawnPoint {
  return { x: tile[0] * TILE_SIZE + TILE_SIZE / 2, y: tile[1] * TILE_SIZE + TILE_SIZE - 4 };
}

export { prop };
