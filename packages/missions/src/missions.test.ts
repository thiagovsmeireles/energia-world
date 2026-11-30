import { describe, expect, it } from 'vitest';
import { advance, checkPrerequisites, choose, finalize, MissionError, replay, reportAction, startRun } from './engine';
import { MISSIONS, getMission } from './catalog';
import { validateMission } from './validate';

const ctx = { level: 1, completedMissions: [] as string[], track: null };

describe('catálogo', () => {
  it('cobre os 11 tipos de missão', () => {
    expect(new Set(MISSIONS.map((m) => m.category)).size).toBe(11);
  });
  it.each(MISSIONS.map((m) => [m.id, m] as const))('missão %s é válida no editor', (_id, m) => {
    const errors = validateMission(m).filter((i) => i.level === 'erro');
    expect(errors).toEqual([]);
  });
  it('nenhuma opção insegura concede pontos', () => {
    for (const m of MISSIONS) for (const n of Object.values(m.nodes)) if (n.type === 'decisao') for (const c of n.choices) if (c.safety === 'insegura') expect(c.points).toBe(0);
  });
});

describe('motor de missões', () => {
  const m01 = getMission('m01-boas-vindas')!;

  it('executa o caminho seguro até o sucesso com XP total', () => {
    let run = startRun(m01, ctx);
    run = advance(m01, run);
    run = reportAction(m01, run, { kind: 'visit', target: 'almox' }).run;
    run = reportAction(m01, run, { kind: 'visit', target: 'biblioteca' }).run;
    run = reportAction(m01, run, { kind: 'talk', target: 'instrutor' }).run;
    run = choose(m01, run, 'a').run;
    expect(run.status).toBe('SUCESSO');
    const out = finalize(m01, run);
    expect(out.xp).toBe(100);
    expect(out.competencyDeltas).toEqual([{ competency: 'seguranca', correct: true }]);
  });

  it('ignora ação que não corresponde ao objetivo', () => {
    let run = advance(m01, startRun(m01, ctx));
    const r = reportAction(m01, run, { kind: 'visit', target: 'garagem' });
    expect(r.matched).toBe(false);
    expect(r.run.nodeId).toBe('n2');
  });

  it('decisão insegura interrompe a simulação, zera XP e recomenda estudo', () => {
    const run = replay(m01, ctx, [
      { type: 'advance' },
      { type: 'action', action: { kind: 'visit', target: 'almox' } },
      { type: 'action', action: { kind: 'visit', target: 'biblioteca' } },
      { type: 'action', action: { kind: 'talk', target: 'instrutor' } },
      { type: 'choose', choiceId: 'c' },
    ]);
    expect(run.status).toBe('INTERROMPIDA');
    expect(run.interruption?.reason).toMatch(/interrompida/i);
    const out = finalize(m01, run);
    expect(out.xp).toBe(0);
    expect(out.recommendedDocs).toContain('doc-seg-epi');
  });

  it('o tempo não altera o XP (sem recompensa por pressa)', () => {
    const steps = [
      { type: 'advance' as const },
      { type: 'action' as const, action: { kind: 'visit' as const, target: 'almox' } },
      { type: 'action' as const, action: { kind: 'visit' as const, target: 'biblioteca' } },
      { type: 'action' as const, action: { kind: 'talk' as const, target: 'instrutor' } },
      { type: 'choose' as const, choiceId: 'b' },
    ];
    const a = finalize(m01, { ...replay(m01, ctx, steps), startedAt: 0 });
    const b = finalize(m01, { ...replay(m01, ctx, steps), startedAt: Date.now() - 3600_000 });
    expect(a.xp).toBe(b.xp);
    expect(a.xp).toBe(50);
  });

  it('missão ramificada pode terminar como PARCIAL', () => {
    const m06 = getMission('m06-divergencia-os')!;
    const run = replay(m06, { ...ctx, completedMissions: ['m04-riscos-campo'] }, [
      { type: 'advance' },
      { type: 'action', action: { kind: 'visit', target: 'estrutura12' } },
      { type: 'choose', choiceId: 'c' },
      { type: 'advance' },
      { type: 'action', action: { kind: 'read', target: 'doc-projetos-leitura' } },
      { type: 'choose', choiceId: 'b' },
    ]);
    expect(run.status).toBe('PARCIAL');
    expect(finalize(m06, run).xp).toBeGreaterThan(0);
  });

  it('valida pré-requisitos de missão e trilha', () => {
    const m07 = getMission('m07-planejamento-lm')!;
    expect(checkPrerequisites(m07, ctx).ok).toBe(false);
    expect(() => startRun(m07, ctx)).toThrow(MissionError);
    expect(checkPrerequisites(m07, { level: 1, completedMissions: ['m02-reconhecer-estrutura'], track: 'LINHA_MORTA' }).ok).toBe(true);
    expect(checkPrerequisites(m07, { level: 1, completedMissions: ['m02-reconhecer-estrutura'], track: 'LINHA_VIVA' }).ok).toBe(false);
  });

  it('editor detecta opção insegura com pontos e nó inexistente', () => {
    const bad = structuredClone(m01);
    const n5 = bad.nodes['n5'];
    if (n5.type === 'decisao') { n5.choices[2].points = 10; n5.choices[0].next = 'nao-existe'; }
    const msgs = validateMission(bad).map((i) => i.message).join('|');
    expect(msgs).toMatch(/insegura/);
    expect(msgs).toMatch(/inexistente/);
  });
});
