import { API } from '@energia/contracts';
import { actorOf } from '../context';
import { audit } from '../services/audit';
import { buildAssessments, buildDashboard, buildIndicators, buildUserIndicators } from '../services/analytics';
import type { RouteModule } from './types';

export const registerAdminInsightRoutes: RouteModule = (app, ctx, g) => {
  app.get(API.admin.dashboard, { preHandler: g.require('dashboard:view') }, async () => buildDashboard(ctx.db));

  app.get(API.admin.assessments, { preHandler: g.require('assessments:view') }, async () => buildAssessments(ctx.db));

  // Somente agregados (k-anonimato): equipes e métricas com menos de MIN_GROUP_SIZE pessoas são omitidas.
  app.get(API.admin.indicators, { preHandler: g.require('indicators:view') }, async () => buildIndicators(ctx.db));

  // Dados individuais de desempenho: permissão específica e TODO acesso fica registrado em auditoria.
  app.get(API.admin.indicatorsUsers, { preHandler: g.require('indicators:individual') }, async (req) => {
    const rows = await buildUserIndicators(ctx.db);
    await audit(ctx.db, actorOf(req.auth), 'indicators.individual.access', 'indicators:users', { rows: rows.length });
    return rows;
  });
};
