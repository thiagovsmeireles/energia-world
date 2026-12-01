import type { ApiError } from '@energia/contracts';

/** Erro de chamada à API com status HTTP e código estável do contrato (ApiError.error). */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

/** Monta a querystring ignorando valores vazios (undefined, null, ''). */
export function buildQuery(params?: QueryParams): string {
  if (!params) return '';
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    usp.append(k, String(v));
  }
  const s = usp.toString();
  return s ? `?${s}` : '';
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Dados inválidos. Revise os campos e tente novamente.',
  401: 'Sessão expirada ou inválida. Entre novamente.',
  403: 'Você não tem permissão para esta ação.',
  404: 'Registro não encontrado.',
  409: 'Conflito: o registro já existe ou foi alterado.',
  413: 'Arquivo muito grande.',
  422: 'A operação viola uma regra do sistema.',
  429: 'Muitas requisições. Aguarde um instante e tente novamente.',
};

function isApiError(v: unknown): v is ApiError {
  return !!v && typeof v === 'object' && typeof (v as ApiError).error === 'string' && typeof (v as ApiError).message === 'string';
}

/** Converte uma resposta de erro em ApiClientError usando o corpo ApiError quando disponível. */
export async function toApiError(res: Response): Promise<ApiClientError> {
  let body: unknown = null;
  try {
    const text = await res.text();
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (isApiError(body)) return new ApiClientError(res.status, body.error, body.message, body.details);
  const message = FALLBACK_MESSAGES[res.status] ?? (res.status >= 500 ? 'Erro interno no servidor. Tente novamente mais tarde.' : `Falha na requisição (HTTP ${res.status}).`);
  return new ApiClientError(res.status, `http_${res.status}`, message);
}

export interface HttpOptions {
  baseUrl: string;
  getToken: () => string | null;
  /** Chamado quando uma requisição AUTENTICADA recebe 401 (sessão expirada/revogada). */
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  formData?: FormData;
}

export interface HttpClient {
  get<T>(path: string, query?: QueryParams): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body: unknown): Promise<T>;
  patch<T>(path: string, body: unknown): Promise<T>;
  del<T>(path: string): Promise<T>;
  upload<T>(path: string, formData: FormData): Promise<T>;
  blob(path: string): Promise<Blob>;
}

export function createHttp(opts: HttpOptions): HttpClient {
  const doFetch = (input: string, init: RequestInit) => (opts.fetchImpl ?? fetch)(input, init);

  async function send(method: Method, path: string, ro: RequestOptions): Promise<Response> {
    const token = opts.getToken();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (ro.formData) body = ro.formData;
    else if (ro.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(ro.body);
    }
    let res: Response;
    try {
      res = await doFetch(`${opts.baseUrl}${path}${buildQuery(ro.query)}`, { method, headers, body, cache: 'no-store' });
    } catch {
      throw new ApiClientError(0, 'network', 'Não foi possível conectar à API. Verifique sua conexão e se o serviço está no ar.');
    }
    if (!res.ok) {
      const err = await toApiError(res);
      if (res.status === 401 && token) opts.onUnauthorized?.();
      throw err;
    }
    return res;
  }

  async function json<T>(method: Method, path: string, ro: RequestOptions): Promise<T> {
    const res = await send(method, path, ro);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiClientError(res.status, 'invalid_response', 'Resposta inválida da API.');
    }
  }

  return {
    get: (path, query) => json('GET', path, { query }),
    post: (path, body) => json('POST', path, { body }),
    put: (path, body) => json('PUT', path, { body }),
    patch: (path, body) => json('PATCH', path, { body }),
    del: (path) => json('DELETE', path, {}),
    upload: (path, formData) => json('POST', path, { formData }),
    blob: async (path) => (await send('GET', path, {})).blob(),
  };
}

/** Mensagem amigável para qualquer erro capturado. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return 'Ocorreu um erro inesperado.';
}
