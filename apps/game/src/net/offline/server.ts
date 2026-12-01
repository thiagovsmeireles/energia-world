import type {
  ActiveRunsResponse,
  AuthResponse,
  ClaimKitResponse,
  DocQuery,
  DocSummary,
  FinishedRun,
  LoginRequest,
  MeResponse,
  MissionStep,
  MissionSummary,
  PlayerMission,
  PlayerMissionNode,
  ProgressView,
  PurchaseResponse,
  RegisterRequest,
  ShopItemView,
  ShopView,
  StartRunResponse,
  StepResponse,
  UpdateProfileRequest,
} from '@energia/contracts';
import {
  ALMOX_KIT,
  DEFAULT_APPEARANCE,
  SHOP_ITEMS,
  addItems,
  applyOutcome,
  itemLevel,
  itemOwned,
  levelProgress,
  newProgress,
  priceFor,
  purchase,
  recommendContent,
  registerDocRead,
  sanitizeAppearance,
  validateNickname,
} from '@energia/game-core';
import { CATEGORIES, SEED_DOCS, STRUCTURES, searchDocs, type KnowledgeDoc } from '@energia/knowledge';
import {
  MISSIONS,
  MISSION_CATEGORIES,
  MissionError,
  advance,
  checkPrerequisites,
  choose,
  finalize,
  reportAction,
  startRun as engineStartRun,
  type Mission,
  type PlayerContext,
} from '@energia/missions';
import { isSectorId, sectorInfo, type Competency, type PlayerProfile, type PlayerProgress, type UserPublic } from '@energia/shared';
import { hashPassword, loadDb, newSalt, saveDb, type OfflineDb, type OfflineUser } from './store';

/**
 * "Servidor" do MODO DEMONSTRAÇÃO: responde às mesmas rotas do contrato (@energia/contracts)
 * usando os MESMOS pacotes de domínio da API (motor de missões, applyOutcome, loja, biblioteca).
 * Existe apenas no build estático (VITE_OFFLINE_DEMO=1) — no build normal a API é a autoridade.
 * Aqui o cálculo roda no navegador: o progresso é só demonstrativo, sem validade de avaliação.
 */

class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

const TOKEN_PREFIX = 'demo.';
const USERNAME_RE = /^[A-Za-z0-9._-]{3,24}$/;
const PUBLISHED_DOCS: KnowledgeDoc[] = SEED_DOCS.filter((d) => d.status === 'PUBLICADO');
const PUBLISHED_DOC_IDS = new Set(PUBLISHED_DOCS.map((d) => d.id));
const publishedMissions = (): Mission[] => MISSIONS.filter((m) => m.status === 'PUBLICADO');
const categoryLabel = (id: string) => MISSION_CATEGORIES.find((c) => c.id === id)?.label ?? id;

function uuid(): string {
  return globalThis.crypto.randomUUID();
}

function toUserPublic(u: OfflineUser): UserPublic {
  return { id: u.id, username: u.username, email: `${u.username.toLowerCase()}@demo.local`, name: u.name, nickname: u.nickname, role: 'COLABORADOR', teamId: null, active: true };
}

function toProgressView(p: PlayerProgress): ProgressView {
  const { weak, recs } = recommendContent(p, 12);
  return {
    ...p,
    levelInfo: levelProgress(p.xp),
    recommendations: recs.filter((r) => PUBLISHED_DOC_IDS.has(r.docId)).slice(0, 4),
    weakCompetencies: weak.map((w) => ({ id: w.id as Competency, label: w.label, ratio: w.ratio })),
  };
}

function toPlayerMission(m: Mission): PlayerMission {
  const nodes: Record<string, PlayerMissionNode> = {};
  for (const [key, n] of Object.entries(m.nodes)) {
    if (n.type === 'decisao') {
      const node: PlayerMissionNode = { id: n.id, type: 'decisao', prompt: n.prompt, choices: n.choices.map((c) => ({ id: c.id, text: c.text })) };
      if (n.speaker !== undefined) node.speaker = n.speaker;
      nodes[key] = node;
    } else {
      nodes[key] = n as PlayerMissionNode;
    }
  }
  return { ...m, nodes };
}

function toDocSummary(d: KnowledgeDoc): DocSummary {
  return {
    id: d.id, category: d.category, title: d.title, summary: d.summary, tags: d.tags, status: d.status, version: d.version,
    demo: d.demo, source: d.source, technicalOwner: d.technicalOwner, approvedAt: d.approvedAt, reviewDueAt: d.reviewDueAt,
    updatedAt: d.updatedAt, relatedMissions: d.relatedMissions, attachmentCount: d.attachments.length,
  };
}

// ───────────────────────────── sessão ─────────────────────────────

function currentUser(db: OfflineDb, token: string | null): OfflineUser {
  const id = token?.startsWith(TOKEN_PREFIX) ? token.slice(TOKEN_PREFIX.length) : null;
  const user = id ? db.users.find((u) => u.id === id) : undefined;
  if (!user) throw new HttpError(401, 'unauthorized', 'Sessão expirada. Entre novamente.');
  return user;
}

function progressOf(db: OfflineDb, userId: string) {
  const rec = db.progress[userId];
  if (!rec) throw new HttpError(404, 'not_found', 'Progresso não encontrado.');
  return rec;
}

function profileOf(db: OfflineDb, user: OfflineUser): PlayerProfile {
  const p = db.profiles[user.id];
  if (!p) throw new HttpError(404, 'not_found', 'Perfil não encontrado.');
  return { id: user.id, name: user.name, nickname: user.nickname, track: p.track, sector: p.sector, characterCreatedAt: p.characterCreatedAt, appearance: p.appearance };
}

function authResponse(user: OfflineUser): AuthResponse {
  return { token: TOKEN_PREFIX + user.id, expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), user: toUserPublic(user) };
}

async function register(db: OfflineDb, body: RegisterRequest): Promise<AuthResponse> {
  const username = String(body?.username ?? '').trim();
  const password = String(body?.password ?? '');
  if (!USERNAME_RE.test(username)) throw new HttpError(400, 'validation', 'Usuário deve ter de 3 a 24 caracteres (letras, números, ponto, hífen ou sublinhado).');
  if (password.length < 8) throw new HttpError(400, 'validation', 'A senha precisa ter pelo menos 8 caracteres.');
  const nickname = (body.nickname?.trim() || username);
  const nickError = validateNickname(nickname);
  if (nickError) throw new HttpError(400, 'validation', nickError);
  const lower = (s: string) => s.toLowerCase();
  if (db.users.some((u) => lower(u.username) === lower(username))) throw new HttpError(409, 'conflict', 'Este usuário já está em uso.');
  if (db.users.some((u) => lower(u.nickname) === lower(nickname))) throw new HttpError(409, 'conflict', 'Este apelido já está em uso.');
  const salt = newSalt();
  const user: OfflineUser = { id: uuid(), username, nickname, name: body.name?.trim() || username, salt, hash: await hashPassword(password, salt), createdAt: new Date().toISOString() };
  db.users.push(user);
  db.profiles[user.id] = { track: null, sector: null, characterCreatedAt: null, appearance: { ...DEFAULT_APPEARANCE } };
  db.progress[user.id] = { progress: newProgress(user.id), kitClaimedAt: null };
  saveDb(db);
  return authResponse(user);
}

async function login(db: OfflineDb, body: LoginRequest): Promise<AuthResponse> {
  const id = String(body?.identifier ?? body?.email ?? '').trim().toLowerCase();
  const user = db.users.find((u) => u.username.toLowerCase() === id || u.nickname.toLowerCase() === id);
  // Mensagem genérica: não revela se o usuário existe.
  if (!user || (await hashPassword(String(body?.password ?? ''), user.salt)) !== user.hash) {
    throw new HttpError(401, 'unauthorized', 'Usuário ou senha inválidos.');
  }
  return authResponse(user);
}

function updateProfile(db: OfflineDb, user: OfflineUser, body: UpdateProfileRequest & { sector?: unknown }): PlayerProfile {
  const p = db.profiles[user.id];
  if (!p) throw new HttpError(404, 'not_found', 'Perfil não encontrado.');
  if (body.nickname !== undefined && body.nickname.trim().toLowerCase() !== user.nickname.toLowerCase()) {
    const err = validateNickname(body.nickname);
    if (err) throw new HttpError(400, 'validation', err);
    if (db.users.some((u) => u.id !== user.id && u.nickname.toLowerCase() === body.nickname!.trim().toLowerCase())) {
      throw new HttpError(409, 'conflict', 'Este apelido já está em uso.');
    }
    user.nickname = body.nickname.trim();
  }
  if (body.track !== undefined) p.track = body.track;
  if (body.sector !== undefined) {
    if (body.sector !== null && !isSectorId(body.sector)) throw new HttpError(400, 'validation', 'Setor inválido.');
    p.sector = body.sector;
    if (body.sector !== null && !p.characterCreatedAt) p.characterCreatedAt = new Date().toISOString();
  }
  // EPI obrigatório não é removível: sanitizeAppearance reaplica capacete e calçado.
  if (body.appearance) p.appearance = sanitizeAppearance({ ...p.appearance, ...body.appearance, ppe: { ...p.appearance.ppe, ...body.appearance.ppe } });
  saveDb(db);
  return profileOf(db, user);
}

// ───────────────────────────── missões ─────────────────────────────

function playerContext(db: OfflineDb, userId: string): PlayerContext {
  const progress = progressOf(db, userId).progress;
  return { level: progress.level, completedMissions: progress.completedMissions, track: db.profiles[userId]?.track ?? null };
}

function listMissions(db: OfflineDb, userId: string): MissionSummary[] {
  const ctx = playerContext(db, userId);
  const results = progressOf(db, userId).progress.results;
  return publishedMissions().map((m) => {
    const pre = checkPrerequisites(m, ctx);
    const last = [...results].reverse().find((r) => r.missionId === m.id);
    return {
      id: m.id, name: m.name, description: m.description, category: m.category, categoryLabel: categoryLabel(m.category),
      difficulty: m.difficulty, region: m.region, giverNpc: m.giverNpc, xp: m.xp, coop: m.coop ?? null, demo: m.demo,
      competencies: m.competencies, available: pre.ok, missing: pre.missing, completed: ctx.completedMissions.includes(m.id),
      lastOutcome: last?.outcome ?? null,
    };
  });
}

function startMission(db: OfflineDb, userId: string, missionId: string): StartRunResponse {
  const mission = publishedMissions().find((m) => m.id === missionId);
  if (!mission) throw new HttpError(404, 'not_found', 'Missão não encontrada.');
  const ctx = playerContext(db, userId);
  const pre = checkPrerequisites(mission, ctx);
  if (!pre.ok) throw new HttpError(422, 'domain', `Pré-requisitos pendentes: ${pre.missing.join('; ')}`);
  const run = engineStartRun(mission, ctx);
  for (const r of Object.values(db.runs)) if (r.userId === userId && r.missionId === missionId && r.status === 'ATIVA') r.status = 'ABANDONADA';
  const runId = uuid();
  db.runs[runId] = { userId, missionId, mission: structuredClone(mission), run, status: 'ATIVA' };
  saveDb(db);
  return { runId, run };
}

function ownRun(db: OfflineDb, userId: string, runId: string) {
  const r = db.runs[runId];
  if (!r || r.userId !== userId) throw new HttpError(404, 'not_found', 'Execução não encontrada.');
  return r;
}

function applyStep(db: OfflineDb, userId: string, runId: string, step: MissionStep): StepResponse {
  const row = ownRun(db, userId, runId);
  if (row.status !== 'ATIVA') throw new HttpError(409, 'conflict', 'Esta execução já foi encerrada.');
  let run = row.run;
  let matched: boolean | undefined;
  let log: StepResponse['log'];
  if (step?.type === 'advance') run = advance(row.mission, run);
  else if (step?.type === 'action') {
    matched = false;
    // Mesmo critério da API: objetivo de leitura só vale após registrar a leitura do documento.
    const readOk = step.action.kind !== 'read' || progressOf(db, userId).progress.consultedDocs.includes(step.action.target);
    if (readOk) {
      const r = reportAction(row.mission, run, step.action);
      run = r.run;
      matched = r.matched;
    }
  } else if (step?.type === 'choose') {
    const r = choose(row.mission, run, step.choiceId);
    run = r.run;
    log = r.log;
  } else throw new HttpError(400, 'validation', 'Passo inválido.');

  row.run = run;
  const response: StepResponse = { runId, run };
  if (matched !== undefined) response.matched = matched;
  if (log) response.log = log;
  if (run.status !== 'ATIVA') {
    row.status = 'ENCERRADA';
    response.finished = finishRun(db, userId, row.mission, run);
  }
  saveDb(db);
  return response;
}

function finishRun(db: OfflineDb, userId: string, mission: Mission, run: StepResponse['run']): FinishedRun {
  const outcome = finalize(mission, run);
  const rec = progressOf(db, userId);
  const applied = applyOutcome(rec.progress, outcome, run.decisions.map((d) => `${d.nodeId}:${d.choiceId}`), new Date());
  const credited = applied.progress.results[applied.progress.results.length - 1]?.xp ?? 0;
  rec.progress = applied.progress;
  return { outcome: { ...outcome, xp: credited }, progress: toProgressView(applied.progress), newAchievements: applied.newAchievements, leveledUp: applied.leveledUp };
}

// ───────────────────────────── loja ─────────────────────────────

function shopView(db: OfflineDb, userId: string): ShopView {
  const p = progressOf(db, userId).progress;
  const sector = db.profiles[userId]?.sector ?? null;
  const items: ShopItemView[] = SHOP_ITEMS.map((item) => {
    const level = itemLevel(p, item.id);
    const maxed = item.category === 'upgrade' && level >= (item.maxLevel ?? 1);
    const owned = item.category === 'upgrade' ? maxed : itemOwned(p, item.id);
    const price = priceFor(item, level);
    const locked = Boolean(item.sector && item.sector !== sector);
    return {
      id: item.id, name: item.name, description: item.description, category: item.category, price, icon: item.icon,
      maxLevel: item.maxLevel ?? null, level, owned, affordable: p.coins >= price, locked,
      lockReason: locked && item.sector ? `Exclusivo do setor ${sectorInfo(item.sector).label}.` : null, sector: item.sector ?? null,
    };
  });
  return { coins: p.coins, items };
}

function buy(db: OfflineDb, userId: string, itemId: string): PurchaseResponse {
  const rec = progressOf(db, userId);
  const out = purchase(rec.progress, String(itemId ?? ''), db.profiles[userId]?.sector ?? null);
  if (out.error === 'unknown') throw new HttpError(422, 'domain', 'Item inexistente.');
  if (out.error === 'locked') throw new HttpError(422, 'domain', 'Este item é exclusivo de outro setor.');
  if (out.error === 'owned') throw new HttpError(409, 'conflict', 'Você já possui este item.');
  if (out.error === 'insufficient') throw new HttpError(409, 'conflict', 'Moedas insuficientes para esta compra.');
  rec.progress = out.progress;
  saveDb(db);
  return { itemId, progress: toProgressView(out.progress) };
}

// ───────────────────────────── roteador ─────────────────────────────

/** Rotas com parâmetro (ordem importa: "/runs/active" antes de "/runs/:id"). */
const PARAM_ROUTES: [string, RegExp][] = [
  ['/library/docs/:id/read', /^\/api\/library\/docs\/([^/]+)\/read$/],
  ['/library/docs/:id', /^\/api\/library\/docs\/([^/]+)$/],
  ['/missions/:id/runs', /^\/api\/missions\/([^/]+)\/runs$/],
  ['/missions/:id', /^\/api\/missions\/([^/]+)$/],
  ['/runs/active', /^\/api\/runs\/active$/],
  ['/runs/:id/steps', /^\/api\/runs\/([^/]+)\/steps$/],
  ['/runs/:id/abandon', /^\/api\/runs\/([^/]+)\/abandon$/],
  ['/runs/:id', /^\/api\/runs\/([^/]+)$/],
];

function matchRoute(path: string): { pattern: string; id: string } {
  for (const [pattern, re] of PARAM_ROUTES) {
    const m = re.exec(path);
    if (m) return { pattern, id: m[1] ? decodeURIComponent(m[1]) : '' };
  }
  return { pattern: path.replace(/^\/api/, ''), id: '' };
}

async function route(method: string, path: string, query: URLSearchParams, body: any, token: string | null): Promise<unknown> {
  const db = loadDb();
  const { pattern, id } = matchRoute(path);
  const key = `${method} ${pattern}`;
  const b = id;
  const c = id;

  switch (key) {
    case 'GET /health':
      return { ok: true, service: 'api', version: 'demo-offline', storage: 'navegador', time: new Date().toISOString() };
    case 'POST /auth/register':
      return register(db, body);
    case 'POST /auth/login':
      return login(db, body);
  }

  const user = currentUser(db, token);
  switch (key) {
    case 'GET /auth/me': {
      const me: MeResponse = { user: toUserPublic(user), profile: profileOf(db, user), progress: toProgressView(progressOf(db, user.id).progress), permissions: [] };
      return me;
    }
    case 'GET /profile':
      return profileOf(db, user);
    case 'PUT /profile':
      return updateProfile(db, user, body ?? {});
    case 'GET /progress':
      return toProgressView(progressOf(db, user.id).progress);
    case 'POST /inventory/claim-kit': {
      const rec = progressOf(db, user.id);
      if (rec.kitClaimedAt) throw new HttpError(409, 'conflict', 'O kit do almoxarifado já foi retirado.');
      rec.progress = { ...rec.progress, inventory: addItems(rec.progress.inventory, ALMOX_KIT) };
      rec.kitClaimedAt = new Date().toISOString();
      saveDb(db);
      const out: ClaimKitResponse = { granted: ALMOX_KIT.map((i) => ({ ...i })), progress: toProgressView(rec.progress) };
      return out;
    }
    case 'GET /library/categories':
      return CATEGORIES.map((x) => ({ id: x.id, label: x.label }));
    case 'GET /library/docs': {
      const q: DocQuery = { q: query.get('q') ?? undefined, category: (query.get('category') ?? undefined) as DocQuery['category'], tag: query.get('tag') ?? undefined };
      return searchDocs(PUBLISHED_DOCS, q.q ?? '', { category: q.category, tag: q.tag, onlyPublished: true }).map(toDocSummary);
    }
    case 'GET /library/docs/:id': {
      const doc = PUBLISHED_DOCS.find((d) => d.id === c);
      if (!doc) throw new HttpError(404, 'not_found', 'Documento não encontrado.');
      return doc;
    }
    case 'POST /library/docs/:id/read': {
      if (!PUBLISHED_DOC_IDS.has(c)) throw new HttpError(404, 'not_found', 'Documento não encontrado.');
      const rec = progressOf(db, user.id);
      const { progress, newAchievements } = registerDocRead(rec.progress, c);
      rec.progress = progress;
      saveDb(db);
      return { progress: toProgressView(progress), newAchievements };
    }
    case 'GET /library/structures':
      return STRUCTURES;
    case 'GET /shop':
      return shopView(db, user.id);
    case 'POST /shop/purchase':
      return buy(db, user.id, body?.itemId);
    case 'GET /missions':
      return listMissions(db, user.id);
    case 'GET /missions/:id': {
      const m = publishedMissions().find((x) => x.id === b);
      if (!m) throw new HttpError(404, 'not_found', 'Missão não encontrada.');
      return toPlayerMission(m);
    }
    case 'POST /missions/:id/runs':
      return startMission(db, user.id, b);
    case 'GET /runs/active': {
      const runs: ActiveRunsResponse = {
        runs: Object.entries(db.runs).filter(([, r]) => r.userId === user.id && r.status === 'ATIVA').map(([runId, r]) => ({ runId, run: r.run })),
      };
      return runs;
    }
    case 'GET /runs/:id': {
      const r = ownRun(db, user.id, b);
      return { runId: b, run: r.run };
    }
    case 'POST /runs/:id/steps':
      return applyStep(db, user.id, b, body);
    case 'POST /runs/:id/abandon': {
      const r = ownRun(db, user.id, b);
      if (r.status !== 'ATIVA') throw new HttpError(409, 'conflict', 'Esta execução já foi encerrada.');
      r.status = 'ABANDONADA';
      saveDb(db);
      return { ok: true };
    }
    case 'GET /trainings/mine':
    case 'GET /friends':
    case 'GET /blocks':
    case 'GET /teams':
      return [];
  }
  throw new HttpError(404, 'indisponivel_demo', 'Recurso indisponível no modo demonstração (requer o servidor da Construtora Energia).');
}

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

/** Substitui o fetch da API no modo demonstração. `path` começa em "/api/...". */
export async function offlineFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const url = new URL(path, 'http://demo.local');
  const auth = new Headers(init.headers).get('authorization');
  const token = auth ? auth.replace(/^Bearer\s+/i, '') : null;
  let body: unknown;
  try {
    body = typeof init.body === 'string' && init.body ? JSON.parse(init.body) : undefined;
  } catch {
    return json(400, { error: 'validation', message: 'Corpo da requisição inválido.' });
  }
  try {
    return json(200, await route(method, url.pathname, url.searchParams, body, token));
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message });
    if (e instanceof MissionError) return json(422, { error: 'domain', message: e.message });
    return json(500, { error: 'internal', message: 'Erro inesperado no modo demonstração.' });
  }
}
