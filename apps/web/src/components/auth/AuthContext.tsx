'use client';

import type { MeResponse } from '@energia/contracts';
import { can as roleCan, type Permission, type Role, type UserPublic } from '@energia/shared';
import { createContext, useContext } from 'react';

export interface AuthValue {
  user: UserPublic;
  me: MeResponse;
  role: Role;
  /** Permissão do perfil (via can() de @energia/shared); a API também valida. */
  can: (permission: Permission) => boolean;
  logout: () => void;
}

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro do painel autenticado');
  return ctx;
}

export function buildAuthValue(me: MeResponse, logout: () => void): AuthValue {
  const role = me.user.role;
  return { user: me.user, me, role, can: (p) => roleCan(role, p), logout };
}
