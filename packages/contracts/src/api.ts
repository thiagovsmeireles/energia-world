/**
 * CONTRATO HTTP — ENERGIA WORLD API (Fastify).
 *
 * Fonte única de verdade para jogo (apps/game), portal/painel (apps/web),
 * multiplayer (apps/multiplayer) e a própria API (apps/api).
 *
 * Convenções:
 *  - Prefixo: /api. JSON UTF-8. Datas em ISO 8601 (ex.: "2026-11-30T12:00:00.000Z").
 *  - Autenticação: header `Authorization: Bearer <JWT>` (HS256, segredo JWT_SECRET compartilhado com o multiplayer).
 *  - Erros: HTTP 4xx/5xx com corpo `ApiError`. Mensagens em português brasileiro.
 *    400 entrada inválida · 401 não autenticado · 403 sem permissão · 404 não encontrado
 *    409 conflito · 422 regra de domínio violada · 429 limite de requisições.
 *  - RBAC: toda rota administrativa exige a `Permission` indicada (ver @energia/shared rbac.ts).
 *  - O cliente NUNCA envia pontuação, XP ou resultado: o servidor executa o motor de missões.
 */
import type {
  AuditEntry,
  CharacterAppearance,
  Competency,
  ContentStatus,
  Permission,
  PlayerProfile,
  PlayerProgress,
  RegionId,
  Report,
  Role,
  SectorId,
  Team,
  Track,
  UserPublic,
} from '@energia/shared';
import type { DecisionLog, Mission, MissionCategory, MissionNode, MissionOutcome, MissionRun, ValidationIssue, WorldAction } from '@energia/missions';
import type { CategoryId, DocAttachment, KnowledgeDoc } from '@energia/knowledge';

// ───────────────────────────── Infra ─────────────────────────────

export const DEFAULT_PORTS = { api: 3333, multiplayer: 2567, game: 5173, web: 3000 } as const;

export const DEFAULT_URLS = {
  api: 'http://127.0.0.1:3333',
  multiplayer: 'ws://127.0.0.1:2567',
  game: 'http://127.0.0.1:5173',
  web: 'http://127.0.0.1:3000',
} as const;

/** Header usado pelo multiplayer nas rotas /api/internal/* (valor = INTERNAL_API_KEY). */
export const INTERNAL_KEY_HEADER = 'x-internal-key';

export interface ApiError {
  /** Código estável legível por máquina, ex.: 'unauthorized', 'forbidden', 'validation', 'not_found', 'conflict', 'domain', 'rate_limited'. */
  error: string;
  /** Mensagem em português para exibição. */
  message: string;
  details?: unknown;
}

export interface HealthResponse {
  ok: boolean;
  service: 'api' | 'multiplayer';
  version: string;
  /** API: motor de persistência em uso. */
  storage?: 'postgres' | 'pglite';
  /** Multiplayer: presença em uso. */
  presence?: 'redis' | 'local';
  time: string;
}

// ───────────────────────────── Rotas ─────────────────────────────

const e = encodeURIComponent;

export const API = {
  health: '/api/health',
  auth: {
    /** POST RegisterRequest → AuthResponse (403 se auto-cadastro desativado em Settings). */
    register: '/api/auth/register',
    /** POST LoginRequest → AuthResponse. Rate-limited. */
    login: '/api/auth/login',
    /** GET → MeResponse [auth] */
    me: '/api/auth/me',
  },
  /** GET → PlayerProfile · PUT UpdateProfileRequest → PlayerProfile [auth]. Aparência sanitizada no servidor (EPI obrigatório). */
  profile: '/api/profile',
  /** GET → ProgressView [auth] */
  progress: '/api/progress',
  inventory: {
    /** POST → ClaimKitResponse [auth]. Entrega ALMOX_KIT uma única vez (409 se já retirado). */
    claimKit: '/api/inventory/claim-kit',
  },
  missions: {
    /** GET → MissionSummary[] [auth] (somente PUBLICADO, com disponibilidade calculada para o jogador). */
    list: '/api/missions',
    /**
     * GET → PlayerMission [auth] (somente PUBLICADO). Opções de decisão vêm SEM segurança/pontos/feedback/
     * interrupção/referência — o gabarito nunca vai ao jogador; o feedback chega após a escolha em StepResponse.log.
     */
    get: (id: string) => `/api/missions/${e(id)}`,
    /** POST → StartRunResponse [auth]. 422 se pré-requisitos pendentes. Abandona execução ATIVA anterior da mesma missão. */
    startRun: (id: string) => `/api/missions/${e(id)}/runs`,
  },
  runs: {
    /** GET → ActiveRunsResponse [auth] — execuções ATIVAS do jogador (retomar após recarregar). */
    active: '/api/runs/active',
    /** GET → RunResponse [auth] (apenas o dono). */
    get: (runId: string) => `/api/runs/${e(runId)}`,
    /** POST MissionStep → StepResponse [auth]. Quando a execução termina, inclui `finished` (resultado persistido). */
    step: (runId: string) => `/api/runs/${e(runId)}/steps`,
    /** POST → { ok: true } [auth] */
    abandon: (runId: string) => `/api/runs/${e(runId)}/abandon`,
  },
  library: {
    /** GET → { id: CategoryId; label: string }[] [auth] */
    categories: '/api/library/categories',
    /** GET (DocQuery como querystring) → DocSummary[] [auth] · POST CreateDocRequest → KnowledgeDoc [library:edit] */
    docs: '/api/library/docs',
    /** GET → KnowledgeDoc [auth; não publicados exigem library:edit] · PUT UpdateDocRequest → KnowledgeDoc [library:edit] (gera nova versão e volta a RASCUNHO) */
    doc: (id: string) => `/api/library/docs/${e(id)}`,
    /** POST → ReadDocResponse [auth] — registra consulta (progresso/recomendações; valida objetivos 'read'). */
    read: (id: string) => `/api/library/docs/${e(id)}/read`,
    /** POST TransitionRequest → KnowledgeDoc [permissão conforme destino: edit/approve/publish/review] */
    transition: (id: string) => `/api/library/docs/${e(id)}/transition`,
    /** POST multipart (campo "file") → DocAttachment [library:edit]. PDF/PNG/JPEG/WEBP, máx. 10 MB, conteúdo verificado por assinatura. */
    attachments: (id: string) => `/api/library/docs/${e(id)}/attachments`,
    /** DELETE → { ok: true } [library:edit] */
    attachment: (id: string, attachmentId: string) => `/api/library/docs/${e(id)}/attachments/${e(attachmentId)}`,
    /** GET → binário [auth]. Clientes buscam com header Authorization e exibem via Blob URL. */
    file: (fileId: string) => `/api/library/files/${e(fileId)}`,
    /** GET → StructureModel[] [auth] (Visualizador Técnico). */
    structures: '/api/library/structures',
  },
  trainings: {
    /** GET → TrainingView[] [auth] — treinamentos atribuídos à equipe do jogador. */
    mine: '/api/trainings/mine',
  },
  shop: {
    /** GET → ShopView [auth] — catálogo com posse/nível/saldo do jogador. */
    list: '/api/shop',
    /** POST PurchaseRequest → PurchaseResponse [auth]. 409 saldo/posse · 422 item inválido ou bloqueado por setor. */
    purchase: '/api/shop/purchase',
  },
  social: {
    /** GET → TeamPublic[] [auth] */
    teams: '/api/teams',
    /** GET → FriendView[] · POST FriendRequest → FriendView [auth] */
    friends: '/api/friends',
    /** DELETE → { ok: true } [auth] (desfaz amizade ou recusa pedido) */
    friend: (userId: string) => `/api/friends/${e(userId)}`,
    /** POST → FriendView [auth] */
    acceptFriend: (userId: string) => `/api/friends/${e(userId)}/accept`,
    /** GET → BlockView[] · POST { userId } → BlockView [auth] */
    blocks: '/api/blocks',
    /** DELETE → { ok: true } [auth] */
    block: (userId: string) => `/api/blocks/${e(userId)}`,
    /** POST CreateReportRequest → Report [auth] (denúncia feita pelo jogador). */
    reports: '/api/reports',
  },
  privacy: {
    /** GET → PrivacyExport [auth] — direito de acesso do titular (LGPD art. 18). */
    export: '/api/privacy/me/export',
  },
  admin: {
    /** GET → DashboardView [dashboard:view] */
    dashboard: '/api/admin/dashboard',
    /** GET (?role=&teamId=&q=) → UserAdminView[] [users:view] · POST CreateUserRequest → UserPublic [users:manage] */
    users: '/api/admin/users',
    /** PATCH UpdateUserRequest → UserPublic [users:manage] */
    user: (id: string) => `/api/admin/users/${e(id)}`,
    /** POST → { ok: true } [users:manage] — anonimiza dados pessoais (LGPD), mantendo agregados. */
    anonymizeUser: (id: string) => `/api/admin/users/${e(id)}/anonymize`,
    /** GET → Team[] [users:view|teams:manage] · POST CreateTeamRequest → Team [teams:manage] */
    teams: '/api/admin/teams',
    /** PATCH UpdateTeamRequest → Team [teams:manage] */
    team: (id: string) => `/api/admin/teams/${e(id)}`,
    /** GET → Mission[] (todos os status) [missions:view] · POST Mission → SaveMissionResponse [missions:edit] */
    missions: '/api/admin/missions',
    /** PUT Mission → SaveMissionResponse [missions:edit] (salva como RASCUNHO; 422 se houver erros de validação) */
    mission: (id: string) => `/api/admin/missions/${e(id)}`,
    /** POST MissionStatusRequest → Mission [missions:publish para APROVADO/PUBLICADO; missions:edit demais] */
    missionStatus: (id: string) => `/api/admin/missions/${e(id)}/status`,
    /** GET → Training[] · POST CreateTrainingRequest → Training [trainings:manage] */
    trainings: '/api/admin/trainings',
    /** PATCH UpdateTrainingRequest → Training [trainings:manage] */
    training: (id: string) => `/api/admin/trainings/${e(id)}`,
    /** GET → AssessmentRow[] [assessments:view] */
    assessments: '/api/admin/assessments',
    /** GET → IndicatorsView [indicators:view] — somente agregados (k-anonimato: grupos < MIN_GROUP_SIZE ocultos). */
    indicators: '/api/admin/indicators',
    /** GET → UserIndicatorRow[] [indicators:individual] — acesso registrado em auditoria. */
    indicatorsUsers: '/api/admin/indicators/users',
    /** GET (?status=) → Report[] [reports:view] */
    reports: '/api/admin/reports',
    /** POST ResolveReportRequest → Report [moderation:act] */
    resolveReport: (id: string) => `/api/admin/reports/${e(id)}/resolve`,
    /** GET → Sanction[] · POST CreateSanctionRequest → Sanction [moderation:act] */
    sanctions: '/api/admin/moderation/sanctions',
    /** DELETE → { ok: true } [moderation:act] */
    sanction: (userId: string) => `/api/admin/moderation/sanctions/${e(userId)}`,
    /** GET (AuditQuery) → AuditEntry[] [audit:view] */
    audit: '/api/admin/audit',
    /** GET → Settings · PUT Partial<Settings> → Settings [settings:manage] */
    settings: '/api/admin/settings',
    /** GET → DocumentFileRow[] [library:edit] — todos os arquivos enviados à biblioteca. */
    documents: '/api/admin/documents',
  },
  internal: {
    /** GET → ModerationStatus [header x-internal-key] */
    moderationStatus: (userId: string) => `/api/internal/users/${e(userId)}/moderation`,
    /** POST InternalReportRequest → Report [header x-internal-key] — denúncia de chat capturada pelo servidor multiplayer. */
    reports: '/api/internal/reports',
  },
} as const;

// ───────────────────────────── Auth ─────────────────────────────

export interface RegisterRequest {
  /** Login do jogador: 3–24 caracteres, letras/números/._- */
  username: string;
  /** mínimo 8 caracteres */
  password: string;
  /** Opcional: nome de exibição. Padrão = username. */
  name?: string;
  /** Opcional: apelido único no mundo. Padrão = username. */
  nickname?: string;
  /** Opcional (legado/institucional). O jogo não pede e-mail. */
  email?: string;
}

export interface LoginRequest {
  /** Usuário, apelido ou e-mail. */
  identifier?: string;
  /** Compatibilidade com clientes antigos. */
  email?: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: UserPublic;
}

/** Payload do JWT emitido pela API e verificado pelo multiplayer. */
export interface JwtClaims {
  sub: string;
  role: Role;
  nick: string;
  teamId: string | null;
  iat?: number;
  exp?: number;
}

export interface MeResponse {
  user: UserPublic;
  profile: PlayerProfile;
  progress: ProgressView;
  permissions: Permission[];
}

// ───────────────────────────── Perfil e progresso ─────────────────────────────

export interface UpdateProfileRequest {
  nickname?: string;
  track?: Track | null;
  /** Escolha ou troca de função. Não apaga progresso. */
  sector?: SectorId | null;
  appearance?: Partial<CharacterAppearance>;
}

export interface LevelInfo {
  level: number;
  current: number;
  needed: number;
  ratio: number;
}

export interface Recommendation {
  docId: string;
  title: string;
  reason: string;
}

export interface ProgressView extends PlayerProgress {
  levelInfo: LevelInfo;
  recommendations: Recommendation[];
  weakCompetencies: { id: Competency; label: string; ratio: number | null }[];
}

export interface ClaimKitResponse {
  granted: { itemId: string; qty: number }[];
  progress: ProgressView;
}

// ───────────────────────────── Loja e economia ─────────────────────────────

export type ShopCategory = 'upgrade' | 'veiculo' | 'visual';

export interface ShopItemView {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  price: number;
  icon: string;
  maxLevel: number | null;
  /** Nível atual do upgrade (0 = ainda não possui). */
  level: number;
  owned: boolean;
  affordable: boolean;
  locked: boolean;
  /** Motivo do bloqueio (ex.: setor diferente). */
  lockReason: string | null;
  sector: SectorId | null;
}

export interface ShopView {
  coins: number;
  items: ShopItemView[];
}

export interface PurchaseRequest {
  itemId: string;
}

export interface PurchaseResponse {
  itemId: string;
  progress: ProgressView;
}

// ───────────────────────────── Missões ─────────────────────────────

export interface MissionSummary {
  id: string;
  name: string;
  description: string;
  category: MissionCategory;
  categoryLabel: string;
  difficulty: Mission['difficulty'];
  region: RegionId;
  giverNpc: string;
  xp: number;
  coop: { minPlayers: number } | null;
  demo: boolean;
  competencies: Competency[];
  available: boolean;
  /** Motivos de indisponibilidade (pré-requisitos), em português. */
  missing: string[];
  completed: boolean;
  lastOutcome: 'SUCESSO' | 'PARCIAL' | 'INTERROMPIDA' | null;
}

/** Opção de decisão como o JOGADOR a vê antes de escolher (sem gabarito). */
export interface PlayerChoice {
  id: string;
  text: string;
  /** Opção só liberada com esta pista/flag (ids; o gabarito — segurança, pontos — nunca vai ao jogador). */
  requiresClue?: string;
  requiresFlag?: string;
}

/** Pista como o jogador a vê antes de coletá-la (sem o texto, que pode entregar a resposta). */
export interface PlayerClueRef { id: string; title: string }
/** Pista coletada, com texto completo (vem do servidor depois da coleta). */
export interface ClueInfo { id: string; title: string; text: string }

export type PlayerMissionNode =
  | Extract<MissionNode, { type: 'dialogo' }>
  | (Omit<Extract<MissionNode, { type: 'objetivo' }>, 'clue'> & { clue?: PlayerClueRef })
  | { id: string; type: 'decisao'; speaker?: string; prompt: string; choices: PlayerChoice[] }
  | {
      id: string; type: 'checklist'; text: string; hint?: string; next: string; required?: number;
      items: { id: string; text: string; action: { kind: 'talk' | 'visit' | 'inspect' | 'interact' | 'read'; target: string }; clue?: PlayerClueRef }[];
    }
  /** Quiz sem gabarito: resposta, explicação e pontos só chegam depois de responder (StepResponse.log). */
  | { id: string; type: 'quiz'; speaker?: string; prompt: string; options: { id: string; text: string }[] }
  /** Ramificação automática: nunca é o nó atual do jogador; chega sem casos. */
  | { id: string; type: 'ramo' }
  | Extract<MissionNode, { type: 'fim' }>;

/** Missão publicada como o jogador a recebe: mesma estrutura de Mission, decisões sem gabarito. */
export type PlayerMission = Omit<Mission, 'nodes'> & { nodes: Record<string, PlayerMissionNode> };

export interface StartRunResponse {
  runId: string;
  run: MissionRun;
  /** Pistas já coletadas nesta execução (texto completo). */
  clues?: ClueInfo[];
}

export type RunResponse = StartRunResponse;

export interface ActiveRunsResponse {
  runs: RunResponse[];
}

export type MissionStep =
  | { type: 'advance' }
  | { type: 'action'; action: WorldAction }
  | { type: 'choose'; choiceId: string };

export interface FinishedRun {
  outcome: MissionOutcome;
  progress: ProgressView;
  newAchievements: string[];
  leveledUp: boolean;
}

export interface StepResponse {
  runId: string;
  run: MissionRun;
  /** Para passos 'action': se a ação correspondeu ao objetivo atual. */
  matched?: boolean;
  /** Para passos 'choose': registro educativo da decisão (feedback, segurança). */
  log?: DecisionLog;
  /** Pistas coletadas neste passo. */
  gained?: ClueInfo[];
  /** Todas as pistas coletadas na execução. */
  clues?: ClueInfo[];
  /** Presente quando a execução saiu de ATIVA (SUCESSO, PARCIAL ou INTERROMPIDA). Resultado já persistido. */
  finished?: FinishedRun;
}

// ───────────────────────────── Biblioteca ─────────────────────────────

export interface DocQuery {
  q?: string;
  category?: CategoryId;
  tag?: string;
  status?: ContentStatus;
  /** '1' inclui não publicados (exige library:edit). */
  all?: '1';
}

export type DocSummary = Pick<
  KnowledgeDoc,
  | 'id'
  | 'category'
  | 'title'
  | 'summary'
  | 'tags'
  | 'status'
  | 'version'
  | 'demo'
  | 'source'
  | 'technicalOwner'
  | 'approvedAt'
  | 'reviewDueAt'
  | 'updatedAt'
  | 'relatedMissions'
> & { attachmentCount: number };

export interface CreateDocRequest {
  category: CategoryId;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  /** Fonte/procedência obrigatória. */
  source: string;
  demo?: boolean;
  relatedMissions?: string[];
  relatedMaterials?: string[];
}

export type UpdateDocRequest = Partial<CreateDocRequest> & { note?: string };

export interface TransitionRequest {
  to: ContentStatus;
  note?: string;
  technicalOwner?: string;
  reviewDueAt?: string;
}

export interface ReadDocResponse {
  progress: ProgressView;
  newAchievements: string[];
}

export const UPLOAD_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'] as const,
} as const;

export type { DocAttachment };

// ───────────────────────────── Treinamentos ─────────────────────────────

export interface Training {
  id: string;
  title: string;
  description: string;
  missionIds: string[];
  docIds: string[];
  teamIds: string[];
  dueAt: string | null;
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export interface TrainingView extends Training {
  progress: { missionsDone: number; missionsTotal: number; docsRead: number; docsTotal: number };
  completed: boolean;
  overdue: boolean;
}

export type CreateTrainingRequest = Pick<Training, 'title' | 'description' | 'missionIds' | 'docIds' | 'teamIds' | 'dueAt'>;
export type UpdateTrainingRequest = Partial<CreateTrainingRequest> & { active?: boolean };

// ───────────────────────────── Social ─────────────────────────────

export interface TeamPublic {
  id: string;
  name: string;
  track: Track;
  badgeColor: string;
  memberCount: number;
}

export interface FriendView {
  userId: string;
  nickname: string;
  status: 'ACEITO' | 'PENDENTE_ENVIADO' | 'PENDENTE_RECEBIDO';
  since: string;
}

export interface FriendRequest {
  nickname: string;
}

export interface BlockView {
  userId: string;
  nickname: string;
}

export interface CreateReportRequest {
  targetUserId: string;
  reason: string;
  messageId?: string;
  /** máx. 240 caracteres — minimização de dados. */
  excerpt?: string;
}

export interface PrivacyExport {
  exportedAt: string;
  user: UserPublic;
  profile: PlayerProfile;
  progress: PlayerProgress;
  friends: FriendView[];
  blocks: BlockView[];
  reportsMade: Report[];
}

// ───────────────────────────── Administração ─────────────────────────────

/** Tamanho mínimo de grupo para exibir agregados por equipe (k-anonimato). */
export const MIN_GROUP_SIZE = 3;

export interface DashboardView {
  generatedAt: string;
  totalUsers: number;
  activeUsers7d: number;
  missionsCompleted: number;
  avgScoreRatio: number | null;
  openReports: number;
  contentPendingReview: number;
  pendingTrainings: number;
  competencies: { competency: Competency; label: string; avgRatio: number | null; samples: number }[];
  recurringDifficulties: { missionId: string; missionName: string; nodeId: string; prompt: string; attempts: number; errorRate: number }[];
  topDocs: { docId: string; title: string; reads: number }[];
}

export interface UserAdminView extends UserPublic {
  createdAt: string;
  lastSeenAt: string | null;
  /** null quando o solicitante não possui indicators:individual. */
  level: number | null;
  xp: number | null;
  muted: boolean;
}

export interface CreateUserRequest {
  email: string;
  name: string;
  nickname: string;
  role: Role;
  teamId?: string | null;
  password: string;
}

export interface UpdateUserRequest {
  name?: string;
  nickname?: string;
  role?: Role;
  teamId?: string | null;
  active?: boolean;
  password?: string;
}

export interface CreateTeamRequest {
  name: string;
  track: Track;
  badgeColor: string;
}

export type UpdateTeamRequest = Partial<CreateTeamRequest> & { members?: string[] };

export type { Team, AuditEntry, Report };

export interface SaveMissionResponse {
  mission: Mission;
  issues: ValidationIssue[];
}

export interface MissionStatusRequest {
  to: ContentStatus;
  note?: string;
}

export interface AssessmentRow {
  missionId: string;
  name: string;
  category: MissionCategory;
  attempts: number;
  successes: number;
  partials: number;
  interruptions: number;
  avgScoreRatio: number | null;
  unsafeDecisionRate: number | null;
}

export interface IndicatorsView {
  generatedAt: string;
  activeUsers: { d1: number; d7: number; d30: number };
  missionsCompleted: number;
  avgScoreRatio: number | null;
  completionByMission: { missionId: string; name: string; attempts: number; completions: number }[];
  competencies: { competency: Competency; label: string; avgRatio: number | null; samples: number }[];
  /** Equipes com menos de MIN_GROUP_SIZE membros são omitidas. */
  byTeam: { teamId: string; teamName: string; members: number; avgLevel: number; missionsCompleted: number }[];
  topDocs: { docId: string; title: string; reads: number }[];
  recurringDifficulties: { missionId: string; missionName: string; nodeId: string; prompt: string; attempts: number; errorRate: number }[];
  pendingTrainings: number;
}

export interface UserIndicatorRow {
  userId: string;
  name: string;
  nickname: string;
  teamId: string | null;
  level: number;
  xp: number;
  missionsCompleted: number;
  competencies: Record<Competency, number | null>;
  lastSeenAt: string | null;
}

export interface ResolveReportRequest {
  status: 'EM_ANALISE' | 'PROCEDENTE' | 'IMPROCEDENTE';
  note?: string;
  sanction?: { type: 'mute'; minutes: number };
}

export interface Sanction {
  userId: string;
  nickname: string;
  type: 'mute';
  until: string;
  reason: string;
  by: string;
  createdAt: string;
}

export interface CreateSanctionRequest {
  userId: string;
  minutes: number;
  reason: string;
}

export interface AuditQuery {
  limit?: number;
  action?: string;
  actorId?: string;
}

export interface Settings {
  allowSelfSignup: boolean;
  /** Denúncias encerradas são excluídas após N dias. */
  reportRetentionDays: number;
  /** Registros de auditoria são excluídos após N dias. */
  auditRetentionDays: number;
  /** Execuções de missão ATIVAS abandonadas são excluídas após N dias. */
  staleRunRetentionDays: number;
  maintenanceMessage: string | null;
}

export interface DocumentFileRow {
  fileId: string;
  docId: string;
  docTitle: string;
  filename: string;
  kind: DocAttachment['kind'];
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
}

// ───────────────────────────── Interno (multiplayer → API) ─────────────────────────────

export interface ModerationStatus {
  userId: string;
  active: boolean;
  muted: boolean;
  mutedUntil: string | null;
  /** userIds que este usuário bloqueou. */
  blocked: string[];
}

export interface InternalReportRequest {
  reporterId: string;
  targetUserId: string;
  messageId: string;
  /** Trecho capturado pelo servidor (não pelo cliente), máx. 240 caracteres. */
  excerpt: string;
  reason: string;
}
