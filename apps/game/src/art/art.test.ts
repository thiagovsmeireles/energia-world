import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE, NPCS, PALETTES, TILESET_COLUMNS, TILESET_COUNT, TILE_SIZE, VEHICLES, sanitizeAppearance } from '@energia/game-core';
import { generateCharacterFrame, generateCharacterSheet, helmetBaseColor, bootsBaseColor } from './character/draw';
import { CHAR_ANIMS, CHAR_COLS, CHAR_DIRS, CHAR_H, CHAR_ROWS, CHAR_W, charFrame } from './character/layout';
import { buildManifest } from './manifest';
import { npcAppearance } from './npcs';
import { PAINTED_GIDS, generateTileset } from './tiles';
import { VEH_FRAME, generateVehicleSheet, generateVehicleTopDown, vehicleBodySize, vehicleTopBodySize } from './vehicles';
import { rasterToPng, pngToRaster } from './adapters/png';
import { alpha, type MemoryRaster } from './raster';

function countColor(r: MemoryRaster, color: number) {
  let n = 0;
  for (let j = 0; j < r.height; j++) for (let i = 0; i < r.width; i++) {
    const c = r.getPixel(i, j);
    if (alpha(c) > 0 && c >>> 8 === color >>> 8) n++;
  }
  return n;
}

describe('tileset', () => {
  it('tem as dimensões esperadas e todos os GIDs do game-core pintados', () => {
    const ts = generateTileset();
    expect(ts.width).toBe(TILESET_COLUMNS * TILE_SIZE);
    expect(ts.height).toBe((TILESET_COUNT / TILESET_COLUMNS) * TILE_SIZE);
    expect(PAINTED_GIDS.length).toBeGreaterThanOrEqual(23);
    expect(ts.countOpaque(0, 0, 32, 32)).toBe(32 * 32); // grama sem buracos
  });
});

describe('personagem', () => {
  const sheet = generateCharacterSheet(DEFAULT_APPEARANCE);
  it('spritesheet com todas as direções e animações', () => {
    expect(sheet.width).toBe(CHAR_COLS * CHAR_W);
    expect(sheet.height).toBe(CHAR_ROWS * CHAR_H);
    expect(CHAR_DIRS).toEqual(['down', 'left', 'right', 'up']);
    expect(CHAR_ANIMS.walk.count).toBeGreaterThanOrEqual(4);
    for (const a of ['idle', 'walk', 'interact', 'use', 'celebrate', 'alert'] as const) expect(CHAR_ANIMS[a].count).toBeGreaterThan(0);
  });
  it('todo quadro tem pixels (nenhum quadro vazio) e os índices são únicos', () => {
    const seen = new Set<number>();
    for (const dir of CHAR_DIRS) for (const [anim, def] of Object.entries(CHAR_ANIMS)) for (let i = 0; i < def.count; i++) {
      const f = charFrame(dir, anim as keyof typeof CHAR_ANIMS, i);
      expect(seen.has(f)).toBe(false);
      seen.add(f);
      const ox = (f % CHAR_COLS) * CHAR_W, oy = Math.floor(f / CHAR_COLS) * CHAR_H;
      expect(sheet.countOpaque(ox, oy, CHAR_W, CHAR_H), `${dir}/${anim}/${i}`).toBeGreaterThan(200);
    }
  });
  it('EPI obrigatório (capacete e botina) aparece em TODOS os quadros de todas as direções', () => {
    const helmet = helmetBaseColor(DEFAULT_APPEARANCE), boots = bootsBaseColor(DEFAULT_APPEARANCE);
    for (const dir of CHAR_DIRS) for (const [anim, def] of Object.entries(CHAR_ANIMS)) for (let i = 0; i < def.count; i++) {
      const f = generateCharacterFrame(DEFAULT_APPEARANCE, dir, anim as keyof typeof CHAR_ANIMS, i);
      expect(countColor(f, helmet), `capacete ${dir}/${anim}/${i}`).toBeGreaterThan(15);
      expect(countColor(f, boots), `botina ${dir}/${anim}/${i}`).toBeGreaterThan(4);
    }
  });
  it('mesmo pedindo remover EPI, a aparência sanitizada mantém capacete e botina visíveis', () => {
    const hacked = sanitizeAppearance({ ...DEFAULT_APPEARANCE, ppe: { helmet: false, boots: false, gloves: false, glasses: false } as never });
    expect(hacked.ppe.helmet).toBe(true);
    expect(hacked.ppe.boots).toBe(true);
    const f = generateCharacterFrame(hacked, 'down', 'idle', 0);
    expect(countColor(f, helmetBaseColor(hacked))).toBeGreaterThan(15);
  });
  it('cores de capacete e gênero (masculino/feminino) geram artes distintas preservando EPI', () => {
    const a = generateCharacterFrame({ ...DEFAULT_APPEARANCE, helmet: 0 }, 'down', 'idle', 0);
    const b = generateCharacterFrame({ ...DEFAULT_APPEARANCE, helmet: 2 }, 'down', 'idle', 0);
    expect(Buffer.compare(Buffer.from(a.data), Buffer.from(b.data))).not.toBe(0);
    expect(PALETTES.helmet.length).toBe(5);

    const masc = generateCharacterFrame({ ...DEFAULT_APPEARANCE, gender: 'masculino', hair: 5 }, 'down', 'idle', 0);
    const fem = generateCharacterFrame({ ...DEFAULT_APPEARANCE, gender: 'feminino', hair: 5 }, 'down', 'idle', 0);
    expect(Buffer.compare(Buffer.from(masc.data), Buffer.from(fem.data))).not.toBe(0);
    expect(countColor(fem, helmetBaseColor(DEFAULT_APPEARANCE))).toBeGreaterThan(15);
    expect(countColor(fem, bootsBaseColor(DEFAULT_APPEARANCE))).toBeGreaterThan(4);
  });
  it('mesma aparência gera exatamente a mesma arte (determinismo)', () => {
    const a = generateCharacterSheet(DEFAULT_APPEARANCE), b = generateCharacterSheet(DEFAULT_APPEARANCE);
    expect(Buffer.compare(Buffer.from(a.data), Buffer.from(b.data))).toBe(0);
  });
  it('10 NPCs com aparências completas e distintas', () => {
    expect(NPCS).toHaveLength(10);
    const sigs = new Set(NPCS.map((n) => JSON.stringify(npcAppearance(n))));
    expect(sigs.size).toBe(10);
  });
});

describe('veículos', () => {
  it('12 veículos, 4 quadros + sprite top-down 360° com pixels em todos', () => {
    expect(VEHICLES).toHaveLength(12);
    for (const v of VEHICLES) {
      const s = generateVehicleSheet(v);
      expect(s.width).toBe(VEH_FRAME * 4);
      const minPx = v.kind === 'moto' ? 400 : 1200;
      for (let i = 0; i < 4; i++) expect(s.countOpaque(i * VEH_FRAME, 0, VEH_FRAME, VEH_FRAME), `${v.id}/${i}`).toBeGreaterThan(minPx);
      const b = vehicleBodySize(v.kind, 'right'), c = vehicleBodySize(v.kind, 'down');
      expect(b.w).toBe(c.h);
      expect(b.h).toBe(c.w);

      const top = generateVehicleTopDown(v);
      expect(top.width).toBe(VEH_FRAME);
      expect(top.height).toBe(VEH_FRAME);
      expect(top.countOpaque(0, 0, VEH_FRAME, VEH_FRAME), `top/${v.id}`).toBeGreaterThan(minPx);
      const tb = vehicleTopBodySize(v.kind);
      expect(tb.w).toBe(tb.h);
    }
  });
});

describe('manifesto de texturas', () => {
  const m = buildManifest();
  it('chaves e arquivos únicos; arquivos .png relativos', () => {
    expect(new Set(m.map((s) => s.key)).size).toBe(m.length);
    expect(new Set(m.map((s) => s.file)).size).toBe(m.length);
    for (const s of m) expect(s.file).toMatch(/^[a-z0-9_/]+\.png$/);
  });
  it('cobre prédios, NPCs, veículos, postes e componentes', () => {
    const keys = new Set(m.map((s) => s.key));
    for (const n of NPCS) expect(keys.has(`char_npc_${n.id}`)).toBe(true);
    for (const v of VEHICLES) expect(keys.has(`veh_${v.id}`)).toBe(true);
    for (const k of ['obj_pole', 'obj_pole_trafo', 'obj_lamp', 'obj_structure_a', 'cmp_trafo', 'tileset', 'char_player']) expect(keys.has(k)).toBe(true);
    expect([...keys].filter((k) => k.startsWith('bld_')).length).toBeGreaterThanOrEqual(20);
  });
  it('PNG exportado volta idêntico (adaptador pngjs)', () => {
    const t = m.find((s) => s.key === 'ob_tree_0')!.generate() as MemoryRaster;
    const back = pngToRaster(rasterToPng(t));
    expect(Buffer.compare(Buffer.from(t.data), Buffer.from(back.data))).toBe(0);
  });
});
