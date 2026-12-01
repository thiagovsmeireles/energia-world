import { describe, expect, it } from 'vitest';
import { MISSIONS, type Mission } from '@energia/missions';
import { previewNode, startPreview, stepPreview } from './missionPreview';

const m01 = (): Mission => ({ ...structuredClone(MISSIONS[0]!), status: 'RASCUNHO', prerequisites: { minLevel: 50 } });

describe('pré-visualização local da missão (sem gravar resultado)', () => {
  it('executa rascunho ignorando status e pré-requisitos até o sucesso', () => {
    let s = startPreview(m01(), 0);
    expect(previewNode(s).type).toBe('dialogo');
    s = stepPreview(s, { type: 'advance' });
    s = stepPreview(s, { type: 'complete-objective' });
    s = stepPreview(s, { type: 'complete-objective' });
    s = stepPreview(s, { type: 'complete-objective' });
    expect(previewNode(s).type).toBe('decisao');
    s = stepPreview(s, { type: 'choose', choiceId: 'a' });
    expect(s.lastLog).toMatchObject({ safety: 'segura', correct: true });
    expect(s.outcome).toMatchObject({ outcome: 'SUCESSO', score: 20, maxScore: 20, xp: 100 });
  });

  it('decisão insegura interrompe com explicação e 0 XP', () => {
    let s = startPreview(m01(), 0);
    for (const step of ['advance', 'complete-objective', 'complete-objective', 'complete-objective'] as const) s = stepPreview(s, { type: step });
    s = stepPreview(s, { type: 'choose', choiceId: 'c' });
    expect(s.run.status).toBe('INTERROMPIDA');
    expect(s.run.interruption?.reason).toMatch(/Simulação interrompida/);
    expect(s.outcome).toMatchObject({ outcome: 'INTERROMPIDA', xp: 0, recommendedDocs: ['doc-seg-epi'] });
    // Passos após o término são ignorados.
    expect(stepPreview(s, { type: 'advance' })).toBe(s);
  });

  it('não altera a missão original', () => {
    const original = m01();
    startPreview(original, 0);
    expect(original.status).toBe('RASCUNHO');
    expect(original.prerequisites).toEqual({ minLevel: 50 });
  });
});
