import { API, INTERNAL_KEY_HEADER, type InternalReportRequest, type ModerationStatus } from '@energia/contracts';

/**
 * Cliente das rotas internas da API (/api/internal/*), autenticado com x-internal-key.
 * É injetável: os testes substituem esta interface por um fake.
 */
export interface ApiClient {
  /** null quando a API responde 404 (usuário inexistente). Lança ApiUnavailableError se a API não puder ser consultada. */
  getModerationStatus(userId: string): Promise<ModerationStatus | null>;
  /** Lança ApiUnavailableError (rede/5xx) ou ApiRequestError (4xx). */
  createReport(report: InternalReportRequest): Promise<void>;
}

/** API fora do ar, lenta (timeout), resposta 5xx/inesperada ou chave interna recusada. */
export class ApiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiUnavailableError';
  }
}

/** A API recusou a requisição por conteúdo (4xx diferente de 401/403). */
export class ApiRequestError extends Error {
  constructor(public readonly status: number) {
    super(`A API recusou a requisição (HTTP ${status}).`);
    this.name = 'ApiRequestError';
  }
}

export interface HttpApiClientOptions {
  baseUrl: string;
  internalKey: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

function isModerationStatus(v: unknown): v is ModerationStatus {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.userId === 'string' &&
    typeof o.active === 'boolean' &&
    typeof o.muted === 'boolean' &&
    (o.mutedUntil === null || typeof o.mutedUntil === 'string') &&
    Array.isArray(o.blocked) &&
    o.blocked.every((b) => typeof b === 'string')
  );
}

export class HttpApiClient implements ApiClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly opts: HttpApiClientOptions) {
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  private async request(path: string, init: RequestInit): Promise<Response> {
    try {
      return await this.fetchImpl(`${this.opts.baseUrl}${path}`, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), [INTERNAL_KEY_HEADER]: this.opts.internalKey, accept: 'application/json' },
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch {
      // rede indisponível ou timeout — nunca inclui URL com dados nem a chave na mensagem
      throw new ApiUnavailableError('API indisponível ou sem resposta dentro do tempo limite.');
    }
  }

  async getModerationStatus(userId: string): Promise<ModerationStatus | null> {
    const res = await this.request(API.internal.moderationStatus(userId), { method: 'GET' });
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403) throw new ApiUnavailableError('A API recusou a chave interna (verifique INTERNAL_API_KEY).');
    if (!res.ok) throw new ApiUnavailableError(`A API respondeu HTTP ${res.status}.`);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ApiUnavailableError('Resposta da API em formato inválido.');
    }
    if (!isModerationStatus(body)) throw new ApiUnavailableError('Resposta de moderação fora do contrato.');
    return body;
  }

  async createReport(report: InternalReportRequest): Promise<void> {
    const res = await this.request(API.internal.reports, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(report),
    });
    // descarta o corpo para liberar a conexão
    await res.arrayBuffer().catch(() => undefined);
    if (res.ok) return;
    if (res.status === 401 || res.status === 403 || res.status >= 500) {
      throw new ApiUnavailableError(`A API não registrou a denúncia (HTTP ${res.status}).`);
    }
    throw new ApiRequestError(res.status);
  }
}
