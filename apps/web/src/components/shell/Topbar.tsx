'use client';

import { ROLE_LABELS } from '@energia/shared';
import { usePathname } from 'next/navigation';
import { GAME_URL } from '../../lib/config';
import { menuItemForPath } from '../../lib/menu';
import { useAuth } from '../auth/AuthContext';
import { RoleBadge } from '../Badges';
import { Icon } from '../Icon';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase() || '?';
}

export function Topbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname() ?? '/admin';
  const section = menuItemForPath(pathname)?.label ?? 'Painel';

  return (
    <header className="topbar">
      <div className="topbar__title">
        Painel administrativo / <strong>{section}</strong>
      </div>
      <div className="topbar__user">
        <a className="ew-btn ew-btn--sm ew-btn--ghost" href={GAME_URL} target="_blank" rel="noopener noreferrer">
          <Icon name="play" size={14} />
          Abrir o jogo
        </a>
        <div className="topbar__who" data-testid="current-user">
          <strong>{user.name}</strong>
          <span>
            {user.email} · {ROLE_LABELS[user.role]}
          </span>
        </div>
        <RoleBadge role={user.role} />
        <span className="avatar" aria-hidden>
          {initials(user.name)}
        </span>
        <button type="button" className="ew-btn ew-btn--sm" onClick={logout}>
          <Icon name="logout" size={14} />
          Sair
        </button>
      </div>
    </header>
  );
}
