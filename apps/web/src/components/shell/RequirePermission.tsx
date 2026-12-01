'use client';

import type { Permission } from '@energia/shared';
import type { ReactNode } from 'react';
import { homePathFor } from '../../lib/menu';
import { useAuth } from '../auth/AuthContext';
import { AccessDenied } from './AccessDenied';

/** Protege uma subpágina (ex.: criar/editar) que exige permissão além da do módulo. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can, role } = useAuth();
  if (!can(permission)) return <AccessDenied homeHref={homePathFor(role)} />;
  return <>{children}</>;
}
