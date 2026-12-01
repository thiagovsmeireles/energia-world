import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadConfig, type AppConfig } from '../src/config';
import { createPgliteDb } from '../src/db/pglite';
import type { Db } from '../src/db';

// Vários arquivos sobem PGlite (WASM) em paralelo: folga nos tempos de hook/teste.
vi.setConfig({ hookTimeout: 120_000, testTimeout: 60_000 });

export const PASSWORD = 'Energia@2026';

export interface TestEnv {
  app: FastifyInstance;
  db: Db;
  config: AppConfig;
  uploadDir: string;
  close(): Promise<void>;
}

/** Sobe a API completa com PGlite em memória e uploads em diretório temporário. */
export async function makeEnv(env: Record<string, string> = {}): Promise<TestEnv> {
  const uploadDir = mkdtempSync(path.join(tmpdir(), 'ew-api-uploads-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    DATA_DIR: 'memory://',
    UPLOAD_DIR: uploadDir,
    LOG_LEVEL: 'silent',
    AUTH_RATE_LIMIT_MAX: '10000',
    RATE_LIMIT_MAX: '100000',
    ...env,
  });
  const db = await createPgliteDb('memory://');
  const app = await buildApp({ config, db });
  await app.ready();
  return {
    app,
    db,
    config,
    uploadDir,
    async close() {
      await app.close();
      await db.close();
      rmSync(uploadDir, { recursive: true, force: true });
    },
  };
}

export interface Res<T = any> {
  status: number;
  body: T;
  headers: Record<string, unknown>;
  raw: Buffer;
}

export class Client {
  constructor(
    private readonly app: FastifyInstance,
    public token: string | null = null,
  ) {}

  async req<T = any>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res<T>> {
    const h: Record<string, string> = { ...headers };
    if (this.token) h.authorization = `Bearer ${this.token}`;
    const res = await this.app.inject({ method, url, headers: h, payload: body as object | undefined });
    let parsed: unknown = undefined;
    try {
      parsed = res.body ? JSON.parse(res.body) : undefined;
    } catch {
      parsed = undefined;
    }
    return { status: res.statusCode, body: parsed as T, headers: res.headers, raw: res.rawPayload };
  }
  get = <T = any>(url: string, headers?: Record<string, string>) => this.req<T>('GET', url, undefined, headers);
  post = <T = any>(url: string, body?: unknown, headers?: Record<string, string>) => this.req<T>('POST', url, body ?? {}, headers);
  put = <T = any>(url: string, body?: unknown) => this.req<T>('PUT', url, body ?? {});
  patch = <T = any>(url: string, body?: unknown) => this.req<T>('PATCH', url, body ?? {});
  del = <T = any>(url: string) => this.req<T>('DELETE', url);
}

/** Faz login e devolve um cliente autenticado. */
export async function loginAs(app: FastifyInstance, email: string, password = PASSWORD): Promise<Client> {
  const anon = new Client(app);
  const r = await anon.post('/api/auth/login', { email, password });
  if (r.status !== 200) throw new Error(`login falhou para ${email}: ${r.status} ${JSON.stringify(r.body)}`);
  return new Client(app, r.body.token);
}

/** Cadastra um novo colaborador via API pública. */
export async function registerPlayer(app: FastifyInstance, n: string): Promise<{ client: Client; id: string; email: string; username: string }> {
  const anon = new Client(app);
  const username = `jogador_${n}`;
  const email = `jogador${n}@teste.invalid`;
  const r = await anon.post('/api/auth/register', { username, email, password: PASSWORD, name: `Jogador Teste ${n}`, nickname: username });
  if (r.status !== 201) throw new Error(`registro falhou: ${r.status} ${JSON.stringify(r.body)}`);
  return { client: new Client(app, r.body.token), id: r.body.user.id, email, username };
}

/** Multipart mínimo (um arquivo no campo "file") para fastify.inject. */
export function multipartFile(filename: string, mime: string, data: Buffer, field = 'file'): { payload: Buffer; headers: Record<string, string> } {
  const boundary = '----ewtestboundary7MA4YWxkTrZu0gW';
  const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`);
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { payload: Buffer.concat([head, data, tail]), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

export async function upload(app: FastifyInstance, token: string, docId: string, filename: string, mime: string, data: Buffer) {
  const { payload, headers } = multipartFile(filename, mime, data);
  const res = await app.inject({
    method: 'POST',
    url: `/api/library/docs/${docId}/attachments`,
    headers: { ...headers, authorization: `Bearer ${token}` },
    payload,
  });
  let body: any;
  try {
    body = JSON.parse(res.body);
  } catch {
    body = undefined;
  }
  return { status: res.statusCode, body };
}
