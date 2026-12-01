import { MISSIONS } from '@energia/missions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { toPlayerMission } from '../src/services/missions';
import { makeEnv, registerPlayer, type TestEnv } from './helpers';

const FORBIDDEN = ['safety', 'points', 'feedback', 'interrupt', 'reference', 'competency', 'next'];

describe('toPlayerMission (sanitizador puro)', () => {
  it('remove o gabarito de TODAS as opções do catálogo e preserva o resto', () => {
    let choices = 0;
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
            expect(Object.keys(c).sort()).toEqual(['id', 'text']);
          }
        } else {
          expect(n).toEqual(orig);
        }
      }
      expect({ ...p, nodes: null }).toEqual({ ...m, nodes: null });
    }
    expect(choices).toBeGreaterThan(20);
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
