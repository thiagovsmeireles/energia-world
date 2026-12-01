import {
  API,
  type AssessmentRow,
  type AuditEntry,
  type AuditQuery,
  type AuthResponse,
  type CreateDocRequest,
  type CreateSanctionRequest,
  type CreateTeamRequest,
  type CreateTrainingRequest,
  type CreateUserRequest,
  type DashboardView,
  type DocAttachment,
  type DocQuery,
  type DocSummary,
  type DocumentFileRow,
  type IndicatorsView,
  type LoginRequest,
  type MeResponse,
  type MissionStatusRequest,
  type Report,
  type ResolveReportRequest,
  type Sanction,
  type SaveMissionResponse,
  type Settings,
  type Team,
  type Training,
  type TransitionRequest,
  type UpdateDocRequest,
  type UpdateTeamRequest,
  type UpdateTrainingRequest,
  type UpdateUserRequest,
  type UserAdminView,
  type UserIndicatorRow,
} from '@energia/contracts';
import type { KnowledgeDoc } from '@energia/knowledge';
import type { Mission } from '@energia/missions';
import type { Role, UserPublic } from '@energia/shared';
import { API_URL } from './config';
import { createHttp, type HttpClient } from './http';
import { clearSession, loadSession } from './session';

export interface UserListQuery {
  role?: Role;
  teamId?: string;
  q?: string;
}

type Ok = { ok: true };

/** Cliente tipado: cada função corresponde a uma rota de @energia/contracts. */
export function createApi(http: HttpClient) {
  return {
    auth: {
      login: (body: LoginRequest) => http.post<AuthResponse>(API.auth.login, body),
      me: () => http.get<MeResponse>(API.auth.me),
    },
    library: {
      docs: (query: DocQuery = {}) => http.get<DocSummary[]>(API.library.docs, { ...query }),
      doc: (id: string) => http.get<KnowledgeDoc>(API.library.doc(id)),
      createDoc: (body: CreateDocRequest) => http.post<KnowledgeDoc>(API.library.docs, body),
      updateDoc: (id: string, body: UpdateDocRequest) => http.put<KnowledgeDoc>(API.library.doc(id), body),
      transition: (id: string, body: TransitionRequest) => http.post<KnowledgeDoc>(API.library.transition(id), body),
      uploadAttachment: (id: string, file: File) => {
        const fd = new FormData();
        fd.append('file', file, file.name);
        return http.upload<DocAttachment>(API.library.attachments(id), fd);
      },
      removeAttachment: (id: string, attachmentId: string) => http.del<Ok>(API.library.attachment(id, attachmentId)),
      /** Baixa um arquivo autenticado (o caminho vem de API.library.file ou de DocAttachment.url). */
      fileBlob: (path: string) => http.blob(path),
    },
    admin: {
      dashboard: () => http.get<DashboardView>(API.admin.dashboard),
      users: (query: UserListQuery = {}) => http.get<UserAdminView[]>(API.admin.users, { ...query }),
      createUser: (body: CreateUserRequest) => http.post<UserPublic>(API.admin.users, body),
      updateUser: (id: string, body: UpdateUserRequest) => http.patch<UserPublic>(API.admin.user(id), body),
      anonymizeUser: (id: string) => http.post<Ok>(API.admin.anonymizeUser(id)),
      teams: () => http.get<Team[]>(API.admin.teams),
      createTeam: (body: CreateTeamRequest) => http.post<Team>(API.admin.teams, body),
      updateTeam: (id: string, body: UpdateTeamRequest) => http.patch<Team>(API.admin.team(id), body),
      missions: () => http.get<Mission[]>(API.admin.missions),
      createMission: (mission: Mission) => http.post<SaveMissionResponse>(API.admin.missions, mission),
      saveMission: (mission: Mission) => http.put<SaveMissionResponse>(API.admin.mission(mission.id), mission),
      missionStatus: (id: string, body: MissionStatusRequest) => http.post<Mission>(API.admin.missionStatus(id), body),
      trainings: () => http.get<Training[]>(API.admin.trainings),
      createTraining: (body: CreateTrainingRequest) => http.post<Training>(API.admin.trainings, body),
      updateTraining: (id: string, body: UpdateTrainingRequest) => http.patch<Training>(API.admin.training(id), body),
      assessments: () => http.get<AssessmentRow[]>(API.admin.assessments),
      indicators: () => http.get<IndicatorsView>(API.admin.indicators),
      indicatorsUsers: () => http.get<UserIndicatorRow[]>(API.admin.indicatorsUsers),
      reports: (status?: Report['status']) => http.get<Report[]>(API.admin.reports, { status }),
      resolveReport: (id: string, body: ResolveReportRequest) => http.post<Report>(API.admin.resolveReport(id), body),
      sanctions: () => http.get<Sanction[]>(API.admin.sanctions),
      createSanction: (body: CreateSanctionRequest) => http.post<Sanction>(API.admin.sanctions, body),
      removeSanction: (userId: string) => http.del<Ok>(API.admin.sanction(userId)),
      audit: (query: AuditQuery = {}) => http.get<AuditEntry[]>(API.admin.audit, { ...query }),
      settings: () => http.get<Settings>(API.admin.settings),
      updateSettings: (body: Partial<Settings>) => http.put<Settings>(API.admin.settings, body),
      documents: () => http.get<DocumentFileRow[]>(API.admin.documents),
    },
  };
}

export type EnergiaApi = ReturnType<typeof createApi>;

/** Encerra a sessão e leva ao login quando a API rejeita o token (401). */
function handleUnauthorized(): void {
  clearSession();
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.assign(`/login?expirada=1&next=${next}`);
  }
}

/** Instância do navegador: token lido do sessionStorage a cada requisição. */
export const api: EnergiaApi = createApi(
  createHttp({
    baseUrl: API_URL,
    getToken: () => loadSession()?.token ?? null,
    onUnauthorized: handleUnauthorized,
  }),
);
