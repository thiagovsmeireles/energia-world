import {
  API,
  type ActiveRunsResponse,
  type AuthResponse,
  type ClaimKitResponse,
  type DocQuery,
  type DocSummary,
  type LoginRequest,
  type MeResponse,
  type MissionStep,
  type PlayerMission,
  type ProgressView,
  type PurchaseResponse,
  type RegisterRequest,
  type ShopView,
  type StartRunResponse,
  type StepResponse,
  type UpdateProfileRequest,
} from '@energia/contracts';
import type { KnowledgeDoc, StructureModel } from '@energia/knowledge';
import type { PlayerProfile } from '@energia/shared';
import { API_URL, HAS_CUSTOM_API_URL } from '../core/config';
import { offlineFetch } from './offline/server';

/**
 * Cliente HTTP do jogo. Guarda o token da conta no armazenamento local e concentra
 * todas as chamadas ao servidor. Nenhum XP/moeda é calculado aqui: o servidor decide.
 */

const TOKEN_KEY = 'energia.world.token.v1';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface HealthView {
  ok: boolean;
  service: string;
  version: string;
  storage?: string;
  time: string;
}

type Listener = (token: string | null) => void;

class ApiClient {
  readonly baseUrl = API_URL;
  private cachedToken: string | null | undefined;
  private listeners = new Set<Listener>();

  get token(): string | null {
    if (this.cachedToken !== undefined) return this.cachedToken;
    try {
      this.cachedToken = globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    } catch {
      this.cachedToken = null;
    }
    return this.cachedToken;
  }

  setToken(token: string | null) {
    this.cachedToken = token;
    try {
      if (token) globalThis.localStorage?.setItem(TOKEN_KEY, token);
      else globalThis.localStorage?.removeItem(TOKEN_KEY);
    } catch {
      /* armazenamento indisponível: sessão só em memória */
    }
    for (const fn of this.listeners) fn(token);
  }

  onTokenChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private async request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('accept', 'application/json');
    if (init.body) headers.set('content-type', 'application/json');
    const token = this.token;
    if (token) headers.set('authorization', `Bearer ${token}`);

    let res: Response;
    try {
      res = import.meta.env.VITE_OFFLINE_DEMO === '1' && !HAS_CUSTOM_API_URL
        ? await offlineFetch(path, { ...init, headers })
        : await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    } catch {
      throw new ApiClientError(0, 'network', 'Não foi possível conectar ao servidor. Verifique se a API está em execução.');
    }

    if (res.status === 401 && retry && token) {
      // Token expirado/inválido: encerra a sessão local e devolve o erro ao chamador.
      this.setToken(null);
      throw new ApiClientError(401, 'unauthorized', 'Sua sessão expirou. Entre novamente.');
    }

    const text = await res.text();
    let body: unknown = undefined;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    if (!res.ok) {
      const err = body as { error?: string; message?: string; details?: unknown } | undefined;
      throw new ApiClientError(
        res.status,
        err?.error ?? 'http',
        err?.message ?? `Falha na comunicação com o servidor (HTTP ${res.status}).`,
        err?.details,
      );
    }
    return body as T;
  }

  private get<T>(path: string) {
    return this.request<T>(path);
  }

  private post<T>(path: string, body?: unknown) {
    return this.request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
  }

  private put<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
  }

  /** Verificação rápida de disponibilidade (não autenticada). */
  health() {
    return this.get<HealthView>(API.health);
  }

  register(body: RegisterRequest) {
    return this.post<AuthResponse>(API.auth.register, body);
  }

  login(body: LoginRequest) {
    return this.post<AuthResponse>(API.auth.login, body);
  }

  me() {
    return this.get<MeResponse>(API.auth.me);
  }

  profile() {
    return this.get<PlayerProfile>(API.profile);
  }

  updateProfile(body: UpdateProfileRequest) {
    return this.put<PlayerProfile>(API.profile, body);
  }

  progress() {
    return this.get<ProgressView>(API.progress);
  }

  claimKit() {
    return this.post<ClaimKitResponse>(API.inventory.claimKit);
  }

  docs(query: DocQuery = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, String(value));
    const qs = params.toString();
    return this.get<DocSummary[]>(`${API.library.docs}${qs ? `?${qs}` : ''}`);
  }

  doc(id: string) {
    return this.get<KnowledgeDoc>(API.library.doc(id));
  }

  readDoc(id: string) {
    return this.post<{ progress: ProgressView; newAchievements: string[] }>(API.library.read(id));
  }

  structures() {
    return this.get<StructureModel[]>(API.library.structures);
  }

  shop() {
    return this.get<ShopView>(API.shop.list);
  }

  purchase(itemId: string) {
    return this.post<PurchaseResponse>(API.shop.purchase, { itemId });
  }

  missions() {
    return this.get<import('@energia/contracts').MissionSummary[]>(API.missions.list);
  }

  mission(id: string) {
    return this.get<PlayerMission>(API.missions.get(id));
  }

  startRun(id: string) {
    return this.post<StartRunResponse>(API.missions.startRun(id));
  }

  activeRuns() {
    return this.get<ActiveRunsResponse>(API.runs.active);
  }

  step(runId: string, step: MissionStep) {
    return this.post<StepResponse>(API.runs.step(runId), step);
  }

  abandonRun(runId: string) {
    return this.post<{ ok: true }>(API.runs.abandon(runId));
  }

  logout() {
    this.setToken(null);
  }
}

export const api = new ApiClient();
