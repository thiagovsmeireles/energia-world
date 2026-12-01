'use client';

import type { Report } from '@energia/shared';
import { useMemo, useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { ColorBadge } from '../../components/Badges';
import { DataTable, type Column } from '../../components/DataTable';
import { Card, PageHeader, Tabs } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { REPORT_STATUS_COLORS, REPORT_STATUS_LABELS } from '../../lib/labels';
import { ResolveDialog } from './ResolveDialog';

type Filter = 'todas' | Report['status'];
const FILTERS: Report['status'][] = ['ABERTA', 'EM_ANALISE', 'PROCEDENTE', 'IMPROCEDENTE'];

export function ReportsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canAct = can('moderation:act');
  const [filter, setFilter] = useState<Filter>('ABERTA');
  const [resolving, setResolving] = useState<Report | null>(null);
  const reports = useResource(() => api.admin.reports(), []);
  // Nomes dos envolvidos só estão disponíveis para perfis com users:view; senão mostramos o identificador curto.
  const users = useResource(() => api.admin.users().catch(() => null), []);
  const nick = useMemo(() => new Map((users.data ?? []).map((u) => [u.id, u.nickname])), [users.data]);
  const label = (id: string) => nick.get(id) ?? id;

  const columns: Column<Report>[] = [
    { key: 'at', header: 'Quando', sortValue: (r) => r.at, render: (r) => formatDateTime(r.at) },
    { key: 'target', header: 'Denunciado', sortValue: (r) => label(r.targetId), render: (r) => <strong>{label(r.targetId)}</strong> },
    { key: 'reporter', header: 'Denunciante', sortValue: (r) => label(r.reporterId), render: (r) => label(r.reporterId) },
    {
      key: 'reason',
      header: 'Motivo',
      render: (r) => (
        <div>
          {r.reason}
          {r.messageExcerpt ? <div className="pre" style={{ marginTop: 6 }}>{r.messageExcerpt}</div> : null}
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortValue: (r) => REPORT_STATUS_LABELS[r.status], render: (r) => <ColorBadge color={REPORT_STATUS_COLORS[r.status]}>{REPORT_STATUS_LABELS[r.status]}</ColorBadge> },
    ...(canAct
      ? ([
          {
            key: 'actions',
            header: 'Ações',
            className: 'actions',
            render: (r) =>
              r.status === 'ABERTA' || r.status === 'EM_ANALISE' ? (
                <button type="button" className="ew-btn ew-btn--sm ew-btn--primary" onClick={() => setResolving(r)} aria-label={`Resolver denúncia contra ${label(r.targetId)}`}>
                  Resolver
                </button>
              ) : null,
          },
        ] satisfies Column<Report>[])
      : []),
  ];

  return (
    <>
      <PageHeader title="Denúncias" description="Denúncias de convivência feitas por jogadores ou capturadas automaticamente pelo servidor do chat. Os chats não são armazenados: só o trecho denunciado." />
      <Card>
        <AsyncView state={reports} loadingLabel="Carregando denúncias…">
          {(all) => {
            const counts = (s: Filter) => (s === 'todas' ? all.length : all.filter((r) => r.status === s).length);
            const rows = filter === 'todas' ? all : all.filter((r) => r.status === filter);
            return (
              <>
                <Tabs
                  label="Filtrar denúncias por status"
                  active={filter}
                  onChange={setFilter}
                  tabs={[
                    ...FILTERS.map((s) => ({ key: s as Filter, label: REPORT_STATUS_LABELS[s], count: counts(s) })),
                    { key: 'todas', label: 'Todas', count: counts('todas') },
                  ]}
                />
                <DataTable
                  rows={rows}
                  columns={columns}
                  rowKey={(r) => r.id}
                  searchText={(r) => `${label(r.targetId)} ${label(r.reporterId)} ${r.reason}`}
                  searchPlaceholder="Buscar denúncia…"
                  initialSort={{ key: 'at', dir: 'desc' }}
                  caption="Denúncias"
                  emptyTitle="Nenhuma denúncia neste filtro"
                />
              </>
            );
          }}
        </AsyncView>
      </Card>
      {resolving ? (
        <ResolveDialog
          report={resolving}
          targetLabel={label(resolving.targetId)}
          onClose={() => setResolving(null)}
          onDone={() => {
            toast.success('Decisão registrada.');
            setResolving(null);
            reports.reload();
          }}
        />
      ) : null}
    </>
  );
}
