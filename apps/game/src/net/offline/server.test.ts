import { describe, expect, it } from 'vitest';
import { MISSIONS, type Mission, type MissionNode } from '@energia/missions';
import { offlineFetch } from './server';

/** Cliente mínimo para o "servidor" do modo demonstração. */
async function call<T = any>(method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await offlineFetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: (await res.json()) as T };
}

async function newPlayer(username: string) {
  const r = await call('POST', '/api/auth/register', { username, password: 'senha-forte-1' });
  expect(r.status).toBe(200);
  return r.body.token as string;
}

/** Joga a missão pelo melhor caminho seguro, usando a definição completa do catálogo (só no teste). */
async function playSafe(token: string, mission: Mission) {
  const start = await call('POST', `/api/missions/${mission.id}/runs`, undefined, token);
  expect(start.status).toBe(200);
  const runId = start.body.runId as string;
  let run = start.body.run;
  for (let guard = 0; guard < 50 && run.status === 'ATIVA'; guard++) {
    const node = mission.nodes[run.nodeId] as MissionNode;
    let step: unknown;
    if (node.type === 'dialogo') step = { type: 'advance' };
    else if (node.type === 'objetivo') {
      if (node.action.kind === 'read') await call('POST', `/api/library/docs/${node.action.target}/read`, undefined, token);
      step = { type: 'action', action: node.action };
    } else if (node.type === 'decisao') {
      const best = [...node.choices].filter((c) => c.safety === 'segura').sort((a, b) => b.points - a.points)[0];
      step = { type: 'choose', choiceId: best.id };
    } else break;
    const r = await call('POST', `/api/runs/${runId}/steps`, step, token);
    expect(r.status).toBe(200);
    run = r.body.run;
    if (r.body.finished) return r.body;
  }
  throw new Error(`missão ${mission.id} não terminou`);
}

describe('modo demonstração offline (servidor local no navegador)', () => {
  const m01 = MISSIONS.find((m) => m.id === 'm01-boas-vindas')!;

  it('cadastro, login com senha errada genérico e /me', async () => {
    const token = await newPlayer('demo_um');
    const bad = await call('POST', '/api/auth/login', { identifier: 'demo_um', password: 'errada-123' });
    expect(bad.status).toBe(401);
    const ok = await call('POST', '/api/auth/login', { identifier: 'DEMO_UM', password: 'senha-forte-1' });
    expect(ok.status).toBe(200);
    const me = await call('GET', '/api/auth/me', undefined, token);
    expect(me.body.user.username).toBe('demo_um');
    expect(me.body.permissions).toEqual([]);
    expect(me.body.profile.appearance.ppe).toMatchObject({ helmet: true, boots: true });
    expect((await call('GET', '/api/auth/me')).status).toBe(401);
  });

  it('perfil: setor registra a criação do personagem e EPI não é removível', async () => {
    const token = await newPlayer('demo_perfil');
    const r = await call('PUT', '/api/profile', { sector: 'ELETRICISTA', appearance: { ppe: { helmet: false } } }, token);
    expect(r.status).toBe(200);
    expect(r.body.sector).toBe('ELETRICISTA');
    expect(r.body.characterCreatedAt).toBeTruthy();
    expect(r.body.appearance.ppe.helmet).toBe(true);
    expect((await call('PUT', '/api/profile', { sector: 'PILOTO' }, token)).status).toBe(400);
  });

  it('missão m01 pelo caminho seguro conclui com XP e persiste o progresso', async () => {
    const token = await newPlayer('demo_missao');
    const out = await playSafe(token, m01);
    expect(out.finished.outcome.outcome).toBe('SUCESSO');
    expect(out.finished.outcome.xp).toBeGreaterThan(0);
    const progress = await call('GET', '/api/progress', undefined, token);
    expect(progress.body.completedMissions).toContain('m01-boas-vindas');
    const list = await call('GET', '/api/missions', undefined, token);
    expect(list.body.find((m: any) => m.id === 'm01-boas-vindas').lastOutcome).toBe('SUCESSO');
  });

  it('missão entregue ao jogador não traz gabarito', async () => {
    const token = await newPlayer('demo_gabarito');
    const r = await call('GET', '/api/missions/m01-boas-vindas', undefined, token);
    const choices = Object.values(r.body.nodes).flatMap((n: any) => (n.type === 'decisao' ? n.choices : []));
    expect(choices.length).toBeGreaterThan(0);
    for (const c of choices) expect(Object.keys(c).sort()).toEqual(['id', 'text']);
  });

  it('execução de outro jogador não é acessível', async () => {
    const a = await newPlayer('demo_a');
    const b = await newPlayer('demo_b');
    const start = await call('POST', '/api/missions/m01-boas-vindas/runs', undefined, a);
    expect((await call('POST', `/api/runs/${start.body.runId}/steps`, { type: 'advance' }, b)).status).toBe(404);
  });

  it('biblioteca lista documentos publicados e recurso de servidor responde indisponível', async () => {
    const token = await newPlayer('demo_bib');
    const docs = await call('GET', '/api/library/docs', undefined, token);
    expect(docs.body.length).toBeGreaterThan(0);
    const doc = await call('GET', `/api/library/docs/${docs.body[0].id}`, undefined, token);
    expect(doc.status).toBe(200);
    const admin = await call('GET', '/api/admin/users', undefined, token);
    expect(admin.status).toBe(404);
    expect(admin.body.error).toBe('indisponivel_demo');
  });
});
