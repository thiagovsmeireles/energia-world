'use client';

import { PRODUCT_VERSION } from '@energia/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { groupMenu, menuItemForPath, visibleMenu } from '../../lib/menu';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../Icon';
import { Logo } from '../Logo';

export function Sidebar() {
  const { role } = useAuth();
  const pathname = usePathname() ?? '/admin';
  const items = visibleMenu(role);
  const current = menuItemForPath(pathname, items);

  return (
    <aside className="sidebar">
      <Link href="/" className="sidebar__brand" aria-label="ENERGIA WORLD — página inicial">
        <Logo size={36} />
        <div>
          <strong>ENERGIA WORLD</strong>
          <span>Painel administrativo</span>
        </div>
      </Link>
      <nav className="sidebar__nav" aria-label="Módulos do painel">
        {groupMenu(items).map((g) => (
          <div className="sidebar__group" key={g.group}>
            <div className="sidebar__group-label">{g.label}</div>
            {g.items.map((item) => (
              <Link key={item.id} href={item.href} className="sidebar__link" aria-current={current?.id === item.id ? 'page' : undefined}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar__foot">Construtora Energia · v{PRODUCT_VERSION}</div>
    </aside>
  );
}
