import { describe, expect, it } from 'vitest';
import { MISSIONS, TRAILS, validateMission } from '@energia/missions';
import { SECTORS } from '@energia/shared';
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
