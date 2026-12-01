'use client';

import type { Mission } from '@energia/missions';
import { STATUS_LABELS } from '@energia/knowledge';
import type { ContentStatus } from '@energia/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { StatusBadge } from '../../components/Badges';
import { DataTable, type Column } from '../../components/DataTable';
import { Icon } from '../../components/Icon';
import { Card, PageHeader, Tabs } from '../../components/Layout';
import { DemoSeal } from '../../components/Notices';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import { DIFFICULTY_LABELS, missionCategoryLabel, REGION_LABELS } from '../../lib/labels';
import { CONTENT_STATUSES } from '../../lib/workflow';

type Filter = 'todas' | ContentStatus;

export function countByStatus(missions: readonly Mission[]): Record<Filter, number> {
  const out: Record<string, number> = { todas: missions.length };
  for (const s of CONTENT_STATUSES) out[s] = missions.filter((m) => m.status === s).length;
  return out as Record<Filter, number>;
}

export function MissionListPage() {
  const { can } = useAuth();
  const state = useResource(() => api.admin.missions(), []);
  return (
    <>
      <PageHeader
        title="Missões"
        description="Catálogo de missões por status de publicação. Abra uma missão para editar nós, decisões e pré-visualizar o fluxo."
        actions={
          can('missions:edit') ? (
            <Link href="/admin/missoes/nova" className="ew-btn ew-btn--primary">
              <Icon name="plus" size={15} />
              Nova missão
            </Link>
          ) : null
        }
      />
      <AsyncView state={state} loadingLabel="Carregando missões…">
        {(missions) => <MissionTable missions={missions} />}
      </AsyncView>
    </>
  );
}

function MissionTable({ missions }: { missions: Mission[] }) {
  const [filter, setFilter] = useState<Filter>('todas');
  const counts = useMemo(() => countByStatus(missions), [missions]);
  const rows = useMemo(() => (filter === 'todas' ? missions : missions.filter((m) => m.status === filter)), [missions, filter]);

  const columns: Column<Mission>[] = [
    {
      key: 'name',
      header: 'Missão',
      sortValue: (m) => m.name,
      render: (m) => (
        <div>
          <Link href={`/admin/missoes/${encodeURIComponent(m.id)}`}>
            <strong>{m.name}</strong>
          </Link>
          <div className="muted small mono">{m.id}</div>
          {m.demo ? <DemoSeal /> : null}
        </div>
      ),
    },
    { key: 'category', header: 'Categoria', sortValue: (m) => missionCategoryLabel(m.category), render: (m) => missionCategoryLabel(m.category) },
    { key: 'difficulty', header: 'Dificuldade', sortValue: (m) => m.difficulty, render: (m) => DIFFICULTY_LABELS[m.difficulty] },
    { key: 'region', header: 'Região', sortValue: (m) => REGION_LABELS[m.region], render: (m) => REGION_LABELS[m.region] },
    { key: 'xp', header: 'XP', align: 'right', sortValue: (m) => m.xp, render: (m) => formatNumber(m.xp) },
    { key: 'nodes', header: 'Nós', align: 'right', sortValue: (m) => Object.keys(m.nodes).length, render: (m) => Object.keys(m.nodes).length },
    { key: 'status', header: 'Status', sortValue: (m) => STATUS_LABELS[m.status], render: (m) => <StatusBadge status={m.status} /> },
  ];

  return (
    <Card>
      <Tabs
        label="Filtrar missões por status"
        active={filter}
        onChange={setFilter}
        tabs={[
          { key: 'todas', label: 'Todas', count: counts.todas },
          ...CONTENT_STATUSES.map((s) => ({ key: s as Filter, label: STATUS_LABELS[s], count: counts[s] })),
        ]}
      />
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(m) => m.id}
        searchText={(m) => `${m.name} ${m.id} ${m.description} ${missionCategoryLabel(m.category)}`}
        searchPlaceholder="Buscar missão…"
        initialSort={{ key: 'name', dir: 'asc' }}
        caption="Missões"
        emptyTitle="Nenhuma missão neste filtro"
      />
    </Card>
  );
}
