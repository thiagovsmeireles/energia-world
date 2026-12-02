import { DEFAULT_APPEARANCE, NPCS, TILE_SIZE, buildAllMaps, prop, type MapObject } from '@energia/game-core';
import type { RegionId } from '@energia/shared';
import { buildingStyleFor, generateBuilding, type BuildingSpec } from './buildings';
import { generateCharacterSheet } from './character/draw';
import { CHAR_H, CHAR_W } from './character/layout';
import { npcAppearance, npcArtStyle } from './npcs';
import { OBSTACLE_TILE_ICONS, PINE_VARIANTS, TREE_VARIANTS, generateObstacleIcon, generatePine, generateTree } from './obstacles';
import { COMPONENT_KEYS, generateComponentIcon, generateFloodlight, generateLamp, generatePole, generatePoleVariant, generateStructureA } from './objects';
import type { Raster } from './raster';
import { generateTileset } from './tiles';
import { EXTRA_TEXTURES } from './extra';

/**
 * MANIFESTO DE TEXTURAS.
 *
 * Cada textura do jogo tem uma chave (usada no Phaser), um arquivo relativo a `assets/` e um
 * gerador procedural. Se o arquivo existir em assets/** (ex.: exportado por `npm run assets:export`
 * e editado por um artista), o PNG SUBSTITUI o gerador — sem mudar código.
 *
 * Este módulo não depende de Phaser nem de DOM: roda no navegador e no Node (script de exportação).
 */
export interface TextureSpec {
  key: string;
  /** caminho relativo a assets/ (separador "/") */
  file: string;
  group: 'tileset' | 'character' | 'npc' | 'obstacle' | 'object' | 'building' | 'component' | 'vehicle' | 'decor' | 'item' | 'ui';
  /** quando definido, a textura é uma spritesheet com quadros desse tamanho */
  frame?: { w: number; h: number };
  generate: () => Raster;
}

export const TILESET_KEY = 'tileset';
export const TILESET_FILE = 'tilesets/energia_tiles.png';

/** Texto seguro para nomes de arquivo/chave (sem acentos nem espaços). */
export function slug(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export function buildingTextureKey(region: RegionId, id: string) {
  return `bld_${region}_${slug(id)}`;
}

export function buildingFile(region: RegionId, id: string) {
  return `objects/buildings/${region}_${slug(id)}.png`;
}

/** Especificação de um prédio a partir do objeto `building` do mapa Tiled. */
export function buildingSpecFromObject(obj: MapObject): BuildingSpec {
  const style = buildingStyleFor(obj.name);
  const doorTile = prop<number>(obj, 'doorX', Math.floor((obj.x + obj.width / 2) / TILE_SIZE));
  return {
    id: obj.name,
    label: prop<string>(obj, 'label', obj.name),
    w: Math.round(obj.width / TILE_SIZE),
    h: Math.round(obj.height / TILE_SIZE),
    roof: prop<string>(obj, 'roof', '#5B6770'),
    wall: prop<string>(obj, 'wall', '#d8cbb3'),
    doorCenterX: doorTile * TILE_SIZE + TILE_SIZE / 2 - obj.x,
    style,
    showSign: style !== 'house',
  };
}

let cached: TextureSpec[] | null = null;

export function buildManifest(): TextureSpec[] {
  if (cached) return cached;
  const list: TextureSpec[] = [];
  const add = (s: TextureSpec) => list.push(s);

  add({ key: TILESET_KEY, file: TILESET_FILE, group: 'tileset', generate: generateTileset });
  add({ key: 'char_player', file: 'characters/player.png', group: 'character', frame: { w: CHAR_W, h: CHAR_H }, generate: () => generateCharacterSheet(DEFAULT_APPEARANCE) });
  for (const n of NPCS) {
    // A arte antiga de assets/npcs/bel.png ainda contém um capacete; use o sprite autoral novo.
    const file = n.id === 'bel' ? 'npcs/bel_custom.png' : `npcs/${n.id}.png`;
    add({ key: `char_npc_${n.id}`, file, group: 'npc', frame: { w: CHAR_W, h: CHAR_H }, generate: () => generateCharacterSheet(npcAppearance(n), npcArtStyle(n)) });
  }
  for (let v = 0; v < TREE_VARIANTS; v++) add({ key: `ob_tree_${v}`, file: `objects/obstacles/tree_${v}.png`, group: 'obstacle', generate: () => generateTree(v) });
  for (let v = 0; v < PINE_VARIANTS; v++) add({ key: `ob_pine_${v}`, file: `objects/obstacles/pine_${v}.png`, group: 'obstacle', generate: () => generatePine(v) });
  for (const key of Object.keys(OBSTACLE_TILE_ICONS)) add({ key, file: `objects/obstacles/${key.slice(3)}.png`, group: 'obstacle', generate: () => generateObstacleIcon(key) });
  add({ key: 'obj_pole', file: 'objects/pole.png', group: 'object', generate: () => generatePole('normal') });
  add({ key: 'obj_pole_trafo', file: 'objects/pole_trafo.png', group: 'object', generate: () => generatePole('trafo') });
  add({ key: 'obj_pole_anchor', file: 'objects/pole_anchor.png', group: 'object', generate: () => generatePoleVariant('anchor') });
  add({ key: 'obj_pole_beco', file: 'objects/pole_beco.png', group: 'object', generate: () => generatePoleVariant('beco') });
  add({ key: 'obj_pole_mono', file: 'objects/pole_mono.png', group: 'object', generate: () => generatePoleVariant('mono') });
  add({ key: 'obj_pole_compacta', file: 'objects/pole_compacta.png', group: 'object', generate: () => generatePoleVariant('compacta') });
  add({ key: 'obj_pole_bt', file: 'objects/pole_bt.png', group: 'object', generate: () => generatePoleVariant('bt') });
  add({ key: 'obj_pole_estai', file: 'objects/pole_estai.png', group: 'object', generate: () => generatePoleVariant('estai') });
  add({ key: 'obj_lamp', file: 'objects/lamp.png', group: 'object', generate: generateLamp });
  add({ key: 'obj_refletor', file: 'objects/floodlight.png', group: 'object', generate: generateFloodlight });
  add({ key: 'obj_structure_a', file: 'objects/structure_a.png', group: 'object', generate: generateStructureA });
  for (const key of COMPONENT_KEYS) add({ key, file: `objects/components/${key.slice(4)}.png`, group: 'component', generate: () => generateComponentIcon(key) });

  const maps = buildAllMaps();
  (Object.keys(maps) as RegionId[]).forEach((region) => {
    const og = maps[region].layers.find((l) => l.type === 'objectgroup');
    if (!og || og.type !== 'objectgroup') return;
    for (const obj of og.objects.filter((o) => o.type === 'building')) {
      const spec = buildingSpecFromObject(obj);
      add({ key: buildingTextureKey(region, obj.name), file: buildingFile(region, obj.name), group: 'building', generate: () => generateBuilding(spec) });
    }
  });

  for (const s of EXTRA_TEXTURES()) add(s);
  cached = list;
  return list;
}

export function manifestByKey(): Map<string, TextureSpec> {
  return new Map(buildManifest().map((s) => [s.key, s]));
}
