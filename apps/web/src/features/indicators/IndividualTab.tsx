'use client';

import type { UserIndicatorRow } from '@energia/contracts';
import { COMPETENCIES } from '@energia/shared';
import { DataTable, type Column } from '../../components/DataTable';
import { Card } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';
import { IndividualAccessNotice } from './IndividualAccessNotice';

/**
 * Indicadores individuais (indicators:individual). A requisição só é feita quando esta aba é aberta,
 * porque cada acesso é registrado em auditoria pela API.
 */
export function IndividualTab() {
  const state = useResource(() => api.admin.indicatorsUsers(), []);
  const columns: Column<UserIndicatorRow>[] = [
    {
      key: 'name',
      header: 'Colaborador',
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <strong>{r.name}</strong>
          <div className="muted small">{r.nickname}</div>
        </div>
      ),
    },
    { key: 'level', header: 'Nível', align: 'right', sortValue: (r) => r.level, render: (r) => formatNumber(r.level) },
    { key: 'xp', header: 'XP', align: 'right', sortValue: (r) => r.xp, render: (r) => formatNumber(r.xp) },
    { key: 'missions', header: 'Missões', align: 'right', sortValue: (r) => r.missionsCompleted, render: (r) => formatNumber(r.missionsCompleted) },
    ...COMPETENCIES.map(
      (c): Column<UserIndicatorRow> => ({
        key: `c-${c.id}`,
        header: c.label,
        align: 'right',
        sortValue: (r) => r.competencies[c.id],
        render: (r) => formatPercent(r.competencies[c.id]),
      }),
    ),
    { key: 'seen', header: 'Último acesso', sortValue: (r) => r.lastSeenAt, render: (r) => formatDateTime(r.lastSeenAt) },
  ];
  return (
    <Card>
      <IndividualAccessNotice />
      <AsyncView state={state} loadingLabel="Carregando indicadores individuais…">
        {(rows) => (
          <DataTable
            rows={rows}
            columns={columns}
            rowKey={(r) => r.userId}
            searchText={(r) => `${r.name} ${r.nickname}`}
            searchPlaceholder="Buscar colaborador…"
            initialSort={{ key: 'name', dir: 'asc' }}
            caption="Indicadores individuais"
            emptyTitle="Nenhum colaborador com dados"
          />
        )}
      </AsyncView>
    </Card>
  );
}
