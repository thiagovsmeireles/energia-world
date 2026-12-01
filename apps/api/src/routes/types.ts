import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import type { Guards } from '../plugins/guards';

/** Assinatura comum dos módulos de rota. */
export type RouteModule = (app: FastifyInstance, ctx: AppContext, guards: Guards) => void;
