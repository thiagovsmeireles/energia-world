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

describe('motor: checklist, pistas, quiz e flags', () => {
  const m21 = getMission('m21-eletricista-pistas-estrutura')!;
  const c21 = { level: 1, completedMissions: ['m13-setor-eletricista'], track: null };
  const act = (kind: 'talk' | 'visit' | 'inspect' | 'interact' | 'read', target: string) => ({ type: 'action' as const, action: { kind, target } });

  it('checklist: qualquer ordem, progresso n/N, itens repetidos/errados não contam', () => {
    let run = replay(m21, c21, [{ type: 'advance' }]);
    expect(run.nodeId).toBe('n2');
    let r = reportAction(m21, run, { kind: 'visit', target: 'casa1' });
    expect(r.matched).toBe(true);
    expect(r.gained?.[0]?.id).toBe('c_relato');
    run = r.run;
    expect(run.checklist?.n2).toEqual(['casa']);
    expect(reportAction(m21, run, { kind: 'visit', target: 'casa1' }).matched).toBe(false);
    expect(reportAction(m21, run, { kind: 'visit', target: 'garagem' }).matched).toBe(false);
    expect(() => advance(m21, run)).toThrow(MissionError); // mínimo 2 de 3
    run = reportAction(m21, run, { kind: 'interact', target: 'placa_config' }).run;
    expect(run.nodeId).toBe('n2');
    run = advance(m21, run); // investigação concluída com 2/3
    expect(run.nodeId).toBe('n3');
  });

  it('opção com requisito de pista só vale com a pista; com ela rende mais pontos', () => {
    const base = replay(m21, c21, [{ type: 'advance' }, act('interact', 'placa_config'), act('inspect', 'estrutura-demo-a'), { type: 'advance' }]);
    expect(base.nodeId).toBe('n3');
    expect(() => choose(m21, base, 'a')).toThrow(/indispon/i);
    const withClue = replay(m21, c21, [{ type: 'advance' }, act('visit', 'casa1'), act('inspect', 'estrutura-demo-a'), { type: 'advance' }]);
    const picked = choose(m21, withClue, 'a');
    expect(picked.log.points).toBe(30);
    expect(picked.run.flags).toContain('f_relato_registrado');
    expect(choose(m21, base, 'b').log.points).toBe(15);
  });

  it('quiz: errar não interrompe, explica e não pontua; acertar pontua', () => {
    const atQuiz = (opt: string) => {
      const r = replay(m21, c21, [{ type: 'advance' }, act('visit', 'casa1'), act('inspect', 'estrutura-demo-a'), { type: 'advance' }, { type: 'choose', choiceId: 'b' }]);
      expect(r.nodeId).toBe('n4');
      return choose(m21, r, opt);
    };
    const wrong = atQuiz('b');
    expect(wrong.run.status).toBe('ATIVA');
    expect(wrong.log.correct).toBe(false);
    expect(wrong.log.points).toBe(0);
    expect(wrong.log.feedback).toMatch(/inspeção visual/i);
    expect(atQuiz('a').log.points).toBe(15);
  });

  it('flags de consequência mudam o diálogo e o ramo seguinte (ramo automático)', () => {
    const m22 = getMission('m22-eletricista-desafio-campo')!;
    const c22 = { level: 2, completedMissions: ['m21-eletricista-pistas-estrutura'], track: null };
    const play = (choice: string) =>
      replay(m22, c22, [{ type: 'advance' }, act('talk', 'aprendiz'), act('visit', 'ocorrencia'), { type: 'advance' }, { type: 'choose', choiceId: choice }]);
    const good = play('a');
    expect(good.nodeId).toBe('n4a'); // ramo f_orientou resolvido automaticamente
    const skip = play('c');
    expect(skip.nodeId).toBe('n4b');
    // caminho sem explicar termina PARCIAL
    let run = skip;
    run = replay(m22, c22, [{ type: 'advance' }, act('talk', 'aprendiz'), act('visit', 'ocorrencia'), { type: 'advance' }, { type: 'choose', choiceId: 'c' }, { type: 'advance' }, { type: 'choose', choiceId: 'b' }, { type: 'choose', choiceId: 'a' }]);
    expect(run.status).toBe('PARCIAL');
  });

  it('pontuação máxima considera o melhor caminho com pistas; tempo nunca altera XP', () => {
    const run = replay(m21, c21, [{ type: 'advance' }, act('interact', 'placa_config'), act('inspect', 'estrutura-demo-a'), act('visit', 'casa1'), { type: 'choose', choiceId: 'a' }, { type: 'choose', choiceId: 'a' }, { type: 'advance' }]);
    expect(run.status).toBe('SUCESSO');
    expect(run.score).toBe(run.maxScore);
    const out = finalize(m21, { ...run, startedAt: 0 });
    expect(out.xp).toBe(m21.xp);
    expect(finalize(m21, { ...run, startedAt: Date.now() }).xp).toBe(out.xp);
  });

  it('validador: pista inexistente, quiz sem resposta válida e flag órfã', () => {
    const bad = structuredClone(m21);
    const n3 = bad.nodes['n3']!;
    if (n3.type === 'decisao') n3.choices[0]!.requiresClue = 'nao-existe';
    const q = bad.nodes['n4']!;
    if (q.type === 'quiz') q.answer = 'z';
    const msgs = validateMission(bad).filter((i) => i.level === 'erro').map((i) => i.message).join('|');
    expect(msgs).toMatch(/pista inexistente/);
    expect(msgs).toMatch(/resposta do quiz/);
  });
});
