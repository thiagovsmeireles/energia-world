import { STATUS_LABELS, TRANSITIONS } from '@energia/knowledge';
import { can, type ContentStatus, type Permission, type Role } from '@energia/shared';

/** Permissão exigida para levar um DOCUMENTO ao status de destino (espelha @energia/knowledge/workflow). */
export function libraryPermissionFor(to: ContentStatus): Permission {
  switch (to) {
    case 'REVISAO_TECNICA':
    case 'RASCUNHO':
      return 'library:edit';
    case 'APROVADO':
      return 'library:approve';
    case 'PUBLICADO':
      return 'library:publish';
    case 'REVISAO_ARQUIVADO':
      return 'library:review';
  }
}

/** Permissão exigida para levar uma MISSÃO ao status de destino (contrato: publish para APROVADO/PUBLICADO). */
export function missionPermissionFor(to: ContentStatus): Permission {
  return to === 'APROVADO' || to === 'PUBLICADO' ? 'missions:publish' : 'missions:edit';
}

/** Destinos permitidos pelo fluxo E pelas permissões do perfil. */
export function allowedTransitions(
  status: ContentStatus,
  role: Role | null | undefined,
  permissionFor: (to: ContentStatus) => Permission,
): ContentStatus[] {
  return (TRANSITIONS[status] ?? []).filter((to) => can(role, permissionFor(to)));
}

export const allowedDocTransitions = (status: ContentStatus, role: Role | null | undefined) =>
  allowedTransitions(status, role, libraryPermissionFor);

export const allowedMissionTransitions = (status: ContentStatus, role: Role | null | undefined) =>
  allowedTransitions(status, role, missionPermissionFor);

/** Rótulo de ação para o botão de transição. */
export function transitionLabel(from: ContentStatus, to: ContentStatus): string {
  if (to === 'REVISAO_TECNICA') return 'Enviar para revisão técnica';
  if (to === 'APROVADO') return 'Aprovar';
  if (to === 'PUBLICADO') return 'Publicar';
  if (to === 'REVISAO_ARQUIVADO') return 'Arquivar / enviar para revisão';
  if (to === 'RASCUNHO') return from === 'REVISAO_ARQUIVADO' ? 'Reabrir como rascunho' : 'Devolver para rascunho';
  return `Mover para ${STATUS_LABELS[to]}`;
}

export const CONTENT_STATUSES: ContentStatus[] = ['RASCUNHO', 'REVISAO_TECNICA', 'APROVADO', 'PUBLICADO', 'REVISAO_ARQUIVADO'];
