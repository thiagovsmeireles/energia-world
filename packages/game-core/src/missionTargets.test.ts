import { describe, expect, it } from 'vitest';
import { MT_STRUCTURE_GUIDES } from '@energia/knowledge';
import { MISSIONS, TRAILS, validateMission } from '@energia/missions';
import { SECTORS } from '@energia/shared';
import { REGION_HEIGHT_TILES, REGION_WIDTH_TILES, buildAllMaps } from './regions';
import { getWorldTargets } from './worldTargets';

const world = getWorldTargets();

describe('alvos de missão existem no mundo', () => {
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s: todos os alvos existem (mapas, NPCs, biblioteca)', (_id, m) => {
    const missing = validateMission(m, { world }).filter((i) => i.message.includes('não existe no mundo'));
    expect(missing).toEqual([]);
  });

  it('o NPC que dá a missão existe', () => {
    for (const m of MISSIONS) expect(world.talk.has(m.giverNpc), `${m.id}: ${m.giverNpc}`).toBe(true);
  });

  it('o validador detecta alvo inexistente', () => {
    const bad = structuredClone(MISSIONS[0]!);
    const n = bad.nodes['n2']!;
    if (n.type === 'objetivo') n.action.target = 'lugar-que-nao-existe';
    expect(validateMission(bad, { world }).some((i) => i.message.includes('não existe no mundo'))).toBe(true);
  });
});

describe('trilhas por setor', () => {
  it('cada um dos 8 setores tem uma trilha com 3+ missões encadeadas por pré-requisitos', () => {
    expect(TRAILS).toHaveLength(SECTORS.length);
    for (const s of SECTORS) {
      const t = TRAILS.find((x) => x.sector === s.id);
      expect(t, s.id).toBeTruthy();
      expect(t!.missions.length).toBeGreaterThanOrEqual(3);
      t!.missions.forEach((id, i) => {
        const m = MISSIONS.find((x) => x.id === id);
        expect(m, id).toBeTruthy();
        if (i > 0) expect(m!.prerequisites.missions).toContain(t!.missions[i - 1]);
      });
    }
  });
});

describe('mapas 8x maiores e cobertura total de postes com informações técnicas', () => {
  it('todas as 5 regiões têm 160x112 tiles (8x área de 56x40) e todos os postes têm metadados completos', () => {
    const maps = buildAllMaps();
    const validCodes = new Set<string>(MT_STRUCTURE_GUIDES.map((g) => g.code));
    const seenCodes = new Set<string>();
    const seenPoleCodes = new Set<string>();

    for (const [regionId, map] of Object.entries(maps)) {
      expect(map.width, `${regionId}.width`).toBe(REGION_WIDTH_TILES);
      expect(map.height, `${regionId}.height`).toBe(REGION_HEIGHT_TILES);
      expect(map.width * map.height).toBe(56 * 40 * 8);

      const og = map.layers.find((l) => l.type === 'objectgroup');
      const poles = og && og.type === 'objectgroup' ? og.objects.filter((o) => o.type === 'pole') : [];
      expect(poles.length, `${regionId} precisa ter postes`).toBeGreaterThanOrEqual(10);

      for (const p of poles) {
        const propVal = (k: string) => p.properties.find((x) => x.name === k)?.value;
        const poleCode = String(propVal('poleCode') ?? '');
        const structureCode = String(propVal('structureCode') ?? '');
        const voltage = String(propVal('voltage') ?? '');
        const circuit = String(propVal('circuit') ?? '');
        const poleSpec = String(propVal('poleSpec') ?? '');
        const notes = String(propVal('notes') ?? '');

        expect(poleCode.length, `${regionId} poleCode`).toBeGreaterThan(0);
        expect(seenPoleCodes.has(poleCode), `poleCode duplicado ${poleCode}`).toBe(false);
        seenPoleCodes.add(poleCode);
        expect(validCodes.has(structureCode), `${regionId}/${poleCode} structureCode inválido: ${structureCode}`).toBe(true);
        seenCodes.add(structureCode);
        expect(voltage.length, `${poleCode} voltage`).toBeGreaterThan(0);
        expect(circuit.length, `${poleCode} circuit`).toBeGreaterThan(0);
        expect(poleSpec.length, `${poleCode} poleSpec`).toBeGreaterThan(0);
        expect(notes.length, `${poleCode} notes`).toBeGreaterThan(0);
      }
    }

    for (const code of validCodes) {
      expect(seenCodes.has(code), `estrutura ${code} não colocada em nenhum poste`).toBe(true);
    }
  });
});
