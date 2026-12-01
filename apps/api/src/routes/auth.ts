import { API } from '@energia/contracts';
import { z } from 'zod';
import { parse } from '../lib/validation';
import { email, password, personName } from '../schemas/common';
import { login, me, register } from '../services/auth';
import type { RouteModule } from './types';

const RegisterBody = z.object({ email, password, name: personName, nickname: z.string().trim().min(1).max(60) });
const LoginBody = z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(200) });

export const registerAuthRoutes: RouteModule = (app, ctx, g) => {
  // Limite mais restrito por IP em login/cadastro (força bruta / enumeração).
  const strict = { rateLimit: { max: ctx.config.authRateLimitMax, timeWindow: '1 minute' } };

  app.post(API.auth.register, { config: strict }, async (req, reply) => {
    const out = await register(app, ctx, parse(RegisterBody, req.body));
    return reply.status(201).send(out);
  });

  app.post(API.auth.login, { config: strict }, async (req) => login(app, ctx, parse(LoginBody, req.body)));

  app.get(API.auth.me, { preHandler: g.authenticate }, async (req) => me(ctx, req.auth.user.id));
};
