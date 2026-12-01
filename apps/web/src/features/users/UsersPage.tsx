'use client';

import type { UserAdminView } from '@energia/contracts';
import { ROLE_LABELS, type Role, type Team } from '@energia/shared';
import { useMemo, useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { ActiveBadge, ColorBadge, RoleBadge } from '../../components/Badges';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DataTable, type Column } from '../../components/DataTable';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { Alert, AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime, formatNumber } from '../../lib/format';
import { ROLES } from '../../lib/validators';
import { UserFormDialog } from './UserFormDialog';

export function UsersPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [role, setRole] = useState<Role | ''>('');
  const [teamId, setTeamId] = useState('');
  const [editing, setEditing] = useState<UserAdminView | 'new' | null>(null);
  const [anonymizing, setAnonymizing] = useState<UserAdminView | null>(null);
  const canManage = can('users:manage');

  const teams = useResource<Team[]>(() => api.admin.teams(), []);
  const users = useResource(() => api.admin.users({ role: role || undefined, teamId: teamId || undefined }), [role, teamId]);
  const teamName = useMemo(() => new Map((teams.data ?? []).map((t) => [t.id, t.name])), [teams.data]);

  return (
    <>
      <PageHeader
        title="Usuários e colaboradores"
        description="Contas da plataforma por perfil e equipe. Dados pessoais são tratados com minimização, conforme a LGPD."
        actions={
          canManage ? (
            <button type="button" className="ew-btn ew-btn--primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={15} />
              Novo usuário
            </button>
          ) : null
        }
      />
      <Card>
        <div className="filters">
          <Field label="Perfil">
            <select className="ew-select" value={role} onChange={(e) => setRole(e.target.value as Role | '')}>
              <option value="">Todos</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Equipe">
            <select className="ew-select" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
              <option value="">Todas</option>
              {(teams.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <AsyncView state={users} loadingLabel="Carregando usuários…">
          {(rows) => {
            // Nível e XP só existem quando a API os devolve (indicators:individual).
            const showProgress = rows.some((r) => r.level !== null);
            const columns: Column<UserAdminView>[] = [
              {
                key: 'name',
                header: 'Nome',
                sortValue: (u) => u.name,
                render: (u) => (
                  <div>
                    <strong>{u.name}</strong>
                    <div className="muted small">{u.email}</div>
                  </div>
                ),
              },
              { key: 'nickname', header: 'Apelido', sortValue: (u) => u.nickname, render: (u) => u.nickname },
              { key: 'role', header: 'Perfil', sortValue: (u) => ROLE_LABELS[u.role], render: (u) => <RoleBadge role={u.role} /> },
              { key: 'team', header: 'Equipe', sortValue: (u) => (u.teamId ? (teamName.get(u.teamId) ?? u.teamId) : ''), render: (u) => (u.teamId ? (teamName.get(u.teamId) ?? u.teamId) : '—') },
              {
                key: 'status',
                header: 'Situação',
                sortValue: (u) => u.active,
                render: (u) => (
                  <span className="row">
                    <ActiveBadge active={u.active} />
                    {u.muted ? <ColorBadge color="#E8772E">Silenciado</ColorBadge> : null}
                  </span>
                ),
              },
              ...(showProgress
                ? ([
                    { key: 'level', header: 'Nível', align: 'right', sortValue: (u) => u.level, render: (u) => formatNumber(u.level) },
                    { key: 'xp', header: 'XP', align: 'right', sortValue: (u) => u.xp, render: (u) => formatNumber(u.xp) },
                  ] satisfies Column<UserAdminView>[])
                : []),
              { key: 'seen', header: 'Último acesso', sortValue: (u) => u.lastSeenAt, render: (u) => formatDateTime(u.lastSeenAt) },
              ...(canManage
                ? ([
                    {
                      key: 'actions',
                      header: 'Ações',
                      className: 'actions',
                      render: (u) => (
                        <span className="row" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="ew-btn ew-btn--sm" onClick={() => setEditing(u)} aria-label={`Editar ${u.name}`}>
                            <Icon name="edit" size={14} />
                            Editar
                          </button>
                          <button type="button" className="ew-btn ew-btn--sm ew-btn--danger" onClick={() => setAnonymizing(u)} aria-label={`Anonimizar ${u.name}`}>
                            Anonimizar
                          </button>
                        </span>
                      ),
                    },
                  ] satisfies Column<UserAdminView>[])
                : []),
            ];
            return (
              <DataTable
                rows={rows}
                columns={columns}
                rowKey={(u) => u.id}
                searchText={(u) => `${u.name} ${u.email} ${u.nickname}`}
                searchPlaceholder="Buscar por nome, e-mail ou apelido…"
                initialSort={{ key: 'name', dir: 'asc' }}
                caption="Usuários da plataforma"
                emptyTitle="Nenhum usuário encontrado"
              />
            );
          }}
        </AsyncView>
      </Card>

      {editing ? (
        <UserFormDialog
          user={editing === 'new' ? null : editing}
          teams={teams.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(editing === 'new' ? 'Usuário criado.' : 'Usuário atualizado.');
            setEditing(null);
            users.reload();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={anonymizing !== null}
        title="Anonimizar dados pessoais"
        tone="danger"
        confirmLabel="Anonimizar definitivamente"
        onCancel={() => setAnonymizing(null)}
        onConfirm={async () => {
          if (!anonymizing) return;
          await api.admin.anonymizeUser(anonymizing.id);
          toast.success('Dados pessoais anonimizados. Os agregados de desempenho foram mantidos.');
          setAnonymizing(null);
          users.reload();
        }}
      >
        <p>
          Você vai anonimizar a conta de <strong>{anonymizing?.name}</strong>.
        </p>
        <Alert tone="warning">
          Nome, e-mail e apelido serão removidos de forma <strong>irreversível</strong> e a conta será desativada (LGPD, direito à eliminação/anonimização). Dados agregados de
          desempenho, sem identificação, são mantidos para fins estatísticos. A ação é registrada na auditoria.
        </Alert>
      </ConfirmDialog>
    </>
  );
}
