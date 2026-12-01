import { API, type MissionStep } from '@energia/contracts';
import { z } from 'zod';
import { parse, slugParam, uuidParam } from '../lib/validation';
import { abandonRun, activeRuns, applyStep, getPublished, getRun, listForPlayer, startRun } from '../services/missions';
import type { RouteModule } from './types';

/**
 * Passo de missão. Apenas a INTENÇÃO do jogador entra aqui: qualquer campo extra
 * (score, xp, outcome, status...) é descartado pelo zod — o servidor calcula tudo.
 */
const StepBody = z.discriminatedUnion('type', [
  z.object({ type: z.literal('advance') }),
  z.object({
    type: z.literal('action'),
    action: z.object({ kind: z.enum(['talk', 'visit', 'inspect', 'interact', 'read']), target: z.string().min(1).max(100) }),
  }),
  z.object({ type: z.literal('choose'), choiceId: z.string().min(1).max(40) }),
]);

export const registerMissionRoutes: RouteModule = (app, ctx, g) => {
  const auth = { preHandler: g.authenticate };

  app.get(API.missions.list, auth, async (req) => listForPlayer(ctx.db, req.auth.user.id));

  app.get('/api/missions/:id', auth, async (req) => getPublished(ctx.db, slugParam((req.params as { id: string }).id, 'Missão não encontrada.')));

  app.post('/api/missions/:id/runs', auth, async (req, reply) => {
    const missionId = slugParam((req.params as { id: string }).id, 'Missão não encontrada.');
    const out = await ctx.db.transaction((tx) => startRun(tx, req.auth.user.id, missionId));
    return reply.status(201).send(out);
  });

  app.get(API.runs.active, auth, async (req) => activeRuns(ctx.db, req.auth.user.id));

  app.get('/api/runs/:runId', auth, async (req) =>
    getRun(ctx.db, req.auth.user.id, uuidParam((req.params as { runId: string }).runId, 'Execução não encontrada.')),
  );

  app.post('/api/runs/:runId/steps', auth, async (req) => {
    const runId = uuidParam((req.params as { runId: string }).runId, 'Execução não encontrada.');
    const step = parse(StepBody, req.body) as MissionStep;
    return ctx.db.transaction((tx) => applyStep(tx, req.auth.user.id, runId, step));
  });

  app.post('/api/runs/:runId/abandon', auth, async (req) => {
    const runId = uuidParam((req.params as { runId: string }).runId, 'Execução não encontrada.');
    await ctx.db.transaction((tx) => abandonRun(tx, req.auth.user.id, runId));
    return { ok: true };
  });
};
