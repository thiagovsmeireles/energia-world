import type { Permission, Role, UserPublic } from '@energia/shared';
import type { AppConfig } from './config';
import type { Db } from './db';
import type { UploadStore } from './services/storage';

/** Dependências compartilhadas por rotas e serviços. */
export interface AppContext {
  config: AppConfig;
  db: Db;
  storage: UploadStore;
}

/** Usuário autenticado da requisição (carregado do banco a cada requisição: papel e status sempre atuais). */
export interface AuthContext {
  user: UserPublic;
  permissions: Permission[];
}

/** Autor de uma ação (auditoria, histórico editorial). */
export interface Actor {
  id: string;
  role: Role;
  name: string;
}

export const actorOf = (a: AuthContext): Actor => ({ id: a.user.id, role: a.user.role, name: a.user.name });

export const hasPermission = (a: AuthContext, p: Permission): boolean => a.permissions.includes(p);
