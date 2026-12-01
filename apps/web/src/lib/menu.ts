import { can, isStaff, type Permission, type Role } from '@energia/shared';

export type IconName =
  | 'dashboard'
  | 'users'
  | 'team'
  | 'mission'
  | 'book'
  | 'file'
  | 'training'
  | 'assessment'
  | 'chart'
  | 'flag'
  | 'shield'
  | 'settings'
  | 'audit';

export type MenuGroup = 'visao' | 'pessoas' | 'conteudo' | 'acompanhamento' | 'seguranca' | 'sistema';

export const MENU_GROUP_LABELS: Record<MenuGroup, string> = {
  visao: 'Visão geral',
  pessoas: 'Pessoas',
  conteudo: 'Conteúdo',
  acompanhamento: 'Acompanhamento',
  seguranca: 'Convivência e segurança',
  sistema: 'Sistema',
};

export interface MenuItem {
  id: string;
  label: string;
  href: string;
  icon: IconName;
  group: MenuGroup;
  /** O item aparece se o perfil possuir QUALQUER uma destas permissões. */
  anyOf: Permission[];
}

/** Módulos do painel administrativo. A API também valida cada permissão. */
export const MENU: MenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', href: '/admin', icon: 'dashboard', group: 'visao', anyOf: ['dashboard:view'] },
  { id: 'usuarios', label: 'Usuários e colaboradores', href: '/admin/usuarios', icon: 'users', group: 'pessoas', anyOf: ['users:view'] },
  { id: 'equipes', label: 'Equipes', href: '/admin/equipes', icon: 'team', group: 'pessoas', anyOf: ['teams:manage', 'users:view'] },
  { id: 'missoes', label: 'Missões', href: '/admin/missoes', icon: 'mission', group: 'conteudo', anyOf: ['missions:view'] },
  { id: 'biblioteca', label: 'Biblioteca', href: '/admin/biblioteca', icon: 'book', group: 'conteudo', anyOf: ['library:view'] },
  { id: 'documentos', label: 'Documentos', href: '/admin/documentos', icon: 'file', group: 'conteudo', anyOf: ['library:edit'] },
  { id: 'treinamentos', label: 'Treinamentos', href: '/admin/treinamentos', icon: 'training', group: 'acompanhamento', anyOf: ['trainings:manage'] },
  { id: 'avaliacoes', label: 'Avaliações', href: '/admin/avaliacoes', icon: 'assessment', group: 'acompanhamento', anyOf: ['assessments:view'] },
  { id: 'indicadores', label: 'Indicadores', href: '/admin/indicadores', icon: 'chart', group: 'acompanhamento', anyOf: ['indicators:view'] },
  { id: 'denuncias', label: 'Denúncias', href: '/admin/denuncias', icon: 'flag', group: 'seguranca', anyOf: ['reports:view'] },
  { id: 'moderacao', label: 'Moderação', href: '/admin/moderacao', icon: 'shield', group: 'seguranca', anyOf: ['moderation:act'] },
  { id: 'configuracoes', label: 'Configurações', href: '/admin/configuracoes', icon: 'settings', group: 'sistema', anyOf: ['settings:manage'] },
  { id: 'auditoria', label: 'Auditoria', href: '/admin/auditoria', icon: 'audit', group: 'sistema', anyOf: ['audit:view'] },
];

export function hasAny(role: Role | null | undefined, perms: readonly Permission[]): boolean {
  return perms.some((p) => can(role, p));
}

/** Itens visíveis para o perfil, na ordem do menu. Colaboradores não acessam o painel. */
export function visibleMenu(role: Role | null | undefined, items: readonly MenuItem[] = MENU): MenuItem[] {
  if (!role || !isStaff(role)) return [];
  return items.filter((i) => hasAny(role, i.anyOf));
}

/** Agrupa itens preservando a ordem de aparição dos grupos. */
export function groupMenu(items: readonly MenuItem[]): { group: MenuGroup; label: string; items: MenuItem[] }[] {
  const out: { group: MenuGroup; label: string; items: MenuItem[] }[] = [];
  for (const item of items) {
    let g = out.find((x) => x.group === item.group);
    if (!g) {
      g = { group: item.group, label: MENU_GROUP_LABELS[item.group], items: [] };
      out.push(g);
    }
    g.items.push(item);
  }
  return out;
}

function normalizePath(pathname: string): string {
  const p = pathname.split(/[?#]/)[0] ?? '';
  return p.length > 1 ? p.replace(/\/+$/, '') : p;
}

/** Item de menu responsável pelo caminho (prefixo mais longo). */
export function menuItemForPath(pathname: string, items: readonly MenuItem[] = MENU): MenuItem | undefined {
  const path = normalizePath(pathname);
  let best: MenuItem | undefined;
  for (const item of items) {
    const matches = item.href === '/admin' ? path === '/admin' : path === item.href || path.startsWith(`${item.href}/`);
    if (matches && (!best || item.href.length > best.href.length)) best = item;
  }
  return best;
}

/** Decide se o perfil pode abrir o caminho do painel (caminhos desconhecidos exigem apenas ser staff). */
export function canAccessPath(role: Role | null | undefined, pathname: string): boolean {
  if (!role || !isStaff(role)) return false;
  const item = menuItemForPath(pathname);
  return item ? hasAny(role, item.anyOf) : true;
}

/** Primeira página permitida — usada quando o perfil não tem acesso ao dashboard. */
export function homePathFor(role: Role | null | undefined): string | null {
  return visibleMenu(role)[0]?.href ?? null;
}
