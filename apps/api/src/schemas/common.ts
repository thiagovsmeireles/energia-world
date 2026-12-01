import { z } from 'zod';

/** Schemas zod reutilizados pelas rotas (entrada sempre validada; campos desconhecidos são descartados). */
export const email = z.string().trim().min(5).max(254).email('E-mail inválido.');
export const personName = z.string().trim().min(2, 'Informe o nome.').max(80);
export const password = z
  .string()
  .min(8, 'A senha precisa ter ao menos 8 caracteres.')
  .max(72, 'A senha pode ter no máximo 72 caracteres.')
  .refine((p) => Buffer.byteLength(p, 'utf8') <= 72, 'A senha é longa demais.');
export const uuid = z.string().uuid();
export const role = z.enum(['ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR', 'COLABORADOR']);
export const track = z.enum(['LINHA_VIVA', 'LINHA_MORTA']);
export const contentStatus = z.enum(['RASCUNHO', 'REVISAO_TECNICA', 'APROVADO', 'PUBLICADO', 'REVISAO_ARQUIVADO']);
export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use uma cor no formato #RRGGBB.');
export const isoDate = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Data inválida.')
  .transform((s) => new Date(s).toISOString());
export const slugId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/, 'Identificador inválido.');
