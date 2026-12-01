import { MISSIONS } from '@energia/missions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, loginAs, makeEnv, registerPlayer, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.close();
});

const M01 = 'm01-boas-vindas';
const act = (kind: string, target: string) => ({ type: 'action', action: { kind, target } });

/** Executa a m01 até a decisão final, devolvendo o runId. */
async function playM01ToDecision(c: Client): Promise<string> {
  const start = await c.post(`/api/missions/${M01}/runs`);
  expect(start.status).toBe(201);
  const runId: string = start.body.runId;
  expect((await c.post(`/api/runs/${runId}/steps`, { type: 'advance' })).body.run.nodeId).toBe('n2');
  expect((await c.post(`/api/runs/${runId}/steps`, act('visit', 'almox'))).body.matched).toBe(true);
  expect((await c.post(`/api/runs/${runId}/steps`, act('visit', 'biblioteca'))).body.matched).toBe(true);
  const talk = await c.post(`/api/runs/${runId}/steps`, act('talk', 'instrutor'));
  expect(talk.body.run.nodeId).toBe('n5');
  return runId;
}

describe('listagem e leitura de missões', () => {
  it('lista todas as missões publicadas do catálogo com disponibilidade calculada', async () => {
    const { client } = await registerPlayer(env.app, 'lista');
    const r = await client.get('/api/missions');
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(MISSIONS.length);
    const m01 = r.body.find((m: any) => m.id === M01);
    expect(m01).toMatchObject({ available: true, completed: false, lastOutcome: null, missing: [] });
    const m02 = r.body.find((m: any) => m.id === 'm02-reconhecer-estrutura');
    expect(m02.available).toBe(false);
    expect(m02.missing.join(' ')).toContain(M01);
  });

  it('GET missão publicada devolve o grafo; id inexistente = 404; requer autenticação', async () => {
    const { client } = await registerPlayer(env.app, 'get');
    const ok = await client.get(`/api/missions/${M01}`);
    expect(ok.status).toBe(200);
    expect(ok.body.nodes.n1).toBeTruthy();
    expect((await client.get('/api/missions/nao-existe')).status).toBe(404);
    expect((await new Client(env.app).get(`/api/missions/${M01}`)).status).toBe(401);
  });

  it('missão não publicada some para jogadores', async () => {
    const { client } = await registerPlayer(env.app, 'naopub');
    await env.db.query(`UPDATE missions SET status = 'RASCUNHO' WHERE id = 'm12-comunicacao-ocorrencia'`);
    try {
      expect((await client.get('/api/missions')).body).toHaveLength(MISSIONS.length - 1);
      expect((await client.get('/api/missions/m12-comunicacao-ocorrencia')).status).toBe(404);
      expect((await client.post('/api/missions/m12-comunicacao-ocorrencia/runs')).status).toBe(404);
    } finally {
      await env.db.query(`UPDATE missions SET status = 'PUBLICADO' WHERE id = 'm12-comunicacao-ocorrencia'`);
    }
  });
});

describe('execução autoritativa da m01', () => {
  it('missão completa pelo HTTP: XP, nível, conclusão e persistência no banco', async () => {
    const { client, id } = await registerPlayer(env.app, 'm01ok');
    const runId = await playM01ToDecision(client);

    const end = await client.post(`/api/runs/${runId}/steps`, { type: 'choose', choiceId: 'a' });
    expect(end.status).toBe(200);
    expect(end.body.log).toMatchObject({ choiceId: 'a', safety: 'segura', correct: true });
    expect(end.body.run.status).toBe('SUCESSO');
    expect(end.body.finished.outcome).toMatchObject({ outcome: 'SUCESSO', missionId: M01 });
    expect(end.body.finished.outcome.xp).toBe(100);
    expect(end.body.finished.progress).toMatchObject({ xp: 100, level: 2 });
    expect(end.body.finished.newAchievements).toContain('primeiro_passo');

    const progress = await client.get('/api/progress');
    expect(progress.body.xp).toBe(100);
    expect(progress.body.completedMissions).toEqual([M01]);

    const row = await env.db.query<{ outcome: string; xp: number; score: number }>('SELECT outcome, xp, score FROM mission_results WHERE user_id = $1', [id]);
    expect(row.rows).toEqual([{ outcome: 'SUCESSO', xp: 100, score: 20 }]);
    const runRow = await env.db.query<{ status: string }>('SELECT status FROM mission_runs WHERE user_id = $1', [id]);
    expect(runRow.rows[0]!.status).toBe('SUCESSO');

    // Pré-requisito liberado e lastOutcome refletido na listagem.
    const list = await client.get('/api/missions');
    expect(list.body.find((m: any) => m.id === M01)).toMatchObject({ completed: true, lastOutcome: 'SUCESSO' });
    expect(list.body.find((m: any) => m.id === 'm02-reconhecer-estrutura').available).toBe(true);

    // Execução encerrada não aceita novos passos.
    expect((await client.post(`/api/runs/${runId}/steps`, { type: 'advance' })).status).toBe(409);
  });

  it('decisão insegura interrompe a simulação com 0 XP e explica o risco', async () => {
    const { client } = await registerPlayer(env.app, 'm01unsafe');
    const runId = await playM01ToDecision(client);
    const r = await client.post(`/api/runs/${runId}/steps`, { type: 'choose', choiceId: 'c' });
    expect(r.status).toBe(200);
    expect(r.body.run.status).toBe('INTERROMPIDA');
    expect(r.body.run.interruption.reason).toContain('Simulação interrompida');
    expect(r.body.finished.outcome).toMatchObject({ outcome: 'INTERROMPIDA', xp: 0 });
    expect(r.body.finished.progress.xp).toBe(0);
    const p = await client.get('/api/progress');
    expect(p.body.completedMissions).toEqual([]);
    expect(p.body.results).toHaveLength(1);
  });

  it('o cliente não consegue forjar resultado: score/xp/outcome/status extras são ignorados', async () => {
    const { client } = await registerPlayer(env.app, 'forge');
    const runId = await playM01ToDecision(client);
    const r = await client.post(`/api/runs/${runId}/steps`, {
      type: 'choose',
      choiceId: 'b',
      score: 9999,
      xp: 9999,
      outcome: 'SUCESSO',
      status: 'SUCESSO',
      run: { status: 'SUCESSO', score: 9999 },
    });
    expect(r.status).toBe(200);
    // Escolha neutra vale 10 pontos de 20: XP proporcional, nunca o valor enviado.
    expect(r.body.run.score).toBe(10);
    expect(r.body.finished.outcome.xp).toBe(50);
    expect((await client.get('/api/progress')).body.xp).toBe(50);
  });

  it('passos inválidos: choose fora de decisão = 422; ação não correspondente = matched=false sem avançar', async () => {
    const { client } = await registerPlayer(env.app, 'badsteps');
    const start = await client.post(`/api/missions/${M01}/runs`);
    const runId: string = start.body.runId;
    expect((await client.post(`/api/runs/${runId}/steps`, { type: 'choose', choiceId: 'a' })).status).toBe(422);
    await client.post(`/api/runs/${runId}/steps`, { type: 'advance' });
    const miss = await client.post(`/api/runs/${runId}/steps`, act('visit', 'biblioteca'));
    expect(miss.status).toBe(200);
    expect(miss.body.matched).toBe(false);
    expect(miss.body.run.nodeId).toBe('n2');
    expect((await client.post(`/api/runs/${runId}/steps`, { type: 'bogus' })).status).toBe(400);
    expect((await client.post(`/api/runs/${runId}/steps`, { type: 'action', action: { kind: 'fly', target: 'x' } })).status).toBe(400);
    expect((await client.post(`/api/runs/not-a-uuid/steps`, { type: 'advance' })).status).toBe(404);
  });
});

describe('execuções ativas, abandono e IDOR', () => {
  it('retoma execução ativa; reiniciar a mesma missão abandona a anterior; abandonar funciona', async () => {
    const { client, id } = await registerPlayer(env.app, 'resume');
    const a = await client.post(`/api/missions/${M01}/runs`);
    await client.post(`/api/runs/${a.body.runId}/steps`, { type: 'advance' });
    const active = await client.get('/api/runs/active');
    expect(active.body.runs).toHaveLength(1);
    expect(active.body.runs[0].run.nodeId).toBe('n2');

    const b = await client.post(`/api/missions/${M01}/runs`);
    expect(b.body.runId).not.toBe(a.body.runId);
    const active2 = await client.get('/api/runs/active');
    expect(active2.body.runs.map((r: any) => r.runId)).toEqual([b.body.runId]);
    const old = await env.db.query<{ status: string }>('SELECT status FROM mission_runs WHERE id = $1', [a.body.runId]);
    expect(old.rows[0]!.status).toBe('ABANDONADA');

    expect((await client.post(`/api/runs/${b.body.runId}/abandon`)).body).toEqual({ ok: true });
    expect((await client.get('/api/runs/active')).body.runs).toHaveLength(0);
    expect((await client.post(`/api/runs/${b.body.runId}/abandon`)).status).toBe(409);
    expect(id).toBeTruthy();
  });

  it('execução de outro usuário responde 404 (GET, steps e abandon)', async () => {
    const owner = await registerPlayer(env.app, 'idor_a');
    const other = await registerPlayer(env.app, 'idor_b');
    const run = await owner.client.post(`/api/missions/${M01}/runs`);
    const runId = run.body.runId;
    expect((await other.client.get(`/api/runs/${runId}`)).status).toBe(404);
    expect((await other.client.post(`/api/runs/${runId}/steps`, { type: 'advance' })).status).toBe(404);
    expect((await other.client.post(`/api/runs/${runId}/abandon`)).status).toBe(404);
    expect((await owner.client.get(`/api/runs/${runId}`)).status).toBe(200);
  });
});

describe('pré-requisitos', () => {
  it('missão com pré-requisito de missão/trilha responde 422 até cumprir (m07 Linha Morta, m08 Linha Viva)', async () => {
    const { client } = await registerPlayer(env.app, 'prereq');
    const blocked = await client.post('/api/missions/m02-reconhecer-estrutura/runs');
    expect(blocked.status).toBe(422);
    expect(blocked.body.details.missing.join(' ')).toContain(M01);

    // Cumpre m01 e m02 diretamente no progresso para isolar o teste do pré-requisito de trilha.
    const me = await client.get('/api/auth/me');
    await env.db.query(
      `UPDATE progress SET data = jsonb_set(data, '{completedMissions}', '["m01-boas-vindas","m02-reconhecer-estrutura"]'::jsonb) WHERE user_id = $1`,
      [me.body.user.id],
    );
    // Sem trilha: nem m07 nem m08.
    const m07 = await client.post('/api/missions/m07-planejamento-lm/runs');
    expect(m07.status).toBe(422);
    expect(m07.body.details.missing.join(' ')).toContain('Linha Morta');
    expect((await client.post('/api/missions/m08-qualificacao-lv/runs')).status).toBe(422);

    // Escolhe Linha Morta: m07 libera, m08 continua bloqueada.
    expect((await client.put('/api/profile', { track: 'LINHA_MORTA' })).status).toBe(200);
    const list = await client.get('/api/missions');
    expect(list.body.find((m: any) => m.id === 'm07-planejamento-lm').available).toBe(true);
    expect(list.body.find((m: any) => m.id === 'm08-qualificacao-lv').available).toBe(false);
    expect((await client.post('/api/missions/m07-planejamento-lm/runs')).status).toBe(201);
    expect((await client.post('/api/missions/m08-qualificacao-lv/runs')).status).toBe(422);
  });
});

describe('objetivo de leitura (read)', () => {
  it('só casa depois de registrar a leitura do documento pela biblioteca', async () => {
    const { client } = await registerPlayer(env.app, 'readobj');
    const me = await client.get('/api/auth/me');
    // m09 exige m02 concluída; m06 tem o objetivo read (n5). Libera os pré-requisitos direto no progresso.
    const m06 = (await client.get('/api/missions/m06-divergencia-os')).body;
    expect(m06.nodes.n5.action).toEqual({ kind: 'read', target: 'doc-projetos-leitura' });
    await env.db.query(
      `UPDATE progress SET data = jsonb_set(data, '{completedMissions}', $2::jsonb) WHERE user_id = $1`,
      [me.body.user.id, JSON.stringify(m06.prerequisites.missions ?? [])],
    );
    // Caminha por m06 até o nó de leitura usando apenas passos legítimos.
    const start = await client.post('/api/missions/m06-divergencia-os/runs');
    expect(start.status).toBe(201);
    const runId: string = start.body.runId;
    let node = start.body.run.nodeId as string;
    for (let guard = 0; guard < 20 && node !== 'n5'; guard++) {
      // O gabarito não vem mais pela API: o teste consulta o catálogo do pacote.
      const n = MISSIONS.find((m) => m.id === 'm06-divergencia-os')!.nodes[node]!;
      let step: unknown;
      if (n.type === 'dialogo') step = { type: 'advance' };
      else if (n.type === 'objetivo') step = { type: 'action', action: n.action };
      else step = { type: 'choose', choiceId: n.type === 'decisao' ? n.choices.find((c) => c.safety === 'segura')!.id : '' };
      const r = await client.post(`/api/runs/${runId}/steps`, step);
      expect(r.status).toBe(200);
      node = r.body.run.nodeId;
    }
    expect(node).toBe('n5');

    const read = { type: 'action', action: { kind: 'read', target: 'doc-projetos-leitura' } };
    const before = await client.post(`/api/runs/${runId}/steps`, read);
    expect(before.body.matched).toBe(false);
    expect(before.body.run.nodeId).toBe('n5');

    expect((await client.post('/api/library/docs/doc-projetos-leitura/read')).status).toBe(200);
    const after = await client.post(`/api/runs/${runId}/steps`, read);
    expect(after.body.matched).toBe(true);
    expect(after.body.run.nodeId).not.toBe('n5');
  });
});
