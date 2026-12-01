import type { z } from 'zod';
import { badRequest, notFound } from './errors';

/** Valida com zod; campos desconhecidos são descartados (o cliente não injeta score/xp/outcome). */
export function parse<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  const r = schema.safeParse(data ?? {});
  if (!r.success) {
    throw badRequest(
      'Dados inválidos.',
      r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return r.data;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;

export function isUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

/** Parâmetro de rota UUID: formato inválido responde 404 (não vaza detalhes nem gera erro de SQL). */
export function uuidParam(v: string | undefined, message?: string): string {
  if (!isUuid(v)) throw notFound(message);
  return v.toLowerCase();
}

/** Parâmetro de rota textual (ids de missão/documento). */
export function slugParam(v: string | undefined, message?: string): string {
  if (typeof v !== 'string' || !SLUG_RE.test(v)) throw notFound(message);
  return v;
}
