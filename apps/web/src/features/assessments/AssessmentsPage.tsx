'use client';

import type { AssessmentRow } from '@energia/contracts';
import Link from 'next/link';
import { useAuth } from '../../components/auth/AuthContext';
import { DataTable, type Column } from '../../components/DataTable';
import { Card, PageHeader } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatNumber, formatPercent } from '../../lib/format';
import { missionCategoryLabel } from '../../lib/labels';

export function AssessmentsPage() {
  const { can } = useAuth();
  const state = useResource(() => api.admin.assessments(), []);

  const columns: Column<AssessmentRow>[] = [
    {
      key: 'name',
      header: 'Missão',
      sortValue: (r) => r.name,
      render: (r) => (can('missions:view') ? <Link href={`/admin/missoes/${encodeURIComponent(r.missionId)}`}>{r.name}</Link> : r.name),
    },
    { key: 'category', header: 'Categoria', sortValue: (r) => missionCategoryLabel(r.category), render: (r) => missionCategoryLabel(r.category) },
    { key: 'attempts', header: 'Tentativas', align: 'right', sortValue: (r) => r.attempts, render: (r) => formatNumber(r.attempts) },
    { key: 'successes', header: 'Sucessos', align: 'right', sortValue: (r) => r.successes, render: (r) => formatNumber(r.successes) },
    { key: 'partials', header: 'Parciais', align: 'right', sortValue: (r) => r.partials, render: (r) => formatNumber(r.partials) },
    { key: 'interruptions', header: 'Interrompidas', align: 'right', sortValue: (r) => r.interruptions, render: (r) => formatNumber(r.interruptions) },
    { key: 'avg', header: 'Aproveitamento médio', align: 'right', sortValue: (r) => r.avgScoreRatio, render: (r) => formatPercent(r.avgScoreRatio) },
    { key: 'unsafe', header: 'Decisões inseguras', align: 'right', sortValue: (r) => r.unsafeDecisionRate, render: (r) => formatPercent(r.unsafeDecisionRate) },
  ];

  return (
    <>
      <PageHeader
        title="Avaliações"
        description="Resultado agregado por missão. A pontuação depende da qualidade das decisões, nunca da velocidade."
      />
      <Card>
        <AsyncView state={state} loadingLabel="Carregando avaliações…">
          {(rows) => (
            <>
              <DataTable
                rows={rows}
                columns={columns}
                rowKey={(r) => r.missionId}
                searchText={(r) => `${r.name} ${missionCategoryLabel(r.category)}`}
                searchPlaceholder="Buscar missão…"
                initialSort={{ key: 'attempts', dir: 'desc' }}
                caption="Avaliações por missão"
                emptyTitle="Nenhuma tentativa registrada"
                emptyHint="As avaliações aparecem quando jogadores executam missões."
              />
              <p className="muted small" style={{ marginTop: 10 }}>
                Indicadores sem amostra suficiente aparecem como “—”.
              </p>
            </>
          )}
        </AsyncView>
      </Card>
    </>
  );
}
