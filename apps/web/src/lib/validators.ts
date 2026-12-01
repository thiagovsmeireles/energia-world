import type { CreateUserRequest, Settings, UpdateUserRequest } from '@energia/contracts';
import { LIMITS, type Role, type Track } from '@energia/shared';

/** Validações de formulários administrativos (o servidor valida novamente). */
export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const NICKNAME_PATTERN = /^[A-Za-zÀ-ÿ0-9_.-]+$/;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
export const PASSWORD_MIN = 8;
export const ROLES: Role[] = ['ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR', 'COLABORADOR'];
export const TRACKS: Track[] = ['LINHA_VIVA', 'LINHA_MORTA'];
export const TRACK_LABELS: Record<Track, string> = { LINHA_VIVA: 'Linha Viva', LINHA_MORTA: 'Linha Morta' };

export function validateNicknameLocal(nick: string): string | null {
  const n = nick.trim();
  if (n.length < 3) return 'O apelido precisa de ao menos 3 caracteres.';
  if (n.length > LIMITS.nicknameMax) return `O apelido pode ter no máximo ${LIMITS.nicknameMax} caracteres.`;
  if (!NICKNAME_PATTERN.test(n)) return 'Use apenas letras, números, ponto, hífen ou sublinhado.';
  return null;
}

export interface UserFormValues {
  email: string;
  name: string;
  nickname: string;
  role: Role;
  teamId: string;
  password: string;
  active: boolean;
}

export function validateUserForm(v: UserFormValues, mode: 'create' | 'edit'): FieldErrors<keyof UserFormValues> {
  const e: FieldErrors<keyof UserFormValues> = {};
  if (mode === 'create' && !EMAIL_PATTERN.test(v.email.trim())) e.email = 'Informe um e-mail válido.';
  if (v.name.trim().length < 3) e.name = 'Informe o nome completo (mín. 3 caracteres).';
  const nick = validateNicknameLocal(v.nickname);
  if (nick) e.nickname = nick;
  if (!ROLES.includes(v.role)) e.role = 'Selecione um perfil.';
  if (mode === 'create' && v.password.length < PASSWORD_MIN) e.password = `A senha precisa de ao menos ${PASSWORD_MIN} caracteres.`;
  if (mode === 'edit' && v.password && v.password.length < PASSWORD_MIN) e.password = `A nova senha precisa de ao menos ${PASSWORD_MIN} caracteres.`;
  return e;
}

export function toCreateUser(v: UserFormValues): CreateUserRequest {
  return { email: v.email.trim().toLowerCase(), name: v.name.trim(), nickname: v.nickname.trim(), role: v.role, teamId: v.teamId || null, password: v.password };
}

/** Envia apenas o que mudou; a senha só é enviada quando preenchida. */
export function toUpdateUser(v: UserFormValues, original: { name: string; nickname: string; role: Role; teamId: string | null; active: boolean }): UpdateUserRequest {
  const out: UpdateUserRequest = {};
  if (v.name.trim() !== original.name) out.name = v.name.trim();
  if (v.nickname.trim() !== original.nickname) out.nickname = v.nickname.trim();
  if (v.role !== original.role) out.role = v.role;
  if ((v.teamId || null) !== original.teamId) out.teamId = v.teamId || null;
  if (v.active !== original.active) out.active = v.active;
  if (v.password) out.password = v.password;
  return out;
}

export interface TeamFormValues {
  name: string;
  track: Track;
  badgeColor: string;
}

export function validateTeamForm(v: TeamFormValues): FieldErrors<keyof TeamFormValues> {
  const e: FieldErrors<keyof TeamFormValues> = {};
  if (v.name.trim().length < 3) e.name = 'Informe o nome da equipe (mín. 3 caracteres).';
  else if (v.name.trim().length > 60) e.name = 'Nome muito longo (máx. 60 caracteres).';
  if (!TRACKS.includes(v.track)) e.track = 'Selecione a trilha.';
  if (!HEX_COLOR_PATTERN.test(v.badgeColor)) e.badgeColor = 'Use uma cor no formato #RRGGBB.';
  return e;
}

export interface TrainingFormValues {
  title: string;
  description: string;
  missionIds: string[];
  docIds: string[];
  teamIds: string[];
  dueAt: string;
  active: boolean;
}

export function validateTrainingForm(v: TrainingFormValues): FieldErrors<keyof TrainingFormValues> {
  const e: FieldErrors<keyof TrainingFormValues> = {};
  if (v.title.trim().length < 3) e.title = 'Informe o título (mín. 3 caracteres).';
  if (!v.missionIds.length && !v.docIds.length) e.missionIds = 'Selecione ao menos uma missão ou um documento.';
  if (!v.teamIds.length) e.teamIds = 'Atribua o treinamento a ao menos uma equipe.';
  if (v.dueAt && !/^\d{4}-\d{2}-\d{2}$/.test(v.dueAt)) e.dueAt = 'Data inválida.';
  return e;
}

export const MAX_MUTE_MINUTES = 60 * 24 * 30;

export function validateMuteMinutes(minutes: number): string | null {
  if (!Number.isInteger(minutes) || minutes < 1) return 'Informe um número inteiro de minutos (mínimo 1).';
  if (minutes > MAX_MUTE_MINUTES) return 'O silenciamento pode durar no máximo 30 dias.';
  return null;
}

export interface SanctionFormValues {
  userId: string;
  minutes: number;
  reason: string;
}

export function validateSanctionForm(v: SanctionFormValues): FieldErrors<keyof SanctionFormValues> {
  const e: FieldErrors<keyof SanctionFormValues> = {};
  if (!v.userId.trim()) e.userId = 'Selecione o usuário.';
  const m = validateMuteMinutes(v.minutes);
  if (m) e.minutes = m;
  if (v.reason.trim().length < 5) e.reason = 'Descreva o motivo (mín. 5 caracteres).';
  else if (v.reason.trim().length > 240) e.reason = 'Motivo muito longo (máx. 240 caracteres).';
  return e;
}

export const RETENTION_LIMITS = { min: 1, max: 3650 } as const;

export function validateSettingsForm(v: Settings): FieldErrors<keyof Settings> {
  const e: FieldErrors<keyof Settings> = {};
  const check = (k: 'reportRetentionDays' | 'auditRetentionDays' | 'staleRunRetentionDays') => {
    const n = v[k];
    if (!Number.isInteger(n) || n < RETENTION_LIMITS.min || n > RETENTION_LIMITS.max) e[k] = `Informe um inteiro entre ${RETENTION_LIMITS.min} e ${RETENTION_LIMITS.max} dias.`;
  };
  check('reportRetentionDays');
  check('auditRetentionDays');
  check('staleRunRetentionDays');
  if (v.maintenanceMessage && v.maintenanceMessage.length > 500) e.maintenanceMessage = 'Mensagem muito longa (máx. 500 caracteres).';
  return e;
}

export function hasFieldErrors(e: Record<string, string | undefined>): boolean {
  return Object.values(e).some(Boolean);
}
