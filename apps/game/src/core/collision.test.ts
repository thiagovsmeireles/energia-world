import { describe, expect, it } from 'vitest';
import { NPCS, TILE_SIZE, buildAllMaps } from '@energia/game-core';
import { buildCollision, footRect, poleBase } from './collision';
import { buildInteriorCollision, buildInteriorSpec } from './interiors';
import { REGION_IDS, findSpawn, npcFeet, parseRegion } from './region';

const regions = Object.fromEntries(REGION_IDS.map((id) => [id, parseRegion(id, buildAllMaps()[id])]));

describe('grade de colisão', () => {
  it('bordas do mapa e fora dele são sólidas', () => {
    const c = buildCollision(regions.vila!);
    expect(c.isBlocked({ x: -1, y: 100, w: 10, h: 10 })).toBe(true);
    expect(c.isBlocked({ x: c.widthPx - 4, y: 100, w: 10, h: 10 })).toBe(true);
  });
  it('prédios são sólidos e a calçada em frente à porta é livre', () => {
    const r = regions.vila!;
    const c = buildCollision(r);
    const b = r.byType.building.find((o) => o.name === 'biblioteca')!;
    expect(c.isBlocked(footRect(b.x + b.width / 2, b.y + b.height / 2))).toBe(true);
    expect(c.isBlocked(footRect(b.x + b.width / 2, b.y + b.height + 12))).toBe(false);
  });
  it('árvores (tile != 0 em obstaculos) bloqueiam', () => {
    const r = regions.vila!;
    const c = buildCollision(r);
    const i = r.obstacles.findIndex((t) => t !== 0);
    const tx = i % r.tilesW, ty = Math.floor(i / r.tilesW);
    expect(c.isTileSolid(tx, ty)).toBe(true);
    expect(c.isBlocked({ x: tx * TILE_SIZE + 2, y: ty * TILE_SIZE + 2, w: 4, h: 4 })).toBe(true);
  });
  it('decor com solid=true bloqueia (trafo de força na subestação)', () => {
    const r = regions.subestacao!;
    const c = buildCollision(r);
    const d = r.byType.decor.find((o) => o.name === 'trafo_forca')!;
    expect(c.isBlocked(footRect(d.x + d.width / 2, d.y + d.height / 2))).toBe(true);
  });
  it('extras do cliente: base de postes só bloqueia com clientExtras', () => {
    const r = regions.rede!;
    const p = r.byType.pole[0]!;
    const base = poleBase(p.x + p.width / 2, p.y + p.height - 2);
    const probe = { x: base.x + 2, y: base.y + 2, w: 4, h: 4 };
    expect(buildCollision(r).isBlocked(probe)).toBe(false);
    expect(buildCollision(r, { clientExtras: true }).isBlocked(probe)).toBe(true);
  });
  it('todos os spawns e todos os NPCs estão em chão livre', () => {
    for (const id of REGION_IDS) {
      const r = regions[id]!;
      const c = buildCollision(r, { clientExtras: true });
      for (const s of r.byType.spawn) {
        const p = findSpawn(r, s.name);
        expect(c.isBlocked(footRect(p.x, p.y)), `${id}/${s.name}`).toBe(false);
      }
      for (const n of NPCS.filter((x) => x.region === id && !x.interior)) {
        const p = npcFeet(n.tile);
        expect(c.isBlocked(footRect(p.x, p.y)), `${id}/${n.id}`).toBe(false);
      }
      for (const n of NPCS.filter((x) => x.region === id && x.interior)) {
        const spec = buildInteriorSpec(id, n.interior!, n.interior!);
        const ic = buildInteriorCollision(spec);
        const p = npcFeet(n.tile);
        expect(ic.isBlocked(footRect(p.x, p.y)), `interior:${n.interior}/${n.id}`).toBe(false);
      }
    }
  });
  it('retângulos mesclados reduzem a quantidade de corpos físicos', () => {
    const r = regions.campo!;
    const c = buildCollision(r);
    const solidTiles = r.obstacles.filter((t) => t !== 0).length;
    expect(c.rects.length).toBeLessThan(solidTiles);
  });
});
