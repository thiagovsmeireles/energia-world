import type { ApiError } from '@energia/contracts';
import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from '../lib/errors';

/** Mapeia códigos de erro do Fastify/plugins para o formato ApiError (mensagens em português, sem stack). */
export function registerErrorHandling(app: FastifyInstance, production: boolean): void {
  app.setErrorHandler((err: FastifyError | AppError, req, reply) => {
    if (err instanceof AppError) {
      const body: ApiError = { error: err.code, message: err.message };
      if (err.details !== undefined) body.details = err.details;
      return reply.status(err.statusCode).send(body);
    }
    const code = (err as FastifyError).code ?? '';
    const status = (err as FastifyError).statusCode ?? 500;
    const send = (s: number, error: string, message: string) => reply.status(s).send({ error, message } satisfies ApiError);

    if (status === 429) return send(429, 'rate_limited', 'Muitas requisições. Aguarde um instante e tente novamente.');
    if (code === 'FST_ERR_CTP_BODY_TOO_LARGE' || code === 'FST_REQ_FILE_TOO_LARGE') {
      return send(413, 'too_large', 'Arquivo ou requisição acima do limite permitido.');
    }
    if (code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE') return send(415, 'validation', 'Tipo de conteúdo não suportado.');
    if (status >= 400 && status < 500) return send(400, 'validation', 'Requisição inválida.');

    req.log.error({ err }, 'erro não tratado');
    return send(500, 'internal', production ? 'Erro interno do servidor.' : `Erro interno do servidor: ${err.message}`);
  });

  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: 'not_found', message: 'Rota não encontrada.' } satisfies ApiError));
}
