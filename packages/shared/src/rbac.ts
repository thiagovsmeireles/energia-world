import type { Role } from './types';

export type Permission =
  | 'dashboard:view'
  | 'users:view'
  | 'users:manage'
  | 'teams:manage'
  | 'missions:view'
  | 'missions:edit'
  | 'missions:publish'
  | 'library:view'
  | 'library:edit'
  | 'library:review'
  | 'library:approve'
  | 'library:publish'
  | 'trainings:manage'
  | 'assessments:view'
  | 'indicators:view'
  | 'indicators:individual'
  | 'reports:view'
  | 'moderation:act'
  | 'settings:manage'
  | 'audit:view';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador',
  GESTOR: 'Gestor',
  INSTRUTOR: 'Instrutor',
  TECNICO_SEGURANCA: 'Técnico de segurança',
  SUPERVISOR: 'Supervisor',
  COLABORADOR: 'Colaborador',
};

const ALL: Permission[] = [
  'dashboard:view', 'users:view', 'users:manage', 'teams:manage', 'missions:view', 'missions:edit',
  'missions:publish', 'library:view', 'library:edit', 'library:review', 'library:approve', 'library:publish',
  'trainings:manage', 'assessments:view', 'indicators:view', 'indicators:individual', 'reports:view',
  'moderation:act', 'settings:manage', 'audit:view',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: ALL,
  GESTOR: [
    'dashboard:view', 'users:view', 'teams:manage', 'missions:view', 'library:view', 'trainings:manage',
    'assessments:view', 'indicators:view', 'indicators:individual', 'reports:view', 'audit:view',
  ],
  INSTRUTOR: [
    'dashboard:view', 'users:view', 'missions:view', 'missions:edit', 'library:view', 'library:edit',
    'library:review', 'trainings:manage', 'assessments:view', 'indicators:view', 'indicators:individual',
  ],
  TECNICO_SEGURANCA: [
    'dashboard:view', 'missions:view', 'missions:edit', 'missions:publish', 'library:view', 'library:edit',
    'library:review', 'library:approve', 'library:publish', 'indicators:view', 'reports:view', 'moderation:act',
  ],
  SUPERVISOR: [
    'dashboard:view', 'users:view', 'missions:view', 'library:view', 'assessments:view', 'indicators:view',
    'indicators:individual', 'reports:view', 'moderation:act',
  ],
  /**
   * Colaborador não tem permissões do PAINEL. Tudo o que o jogador usa (missões publicadas sem gabarito,
   * biblioteca publicada, progresso) é liberado só por autenticação nas rotas de jogador. Conceder
   * missions:view aqui abriria GET /api/admin/missions — com o gabarito completo — a qualquer jogador.
   */
  COLABORADOR: [],
};

export function can(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function isStaff(role: Role): boolean {
  return role !== 'COLABORADOR';
}
