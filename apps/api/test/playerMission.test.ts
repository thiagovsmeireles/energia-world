import { MISSIONS } from '@energia/missions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { toPlayerMission } from '../src/services/missions';
import { makeEnv, registerPlayer, type TestEnv } from './helpers';

const FORBIDDEN = ['safety', 'points', 'feedback', 'interrupt', 'reference', 'competency', 'next', 'setFlags', 'answer', 'explanation'];

describe('toPlayerMission (sanitizador puro)', () => {
  it('remove o gabarito de TODAS as opções do catálogo e preserva o resto', () => {
    let choices = 0;
    let quizzes = 0;
    let checklists = 0;
    for (const m of MISSIONS) {
      const p = toPlayerMission(m);
      expect(Object.keys(p.nodes)).toEqual(Object.keys(m.nodes));
      for (const [k, n] of Object.entries(p.nodes)) {
        const orig = m.nodes[k]!;
        expect(n.type).toBe(orig.type);
        if (n.type === 'decisao' && orig.type === 'decisao') {
          expect(n.prompt).toBe(orig.prompt);
          expect(n.choices.map((c) => c.id)).toEqual(orig.choices.map((c) => c.id));
          for (const c of n.choices) {
            choices++;
            expect(Object.keys(c).filter((k) => !['requiresClue', 'requiresFlag'].includes(k)).sort()).toEqual(['id', 'text']);
          }
        } else if (n.type === 'quiz') {
          for (const f of ['answer', 'explanation', 'points', 'reference', 'competency', 'next']) expect(n, `${m.id}.${k}`).not.toHaveProperty(f);
          expect(n.options.length).toBeGreaterThanOrEqual(2);
          for (const o of n.options) expect(Object.keys(o).sort()).toEqual(['id', 'text']);
          quizzes++;
        } else if (n.type === 'ramo') {
          expect(n).toEqual({ id: orig.id, type: 'ramo' });
        } else if (n.type === 'checklist' || n.type === 'objetivo') {
          for (const c of n.type === 'checklist' ? n.items.map((i) => i.clue) : [n.clue]) if (c) expect(Object.keys(c).sort()).toEqual(['id', 'title']);
          if (n.type === 'checklist') checklists++;
        } else {
          expect(n).toEqual(orig);
        }
      }
      expect({ ...p, nodes: null }).toEqual({ ...m, nodes: null });
    }
    expect(choices).toBeGreaterThan(20);
    expect(quizzes).toBeGreaterThan(8);
    expect(checklists).toBeGreaterThan(8);
  });

  it('não altera a missão original', () => {
    const m = structuredClone(MISSIONS[0]!);
    toPlayerMission(m);
    expect(m).toEqual(MISSIONS[0]);
  });
});

describe('gabarito não vaza pelas rotas de jogador', () => {
  let env: TestEnv;
  beforeAll(async () => {
    env = await makeEnv();
  });
  afterAll(async () => {
    await env.close();
  });

  it('GET /missions/:id não traz safety/points/feedback/interrupt/reference em nenhuma opção; o feedback só vem após a escolha', async () => {
    const { client } = await registerPlayer(env.app, 'gabarito');
    for (const id of MISSIONS.map((m) => m.id)) {
      const r = await client.get(`/api/missions/${id}`);
      expect(r.status).toBe(200);
      const raw = JSON.stringify(r.body);
      for (const n of Object.values<any>(r.body.nodes)) {
        for (const c of n.choices ?? []) for (const f of FORBIDDEN) expect(c, `${id}.${n.id}`).not.toHaveProperty(f);
      }
      expect(raw).not.toContain('"safety"');
      expect(raw).not.toContain('"answer"');
      expect(raw).not.toContain('"explanation"');
      expect(raw).not.toContain('"setFlags"');
      expect(raw).not.toContain('"interrupt"');
    }

    const run = (await client.post('/api/missions/m01-boas-vindas/runs')).body;
    expect(JSON.stringify(run)).not.toMatch(/"(safety|feedback|interrupt)"/);
    expect(JSON.stringify((await client.get('/api/runs/active')).body)).not.toMatch(/"(safety|feedback|interrupt)"/);
    expect(JSON.stringify((await client.get('/api/missions')).body)).not.toMatch(/"(safety|feedback|interrupt|points)"/);
    for (const step of [
      { type: 'advance' },
      { type: 'action', action: { kind: 'visit', target: 'almox' } },
      { type: 'action', action: { kind: 'visit', target: 'biblioteca' } },
      { type: 'action', action: { kind: 'talk', target: 'instrutor' } },
    ]) {
      const s = await client.post(`/api/runs/${run.runId}/steps`, step);
      expect(JSON.stringify(s.body)).not.toMatch(/"(safety|feedback|interrupt)"/);
    }
    const end = await client.post(`/api/runs/${run.runId}/steps`, { type: 'choose', choiceId: 'a' });
    expect(end.body.log).toMatchObject({ safety: 'segura', correct: true });
    expect(end.body.log.feedback).toContain('EPI');
    expect(end.body.finished.outcome).toMatchObject({ outcome: 'SUCESSO', xp: 100 });
  });
});

describe('execução autoritativa de checklist, pista, quiz e flags pela API', () => {
  let env: TestEnv;
  beforeAll(async () => {
    env = await makeEnv();
  });
  afterAll(async () => {
    await env.close();
  });
  const act = (kind: string, target: string) => ({ type: 'action', action: { kind, target } });

  it('m21: checklist n/N, opção bloqueada sem pista (422), pista libera, quiz explica e conclui', async () => {
    const { client } = await registerPlayer(env.app, 'm21');
    // pré-requisito: m13 concluída pelo caminho seguro
    const r13 = (await client.post('/api/missions/m13-setor-eletricista/runs')).body.runId;
    const steps13: any[] = [
      { type: 'advance' }, act('inspect', 'transformador'), act('inspect', 'isolador'),
      { type: 'choose', choiceId: 'a' }, { type: 'choose', choiceId: 'a' },
    ];
    let last: any;
    for (const st of steps13) last = await client.post(`/api/runs/${r13}/steps`, st);
    expect(last.body.run.status).toBe('SUCESSO');

    const start = await client.post('/api/missions/m21-eletricista-pistas-estrutura/runs');
    expect(start.status).toBe(201);
    const id = start.body.runId;
    await client.post(`/api/runs/${id}/steps`, { type: 'advance' });
    const wrong = await client.post(`/api/runs/${id}/steps`, act('visit', 'garagem'));
    expect(wrong.body.matched).toBe(false);
    const a = await client.post(`/api/runs/${id}/steps`, act('interact', 'placa_config'));
    expect(a.body.matched).toBe(true);
    expect(a.body.gained[0]).toMatchObject({ id: 'c_placa' });
    expect(a.body.run.checklist.n2).toEqual(['placa']);
    // concluir cedo demais = 422
    expect((await client.post(`/api/runs/${id}/steps`, { type: 'advance' })).status).toBe(422);
    await client.post(`/api/runs/${id}/steps`, act('inspect', 'estrutura-demo-a'));
    const done = await client.post(`/api/runs/${id}/steps`, { type: 'advance' });
    expect(done.body.run.nodeId).toBe('n3');
    // opção que exige a pista "relato" (não coletada) é recusada pelo servidor
    const locked = await client.post(`/api/runs/${id}/steps`, { type: 'choose', choiceId: 'a' });
    expect(locked.status).toBe(422);
    const ok = await client.post(`/api/runs/${id}/steps`, { type: 'choose', choiceId: 'b' });
    expect(ok.body.log.points).toBe(15);
    const quiz = await client.post(`/api/runs/${id}/steps`, { type: 'choose', choiceId: 'b' });
    expect(quiz.status).toBe(200);
    expect(quiz.body.log.correct).toBe(false);
    expect(quiz.body.log.feedback).toMatch(/inspeção visual/i);
    const end = await client.post(`/api/runs/${id}/steps`, { type: 'advance' });
    expect(end.body.run.status).toBe('SUCESSO');
    expect(end.body.finished.outcome.xp).toBeGreaterThan(0);
    expect(end.body.finished.outcome.xp).toBeLessThan(190); // sem a pista e com o quiz errado
  });
});
