/**
 * Erro de aplicação serializado como ApiError ({ error, message, details? }).
 * Códigos estáveis: validation (400), unauthorized (401), forbidden (403), not_found (404),
 * conflict (409), too_large (413), domain/invalid_file (422), rate_limited (429).
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message = 'Dados inválidos.', details?: unknown) => new AppError(400, 'validation', message, details);
export const unauthorized = (message = 'Sessão inválida ou expirada. Entre novamente.') => new AppError(401, 'unauthorized', message);
export const forbidden = (message = 'Você não tem permissão para esta ação.') => new AppError(403, 'forbidden', message);
export const notFound = (message = 'Recurso não encontrado.') => new AppError(404, 'not_found', message);
export const conflict = (message: string, details?: unknown) => new AppError(409, 'conflict', message, details);
export const domainError = (message: string, details?: unknown) => new AppError(422, 'domain', message, details);
export const invalidFile = (message: string) => new AppError(422, 'invalid_file', message);
export const tooLarge = (message = 'Arquivo ou requisição acima do limite permitido.') => new AppError(413, 'too_large', message);
export const rateLimited = (message = 'Muitas requisições. Aguarde um instante e tente novamente.') => new AppError(429, 'rate_limited', message);

/** Código de violação de unicidade no PostgreSQL. */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === '23505';
}
