import { describe, expect, it, vi } from 'vitest';
import { API } from '@energia/contracts';
import { createApi } from './api';
import { ApiClientError, buildQuery, createHttp, errorMessage } from './http';

function fakeFetch(handler: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init ?? {} });
    return handler(url, init ?? {});
  }) as typeof fetch;
  return { impl, calls };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('cliente HTTP da API', () => {
  it('monta querystring ignorando vazios', () => {
    expect(buildQuery({ role: 'ADMIN', q: '', teamId: undefined, limit: 50, all: null })).toBe('?role=ADMIN&limit=50');
    expect(buildQuery()).toBe('');
  });

  it('envia Bearer, JSON e usa as rotas do contrato', async () => {
    const f = fakeFetch(() => json([]));
    const api = createApi(createHttp({ baseUrl: 'http://api.test', getToken: () => 'tok', fetchImpl: f.impl }));
    await api.admin.users({ role: 'INSTRUTOR', q: 'ana' });
    await api.admin.resolveReport('r 1', { status: 'PROCEDENTE', note: 'ok' });
    expect(f.calls[0]?.url).toBe(`http://api.test${API.admin.users}?role=INSTRUTOR&q=ana`);
    const headers = f.calls[0]?.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok');
    expect(f.calls[1]?.url).toBe('http://api.test/api/admin/reports/r%201/resolve');
    expect(f.calls[1]?.init.method).toBe('POST');
    expect(f.calls[1]?.init.body).toBe(JSON.stringify({ status: 'PROCEDENTE', note: 'ok' }));
  });

  it('converte ApiError em ApiClientError com mensagem do servidor', async () => {
    const f = fakeFetch(() => json({ error: 'domain', message: 'Missão com erros de validação', details: [{ level: 'erro' }] }, 422));
    const http = createHttp({ baseUrl: '', getToken: () => 't', fetchImpl: f.impl });
    const err = await http.put('/x', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ status: 422, code: 'domain', message: 'Missão com erros de validação' });
    expect(errorMessage(err)).toBe('Missão com erros de validação');
  });

  it('usa mensagem padrão quando o corpo não é ApiError e trata falha de rede', async () => {
    const f = fakeFetch(() => new Response('<html>', { status: 503 }));
    const http = createHttp({ baseUrl: '', getToken: () => null, fetchImpl: f.impl });
    await expect(http.get('/x')).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/servidor/) });
    const offline = createHttp({ baseUrl: '', getToken: () => null, fetchImpl: (async () => { throw new TypeError('fetch failed'); }) as typeof fetch });
    await expect(offline.get('/x')).rejects.toMatchObject({ status: 0, code: 'network' });
  });

  it('chama onUnauthorized somente em 401 de requisição autenticada', async () => {
    const onUnauthorized = vi.fn();
    const f = fakeFetch(() => json({ error: 'unauthorized', message: 'Credenciais inválidas' }, 401));
    const anon = createHttp({ baseUrl: '', getToken: () => null, onUnauthorized, fetchImpl: f.impl });
    await expect(anon.post('/login', {})).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).not.toHaveBeenCalled();
    const authed = createHttp({ baseUrl: '', getToken: () => 'expirado', onUnauthorized, fetchImpl: f.impl });
    await expect(authed.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('aceita 204 sem corpo e envia multipart sem Content-Type manual', async () => {
    const f = fakeFetch(() => new Response(null, { status: 204 }));
    const http = createHttp({ baseUrl: '', getToken: () => 't', fetchImpl: f.impl });
    await expect(http.del('/x')).resolves.toBeUndefined();
    const fd = new FormData();
    fd.append('file', new Blob(['%PDF-']), 'a.pdf');
    await http.upload('/up', fd);
    const headers = f.calls[1]?.init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBeUndefined();
    expect(f.calls[1]?.init.body).toBe(fd);
  });
});
