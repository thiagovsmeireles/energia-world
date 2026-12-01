import { describe, expect, it } from 'vitest';
import { buildAllMaps } from '@energia/game-core';
import type { RegionId } from '@energia/shared';
import { generateInteriorProp, generateInteriorRoom } from '../art/interiors';
import { alpha } from '../art/raster';
import { buildCollision, footRect } from './collision';
import { buildingDoorCandidate, pointInRect, resolveTarget } from './interaction';
import {
  buildInteriorCandidates,
  buildInteriorCollision,
  buildInteriorSpec,
  resolveInteriorKind,
  type InteriorKind,
} from './interiors';
import { parseRegion, propsOf } from './region';

function hasOpaquePixels(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]! > 0) return true;
  }
  return false;
}

describe('interiors (dados, colisão e retorno no mapa)', () => {
  const maps = buildAllMaps();
  const regionIds = Object.keys(maps) as RegionId[];

  it('cobre todos os edifícios das 5 regiões com spawn, saída e retorno externos livres', () => {
    let totalBuildings = 0;

    for (const regionId of regionIds) {
      const region = parseRegion(regionId, maps[regionId]!);
      const extCollision = buildCollision(region, { clientExtras: true });

      for (const b of region.byType.building) {
        totalBuildings++;
        const label = String(propsOf(b).label ?? b.name);
        const spec = buildInteriorSpec(regionId, b.name, label);
        const intCollision = buildInteriorCollision(spec);

        // Spawn interno deve estar livre e fora da zona de saída
        expect(intCollision.isBlocked(footRect(spec.spawn.x, spec.spawn.y)), `${regionId}/${b.name} spawn bloqueado`).toBe(false);
        expect(pointInRect(spec.spawn.x, spec.spawn.y - 2, spec.exitZone), `${regionId}/${b.name} spawn dentro da saída`).toBe(false);

        // Corredor livre entre spawn e exitZone
        for (let y = spec.spawn.y; y <= spec.exitZone.y + 4; y += 4) {
          expect(intCollision.isBlocked(footRect(spec.spawn.x, y)), `${regionId}/${b.name} corredor bloqueado em y=${y}`).toBe(false);
        }

        // Retorno externo em frente à porta deve estar livre na colisão da região
        const door = buildingDoorCandidate(b);
        const returnPos = { x: door.x, y: door.y + 18 };
        expect(extCollision.isBlocked(footRect(returnPos.x, returnPos.y)), `${regionId}/${b.name} retorno externo bloqueado`).toBe(false);
      }
    }

    expect(totalBuildings).toBeGreaterThanOrEqual(22);
  });

  it('mapeia corretamente todos os tipos de edifício', () => {
    expect(resolveInteriorKind('treinamento')).toBe('treinamento');
    expect(resolveInteriorKind('biblioteca')).toBe('biblioteca');
    expect(resolveInteriorKind('base')).toBe('base');
    expect(resolveInteriorKind('consultorio')).toBe('consultorio');
    expect(resolveInteriorKind('supervisao')).toBe('supervisao');
    expect(resolveInteriorKind('garagem')).toBe('garagem');
    expect(resolveInteriorKind('almox')).toBe('almox');
    expect(resolveInteriorKind('casa_comando')).toBe('casa_comando');
    expect(resolveInteriorKind('casa1')).toBe('casa');
    expect(resolveInteriorKind('predio_Mercado')).toBe('loja');
    expect(resolveInteriorKind('predio_Loja')).toBe('loja');
    expect(resolveInteriorKind('predio_Galpão')).toBe('galpao');
    expect(resolveInteriorKind('predio_Escritórios')).toBe('escritorio');
  });

  it('gera candidatos interativos e candidato de saída alcançável', () => {
    const spec = buildInteriorSpec('vila', 'treinamento', 'Centro de Treinamento');
    const candidates = buildInteriorCandidates(spec);
    const exit = candidates.find((c) => c.id === 'exit');
    expect(exit).toBeDefined();
    expect(exit?.kind).toBe('building');
    expect(candidates.some((c) => c.kind === 'object' && c.id === 'quadro_trilhas')).toBe(true);
    // Ao andar para a porta olhando para baixo, o alvo deve resolver para 'exit'
    const resolved = resolveTarget({ x: spec.spawn.x, y: spec.exitZone.y, dir: 'down' }, candidates);
    expect(resolved?.id).toBe('exit');
  });

  it('impede saída dos limites do quarto pela colisão das paredes', () => {
    const spec = buildInteriorSpec('vila', 'biblioteca', 'Biblioteca Técnica');
    const c = buildInteriorCollision(spec);
    expect(c.isBlocked(footRect(spec.spawn.x, 40))).toBe(true); // parede norte
    expect(c.isBlocked(footRect(8, 200))).toBe(true); // parede oeste
    expect(c.isBlocked(footRect(c.widthPx - 8, 200))).toBe(true); // parede leste
    expect(c.isBlocked(footRect(40, c.heightPx - 10))).toBe(true); // parede sul fora da porta
  });
});

describe('arte procedural dos interiores', () => {
  const samples: [RegionId, string, string, InteriorKind][] = [
    ['vila', 'treinamento', 'Centro de Treinamento', 'treinamento'],
    ['vila', 'biblioteca', 'Biblioteca Técnica', 'biblioteca'],
    ['vila', 'base', 'Base Operacional', 'base'],
    ['vila', 'consultorio', 'Consultório Médico', 'consultorio'],
    ['vila', 'supervisao', 'Sala de Supervisão', 'supervisao'],
    ['vila', 'garagem', 'Garagem', 'garagem'],
    ['vila', 'almox', 'Almoxarifado', 'almox'],
    ['subestacao', 'casa_comando', 'Casa de Comando', 'casa_comando'],
    ['rede', 'casa1', 'Residência 1', 'casa'],
    ['cidade', 'predio_Mercado', 'Mercado', 'loja'],
    ['cidade', 'predio_Galpão', 'Galpão', 'galpao'],
    ['cidade', 'predio_Escritórios', 'Escritórios', 'escritorio'],
  ];

  it('gera quartos e móveis determinísticos e não vazios para todos os estilos', () => {
    for (const [regionId, buildingId, label, expectedKind] of samples) {
      const spec = buildInteriorSpec(regionId, buildingId, label);
      expect(spec.kind).toBe(expectedKind);

      const roomA = generateInteriorRoom(spec);
      const roomB = generateInteriorRoom(spec);
      expect(roomA.width).toBe(spec.tilesW * 32);
      expect(roomA.height).toBe(spec.tilesH * 32);
      expect(Buffer.from(roomA.data).equals(Buffer.from(roomB.data))).toBe(true);
      expect(alpha(roomA.getPixel(spec.spawn.x, spec.spawn.y))).toBe(255);

      for (const prop of spec.props) {
        const propRaster = generateInteriorProp(prop, spec.accentColor);
        expect(propRaster.width).toBe(prop.tw * 32);
        expect(propRaster.height).toBe(prop.th * 32);
        expect(hasOpaquePixels(propRaster.data)).toBe(true);
      }
    }
  });
});
