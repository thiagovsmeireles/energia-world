import { API } from '@energia/contracts';
import { z } from 'zod';
import { parse } from '../lib/validation';
import { email, password, personName, username } from '../schemas/common';
import { login, me, register } from '../services/auth';
import type { RouteModule } from './types';

const RegisterBody = z.object({
  username,
  password,
  name: personName.optional(),
  nickname: z.string().trim().min(1).max(60).optional(),
  /** Opcional: contas institucionais/legadas podem informar e-mail. */
  email: email.optional(),
});
const LoginBody = z
  .object({
    identifier: z.string().trim().min(1).max(254).optional(),
    email: z.string().trim().min(1).max(254).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((v) => Boolean(v.identifier ?? v.email), { message: 'Informe seu usuário.', path: ['identifier'] });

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
