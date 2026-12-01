/**
 * API MOCKADA do painel (Playwright page.route). Tipada por @energia/contracts e com RBAC próprio
 * (espelha as permissões da API real) para exercitar o menu, as páginas e os fluxos do painel
 * sem depender de outros servidores. Dados sintéticos — nenhum dado pessoal real.
 */
import {
  API,
  type AssessmentRow,
  type AuthResponse,
  type DashboardView,
  type DocSummary,
  type DocumentFileRow,
  type IndicatorsView,
  type MeResponse,
  type ProgressView,
  type Sanction,
  type Settings,
  type Training,
  type UserAdminView,
  type UserIndicatorRow,
} from '@energia/contracts';
import { SEED_DOCS, transition, WorkflowError, type DocAttachment, type KnowledgeDoc } from '@energia/knowledge';
import { MISSIONS, validateMission, type Mission } from '@energia/missions';
import { can, COMPETENCIES, ROLE_PERMISSIONS, type AuditEntry, type Permission, type PlayerProfile, type Report, type Role, type Team, type UserPublic } from '@energia/shared';
import type { Page, Route } from '@playwright/test';

export const API_ORIGIN = 'http://127.0.0.1:3333';
export const PASSWORD = 'Energia@2026';
export const SESSION_KEY = 'ew.admin.session';

const NOW = '2026-11-30T12:00:00.000Z';

const mkUser = (id: string, role: Role, email: string, name: string, nickname: string, teamId: string | null = null): UserPublic => ({ id, email, name, nickname, role, teamId, active: true });

export const ACCOUNTS: Record<Role, UserPublic> = {
  ADMIN: mkUser('u-admin', 'ADMIN', 'admin@energia.demo', 'Administrador Demo', 'admin'),
  GESTOR: mkUser('u-gestor', 'GESTOR', 'gestor@energia.demo', 'Gestor Demo', 'gestor'),
  INSTRUTOR: mkUser('u-instrutor', 'INSTRUTOR', 'instrutor@energia.demo', 'Instrutora Demo', 'instrutora'),
  TECNICO_SEGURANCA: mkUser('u-tst', 'TECNICO_SEGURANCA', 'tst@energia.demo', 'Técnico de Segurança Demo', 'tst'),
  SUPERVISOR: mkUser('u-supervisor', 'SUPERVISOR', 'supervisor@energia.demo', 'Supervisor Demo', 'supervisor'),
  COLABORADOR: mkUser('u-colaborador', 'COLABORADOR', 'colaborador@energia.demo', 'Colaborador Demo', 'colaborador', 't-linha-viva'),
};

export interface RequestLog {
  method: string;
  path: string;
  body: unknown;
}

export interface MockDb {
  users: UserPublic[];
  teams: Team[];
  docs: KnowledgeDoc[];
  missions: Mission[];
  trainings: Training[];
  reports: Report[];
  sanctions: Sanction[];
  audit: AuditEntry[];
  settings: Settings;
  requests: RequestLog[];
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function createDb(): MockDb {
  const docs = clone(SEED_DOCS);
  // Variedade de status para exercitar o fluxo de aprovação.
  docs[0] = { ...docs[0]!, status: 'RASCUNHO', approvedAt: null, technicalOwner: null, id: 'doc-rascunho-demo', title: 'Rascunho de revisão de rede (demonstrativo)' };
  docs[1] = { ...docs[1]!, status: 'REVISAO_TECNICA', approvedAt: null };
  const missions = clone(MISSIONS);
  missions[1] = { ...missions[1]!, status: 'RASCUNHO' };
  return {
    users: [...Object.values(ACCOUNTS), mkUser('u-ana', 'COLABORADOR', 'ana.souza@energia.demo', 'Ana Souza (sintético)', 'ana.s', 't-linha-viva'), mkUser('u-bruno', 'COLABORADOR', 'bruno.lima@energia.demo', 'Bruno Lima (sintético)', 'bruno.l', 't-linha-morta')],
    teams: [
      { id: 't-linha-viva', name: 'Equipe Linha Viva 1', track: 'LINHA_VIVA', badgeColor: '#2B7BD6', members: ['u-colaborador', 'u-ana'] },
      { id: 't-linha-morta', name: 'Equipe Linha Morta 1', track: 'LINHA_MORTA', badgeColor: '#2BB673', members: ['u-bruno'] },
    ],
    docs,
    missions,
    trainings: [
      {
        id: 'tr-1',
        title: 'Integração: segurança na rede (demonstrativo)',
        description: 'Trilha inicial de reconhecimento de riscos.',
        missionIds: ['m01-boas-vindas'],
        docIds: ['doc-seg-epi'],
        teamIds: ['t-linha-viva'],
        dueAt: '2026-12-31T23:59:59.000Z',
        active: true,
        createdBy: 'u-instrutor',
        createdAt: NOW,
      },
    ],
    reports: [
      { id: 'r-1', at: NOW, reporterId: 'u-ana', targetId: 'u-bruno', messageId: 'msg-1', messageExcerpt: 'trecho capturado pelo servidor (sintético)', reason: 'Linguagem ofensiva no chat', status: 'ABERTA' },
      { id: 'r-2', at: '2026-11-29T10:00:00.000Z', reporterId: 'u-bruno', targetId: 'u-ana', reason: 'Spam', status: 'IMPROCEDENTE' },
    ],
    sanctions: [{ userId: 'u-bruno', nickname: 'bruno.l', type: 'mute', until: '2026-12-01T12:00:00.000Z', reason: 'Spam repetido', by: 'u-tst', createdAt: NOW }],
    audit: [
      { id: 'a-1', at: NOW, actorId: 'u-admin', actorRole: 'ADMIN', action: 'auth.login', target: 'u-admin' },
      { id: 'a-2', at: '2026-11-30T11:00:00.000Z', actorId: 'u-tst', actorRole: 'TECNICO_SEGURANCA', action: 'library.transition', target: 'doc-estrutura-componentes', details: { to: 'REVISAO_TECNICA' } },
    ],
    settings: { allowSelfSignup: false, reportRetentionDays: 180, auditRetentionDays: 365, staleRunRetentionDays: 30, maintenanceMessage: null },
    requests: [],
  };
}

// ───────────────────────── Infra de roteamento ─────────────────────────

const CORS = {
  'access-control-allow-origin': 'http://127.0.0.1:3000',
  'access-control-allow-headers': 'authorization,content-type,accept',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
};

interface Ctx {
  db: MockDb;
  user: UserPublic;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  raw: Buffer | null;
}

type Result = { $r?: true; status?: number; json?: unknown; body?: Buffer; contentType?: string };
type Handler = (c: Ctx) => Result | unknown;

interface RouteDef {
  method: string;
  re: RegExp;
  keys: string[];
  perm: Permission | Permission[] | null;
  handler: Handler;
}

function def(method: string, path: string, perm: Permission | Permission[] | null, handler: Handler): RouteDef {
  const keys: string[] = [];
  const src = path.replace(/:([a-zA-Z]+)/g, (_m, k: string) => {
    keys.push(k);
    return '([^/]+)';
  });
  return { method, re: new RegExp(`^${src}$`), keys, perm, handler };
}

const err = (status: number, error: string, message: string): Result => ({ $r: true, status, json: { error, message } });
const enc = (s: string) => decodeURIComponent(s);

const progress = (): ProgressView => ({
  xp: 0, level: 1, missionsCompleted: [], missionResults: {}, docsRead: [], achievements: [], inventory: [], competencies: {} as ProgressView['competencies'], track: null, kitClaimed: false,
  levelInfo: { level: 1, current: 0, needed: 100, ratio: 0 },
  recommendations: [], weakCompetencies: [],
} as unknown as ProgressView);

function summarize(d: KnowledgeDoc): DocSummary {
  return {
    id: d.id, category: d.category, title: d.title, summary: d.summary, tags: d.tags, status: d.status, version: d.version, demo: d.demo, source: d.source,
    technicalOwner: d.technicalOwner, approvedAt: d.approvedAt, reviewDueAt: d.reviewDueAt, updatedAt: d.updatedAt, relatedMissions: d.relatedMissions, attachmentCount: d.attachments.length,
  };
}

let seq = 100;
const nextId = (p: string) => `${p}-${++seq}`;

function dashboard(db: MockDb): DashboardView {
  return {
    generatedAt: NOW,
    totalUsers: db.users.length,
    activeUsers7d: 4,
    missionsCompleted: 17,
    avgScoreRatio: 0.72,
    openReports: db.reports.filter((r) => r.status === 'ABERTA').length,
    contentPendingReview: db.docs.filter((d) => d.status === 'REVISAO_TECNICA').length,
    pendingTrainings: db.trainings.filter((t) => t.active).length,
    competencies: COMPETENCIES.map((c, i) => ({ competency: c.id, label: c.label, avgRatio: i % 4 === 3 ? null : 0.5 + (i % 4) * 0.12, samples: i % 4 === 3 ? 1 : 8 })),
    recurringDifficulties: [{ missionId: 'm01-boas-vindas', missionName: 'Boas-vindas à Vila Energia', nodeId: 'n5', prompt: 'Qual é a primeira atitude antes de iniciar um serviço?', attempts: 12, errorRate: 0.41 }],
    topDocs: db.docs.slice(0, 4).map((d, i) => ({ docId: d.id, title: d.title, reads: 20 - i * 4 })),
  };
}

function indicators(db: MockDb): IndicatorsView {
  const d = dashboard(db);
  return {
    generatedAt: NOW,
    activeUsers: { d1: 2, d7: 4, d30: 6 },
    missionsCompleted: d.missionsCompleted,
    avgScoreRatio: d.avgScoreRatio,
    completionByMission: db.missions.slice(0, 5).map((m, i) => ({ missionId: m.id, name: m.name, attempts: 10 - i, completions: 8 - i })),
    competencies: d.competencies,
    byTeam: [{ teamId: 't-linha-viva', teamName: 'Equipe Linha Viva 1', members: 3, avgLevel: 2.3, missionsCompleted: 9 }],
    topDocs: d.topDocs,
    recurringDifficulties: d.recurringDifficulties,
    pendingTrainings: d.pendingTrainings,
  };
}

function userRows(db: MockDb, individual: boolean): UserAdminView[] {
  return db.users.map((u) => ({ ...u, createdAt: '2026-10-01T12:00:00.000Z', lastSeenAt: NOW, level: individual ? 3 : null, xp: individual ? 420 : null, muted: db.sanctions.some((s) => s.userId === u.id) }));
}

function routes(): RouteDef[] {
  return [
    def('GET', API.health, null, () => ({ ok: true, service: 'api', version: 'mock', storage: 'pglite', time: NOW })),
    def('GET', API.auth.me, null, ({ user }): MeResponse => ({
      user,
      profile: { userId: user.id, nickname: user.nickname, track: null, appearance: {} } as unknown as PlayerProfile,
      progress: progress(),
      permissions: ROLE_PERMISSIONS[user.role],
    })),

    // Biblioteca
    def('GET', API.library.docs, 'library:view', ({ db, query, user }) => {
      let list = db.docs;
      const all = query.get('all') === '1' && can(user.role, 'library:edit');
      if (!all) list = list.filter((d) => d.status === 'PUBLICADO');
      return list.map(summarize);
    }),
    def('POST', API.library.docs, 'library:edit', ({ db, body, user }) => {
      const b = body as Partial<KnowledgeDoc>;
      if (!b.source || !String(b.source).trim()) return err(400, 'validation', 'A fonte/procedência é obrigatória.');
      const id = `doc-${String(b.title ?? 'novo').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
      const doc: KnowledgeDoc = {
        id, category: b.category!, title: b.title!, summary: b.summary!, body: b.body!, tags: b.tags ?? [], source: b.source, demo: b.demo ?? true, version: 1,
        versions: [{ version: 1, title: b.title!, summary: b.summary!, body: b.body!, changedBy: user.name, changedAt: NOW, note: 'Criação' }],
        status: 'RASCUNHO', technicalOwner: null, approvedAt: null, reviewDueAt: null,
        history: [{ at: NOW, by: user.name, from: null, to: 'RASCUNHO', note: 'Criação' }], attachments: [], relatedMissions: b.relatedMissions ?? [], relatedMaterials: b.relatedMaterials ?? [], createdAt: NOW, updatedAt: NOW,
      };
      db.docs.push(doc);
      return { $r: true, status: 201, json: doc };
    }),
    def('GET', '/api/library/docs/:id', 'library:view', ({ db, params, user }) => {
      const d = db.docs.find((x) => x.id === enc(params.id!));
      if (!d) return err(404, 'not_found', 'Documento não encontrado.');
      if (d.status !== 'PUBLICADO' && !can(user.role, 'library:edit')) return err(404, 'not_found', 'Documento não encontrado.');
      return d;
    }),
    def('PUT', '/api/library/docs/:id', 'library:edit', ({ db, params, body, user }) => {
      const i = db.docs.findIndex((x) => x.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Documento não encontrado.');
      const b = body as Partial<KnowledgeDoc> & { note?: string };
      const cur = db.docs[i]!;
      const version = cur.version + 1;
      const next: KnowledgeDoc = {
        ...cur, ...b, version, status: 'RASCUNHO', approvedAt: null, updatedAt: NOW,
        versions: [...cur.versions, { version, title: b.title ?? cur.title, summary: b.summary ?? cur.summary, body: b.body ?? cur.body, changedBy: user.name, changedAt: NOW, note: b.note ?? '' }],
        history: [...cur.history, { at: NOW, by: user.name, from: cur.status, to: 'RASCUNHO', note: b.note }],
      };
      delete (next as Partial<KnowledgeDoc> & { note?: string }).note;
      db.docs[i] = next;
      return next;
    }),
    def('POST', '/api/library/docs/:id/transition', ['library:edit', 'library:approve', 'library:publish', 'library:review'], ({ db, params, body, user }) => {
      const i = db.docs.findIndex((x) => x.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Documento não encontrado.');
      const b = body as { to: KnowledgeDoc['status']; note?: string; technicalOwner?: string; reviewDueAt?: string };
      try {
        db.docs[i] = transition(db.docs[i]!, { to: b.to, actorId: user.id, actorName: user.name, actorRole: user.role, note: b.note, technicalOwner: b.technicalOwner, reviewDueAt: b.reviewDueAt, now: new Date(NOW) });
        return db.docs[i];
      } catch (e) {
        if (e instanceof WorkflowError) return err(422, 'domain', e.message);
        throw e;
      }
    }),
    def('POST', '/api/library/docs/:id/attachments', 'library:edit', ({ db, params, raw }) => {
      const d = db.docs.find((x) => x.id === enc(params.id!));
      if (!d) return err(404, 'not_found', 'Documento não encontrado.');
      const text = raw ? raw.toString('latin1') : '';
      const filename = /filename="([^"]+)"/.exec(text)?.[1] ?? 'arquivo.pdf';
      const isPdf = /\.pdf$/i.test(filename);
      const att: DocAttachment = { id: nextId('f'), kind: isPdf ? 'pdf' : 'imagem', filename, url: `/api/library/files/f-${seq}`, sizeBytes: raw ? raw.length : 0 };
      d.attachments.push(att);
      return { $r: true, status: 201, json: att };
    }),
    def('DELETE', '/api/library/docs/:id/attachments/:att', 'library:edit', ({ db, params }) => {
      const d = db.docs.find((x) => x.id === enc(params.id!));
      if (!d) return err(404, 'not_found', 'Documento não encontrado.');
      d.attachments = d.attachments.filter((a) => a.id !== enc(params.att!));
      return { ok: true };
    }),
    def('GET', '/api/library/files/:id', 'library:view', () => ({ body: Buffer.from('%PDF-1.4\n% arquivo sintético\n'), contentType: 'application/pdf' })),

    // Missões
    def('GET', API.admin.missions, 'missions:view', ({ db }) => db.missions),
    def('POST', API.admin.missions, 'missions:edit', ({ db, body }) => {
      const m = body as Mission;
      const issues = validateMission(m);
      if (issues.some((i) => i.level === 'erro')) return { $r: true, status: 422, json: { error: 'domain', message: 'A missão possui erros de validação.', details: issues } };
      if (db.missions.some((x) => x.id === m.id)) return err(409, 'conflict', 'Já existe uma missão com este identificador.');
      const saved = { ...m, status: 'RASCUNHO' as const };
      db.missions.push(saved);
      return { $r: true, status: 201, json: { mission: saved, issues } };
    }),
    def('PUT', '/api/admin/missions/:id', 'missions:edit', ({ db, params, body }) => {
      const m = body as Mission;
      const issues = validateMission(m);
      if (issues.some((i) => i.level === 'erro')) return { $r: true, status: 422, json: { error: 'domain', message: 'A missão possui erros de validação.', details: issues } };
      const i = db.missions.findIndex((x) => x.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Missão não encontrada.');
      const saved = { ...m, status: 'RASCUNHO' as const };
      db.missions[i] = saved;
      return { mission: saved, issues };
    }),
    def('POST', '/api/admin/missions/:id/status', ['missions:edit', 'missions:publish'], ({ db, params, body, user }) => {
      const i = db.missions.findIndex((x) => x.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Missão não encontrada.');
      const to = (body as { to: Mission['status'] }).to;
      const need: Permission = to === 'APROVADO' || to === 'PUBLICADO' ? 'missions:publish' : 'missions:edit';
      if (!can(user.role, need)) return err(403, 'forbidden', 'Você não tem permissão para esta ação.');
      db.missions[i] = { ...db.missions[i]!, status: to };
      return db.missions[i];
    }),

    // Administração
    def('GET', API.admin.dashboard, 'dashboard:view', ({ db }) => dashboard(db)),
    def('GET', API.admin.users, 'users:view', ({ db, user, query }) => {
      let rows = userRows(db, can(user.role, 'indicators:individual'));
      const role = query.get('role');
      const teamId = query.get('teamId');
      const q = (query.get('q') ?? '').toLowerCase();
      if (role) rows = rows.filter((r) => r.role === role);
      if (teamId) rows = rows.filter((r) => r.teamId === teamId);
      if (q) rows = rows.filter((r) => `${r.name} ${r.email} ${r.nickname}`.toLowerCase().includes(q));
      return rows;
    }),
    def('POST', API.admin.users, 'users:manage', ({ db, body }) => {
      const b = body as { email: string; name: string; nickname: string; role: Role; teamId?: string | null };
      if (db.users.some((u) => u.email === b.email)) return err(409, 'conflict', 'Já existe um usuário com este e-mail.');
      const u: UserPublic = { id: nextId('u'), email: b.email, name: b.name, nickname: b.nickname, role: b.role, teamId: b.teamId ?? null, active: true };
      db.users.push(u);
      return { $r: true, status: 201, json: u };
    }),
    def('PATCH', '/api/admin/users/:id', 'users:manage', ({ db, params, body }) => {
      const i = db.users.findIndex((u) => u.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Usuário não encontrado.');
      const { password: _pw, ...patch } = body as Record<string, unknown>;
      db.users[i] = { ...db.users[i]!, ...patch } as UserPublic;
      return db.users[i];
    }),
    def('POST', '/api/admin/users/:id/anonymize', 'users:manage', ({ db, params }) => {
      const i = db.users.findIndex((u) => u.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Usuário não encontrado.');
      db.users[i] = { ...db.users[i]!, name: 'Usuário anonimizado', email: `anon-${i}@anonimizado.invalid`, nickname: `anon${i}`, active: false };
      return { ok: true };
    }),
    def('GET', API.admin.teams, ['users:view', 'teams:manage'], ({ db }) => db.teams),
    def('POST', API.admin.teams, 'teams:manage', ({ db, body }) => {
      const t: Team = { id: nextId('t'), members: [], ...(body as Omit<Team, 'id' | 'members'>) };
      db.teams.push(t);
      return { $r: true, status: 201, json: t };
    }),
    def('PATCH', '/api/admin/teams/:id', 'teams:manage', ({ db, params, body }) => {
      const i = db.teams.findIndex((t) => t.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Equipe não encontrada.');
      db.teams[i] = { ...db.teams[i]!, ...(body as Partial<Team>) };
      return db.teams[i];
    }),
    def('GET', API.admin.trainings, 'trainings:manage', ({ db }) => db.trainings),
    def('POST', API.admin.trainings, 'trainings:manage', ({ db, body, user }) => {
      const t: Training = { id: nextId('tr'), active: true, createdBy: user.id, createdAt: NOW, ...(body as Omit<Training, 'id' | 'active' | 'createdBy' | 'createdAt'>) };
      db.trainings.push(t);
      return { $r: true, status: 201, json: t };
    }),
    def('PATCH', '/api/admin/trainings/:id', 'trainings:manage', ({ db, params, body }) => {
      const i = db.trainings.findIndex((t) => t.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Treinamento não encontrado.');
      db.trainings[i] = { ...db.trainings[i]!, ...(body as Partial<Training>) };
      return db.trainings[i];
    }),
    def('GET', API.admin.assessments, 'assessments:view', ({ db }): AssessmentRow[] =>
      db.missions.slice(0, 4).map((m, i) => ({ missionId: m.id, name: m.name, category: m.category, attempts: 12 - i, successes: 7 - i, partials: 2, interruptions: 3, avgScoreRatio: 0.7 - i * 0.05, unsafeDecisionRate: i === 3 ? null : 0.2 })),
    ),
    def('GET', API.admin.indicators, 'indicators:view', ({ db }) => indicators(db)),
    def('GET', API.admin.indicatorsUsers, 'indicators:individual', ({ db }): UserIndicatorRow[] =>
      db.users.filter((u) => u.role === 'COLABORADOR').map((u) => ({
        userId: u.id, name: u.name, nickname: u.nickname, teamId: u.teamId, level: 3, xp: 420, missionsCompleted: 5,
        competencies: Object.fromEntries(COMPETENCIES.map((c, i) => [c.id, i % 3 === 0 ? null : 0.6])) as UserIndicatorRow['competencies'], lastSeenAt: NOW,
      })),
    ),
    def('GET', API.admin.reports, 'reports:view', ({ db, query }) => {
      const status = query.get('status');
      return status ? db.reports.filter((r) => r.status === status) : db.reports;
    }),
    def('POST', '/api/admin/reports/:id/resolve', 'moderation:act', ({ db, params, body }) => {
      const i = db.reports.findIndex((r) => r.id === enc(params.id!));
      if (i < 0) return err(404, 'not_found', 'Denúncia não encontrada.');
      const b = body as { status: Report['status']; note?: string; sanction?: { type: 'mute'; minutes: number } };
      db.reports[i] = { ...db.reports[i]!, status: b.status };
      if (b.sanction) {
        const target = db.users.find((u) => u.id === db.reports[i]!.targetId);
        db.sanctions.push({ userId: db.reports[i]!.targetId, nickname: target?.nickname ?? '?', type: 'mute', until: new Date(Date.parse(NOW) + b.sanction.minutes * 60_000).toISOString(), reason: b.note ?? 'Denúncia procedente', by: 'mock', createdAt: NOW });
      }
      return db.reports[i];
    }),
    def('GET', API.admin.sanctions, ['moderation:act', 'reports:view'], ({ db }) => db.sanctions),
    def('POST', API.admin.sanctions, 'moderation:act', ({ db, body }) => {
      const b = body as { userId: string; minutes: number; reason: string };
      const target = db.users.find((u) => u.id === b.userId);
      if (!target) return err(404, 'not_found', 'Usuário não encontrado.');
      const s: Sanction = { userId: b.userId, nickname: target.nickname, type: 'mute', until: new Date(Date.parse(NOW) + b.minutes * 60_000).toISOString(), reason: b.reason, by: 'mock', createdAt: NOW };
      db.sanctions = db.sanctions.filter((x) => x.userId !== b.userId).concat(s);
      return { $r: true, status: 201, json: s };
    }),
    def('DELETE', '/api/admin/moderation/sanctions/:id', 'moderation:act', ({ db, params }) => {
      db.sanctions = db.sanctions.filter((s) => s.userId !== enc(params.id!));
      return { ok: true };
    }),
    def('GET', API.admin.audit, 'audit:view', ({ db, query }) => {
      const action = query.get('action');
      const actorId = query.get('actorId');
      return db.audit.filter((a) => (!action || a.action === action) && (!actorId || a.actorId === actorId));
    }),
    def('GET', API.admin.settings, 'settings:manage', ({ db }) => db.settings),
    def('PUT', API.admin.settings, 'settings:manage', ({ db, body }) => {
      db.settings = { ...db.settings, ...(body as Partial<Settings>) };
      return db.settings;
    }),
    def('GET', API.admin.documents, 'library:edit', ({ db }): DocumentFileRow[] =>
      db.docs.flatMap((d) => d.attachments.map((a) => ({ fileId: a.id, docId: d.id, docTitle: d.title, filename: a.filename, kind: a.kind, sizeBytes: a.sizeBytes, uploadedAt: NOW, uploadedBy: 'u-instrutor' }))),
    ),
  ];
}

// ───────────────────────── Instalação ─────────────────────────

export function tokenFor(role: Role): string {
  return `tok-${role}`;
}

function userFromAuth(db: MockDb, header: string | undefined): UserPublic | null {
  const m = /^Bearer tok-([A-Z_]+)$/.exec(header ?? '');
  if (!m) return null;
  const base = ACCOUNTS[m[1] as Role];
  return base ? (db.users.find((u) => u.id === base.id) ?? base) : null;
}

/** Intercepta todas as chamadas à API (porta 3333) e responde a partir do banco em memória. */
export async function installMockApi(page: Page, db: MockDb): Promise<void> {
  const table = routes();
  await page.route(`${API_ORIGIN}/**`, async (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(req.url());
    const path = url.pathname;
    const send = (r: Result) =>
      route.fulfill({
        status: r.status ?? 200,
        headers: { ...CORS, 'content-type': r.contentType ?? 'application/json' },
        body: r.body ?? JSON.stringify(r.json ?? {}),
      });

    let body: unknown = null;
    const raw = req.postDataBuffer();
    if (raw && (req.headers()['content-type'] ?? '').includes('application/json')) {
      try {
        body = JSON.parse(raw.toString('utf8'));
      } catch {
        body = null;
      }
    }
    db.requests.push({ method: req.method(), path: path + url.search, body });

    if (req.method() === 'POST' && path === API.auth.login) {
      const b = body as { email?: string; password?: string } | null;
      const account = Object.values(ACCOUNTS).find((u) => u.email === b?.email);
      if (!account || b?.password !== PASSWORD) return send(err(401, 'unauthorized', 'E-mail ou senha inválidos.'));
      const res: AuthResponse = { token: tokenFor(account.role), expiresAt: new Date(Date.now() + 8 * 3600_000).toISOString(), user: db.users.find((u) => u.id === account.id) ?? account };
      return send({ json: res });
    }

    const user = userFromAuth(db, req.headers()['authorization']);
    if (!user) return send(err(401, 'unauthorized', 'Sessão inválida ou expirada.'));

    for (const r of table) {
      if (r.method !== req.method()) continue;
      const m = r.re.exec(path);
      if (!m) continue;
      const perms = r.perm === null ? [] : Array.isArray(r.perm) ? r.perm : [r.perm];
      if (perms.length && !perms.some((p) => can(user.role, p))) return send(err(403, 'forbidden', 'Você não tem permissão para esta ação.'));
      const params: Record<string, string> = {};
      r.keys.forEach((k, i) => (params[k] = m[i + 1]!));
      const out = r.handler({ db, user, params, query: url.searchParams, body, raw });
      const isResult = !!out && typeof out === 'object' && '$r' in out;
      return send(isResult ? (out as Result) : { json: out });
    }
    return send(err(404, 'not_found', `Rota não mockada: ${req.method()} ${path}`));
  });
}

/** Grava a sessão no sessionStorage antes de qualquer script da página (login já realizado). */
export async function seedSession(page: Page, db: MockDb, role: Role): Promise<void> {
  const user = db.users.find((u) => u.id === ACCOUNTS[role].id) ?? ACCOUNTS[role];
  const session = { token: tokenFor(role), expiresAt: new Date(Date.now() + 8 * 3600_000).toISOString(), user };
  await page.addInitScript(
    ([key, value]) => {
      try {
        window.sessionStorage.setItem(key as string, value as string);
      } catch {
        /* sem sessionStorage */
      }
    },
    [SESSION_KEY, JSON.stringify(session)],
  );
}

/** Quantas chamadas a um caminho (prefixo) foram feitas — para provar que algo NÃO foi requisitado. */
export function callsTo(db: MockDb, pathPrefix: string): RequestLog[] {
  return db.requests.filter((r) => r.path.startsWith(pathPrefix));
}
