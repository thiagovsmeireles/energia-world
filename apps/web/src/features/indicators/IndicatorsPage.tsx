'use client';

import { MIN_GROUP_SIZE, type IndicatorsView } from '@energia/contracts';
import { useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { BarChart } from '../../components/BarChart';
import { DataTable, type Column } from '../../components/DataTable';
import { Card, Kpi, PageHeader, Tabs } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';
import { IndividualTab } from './IndividualTab';

type TabKey = 'agregados' | 'individual';

export function IndicatorsPage() {
  const { can } = useAuth();
  const [tab, setTab] = useState<TabKey>('agregados');
  const canIndividual = can('indicators:individual');
  const state = useResource(() => api.admin.indicators(), []);

  return (
    <>
      <PageHeader title="Indicadores" description="Acompanhamento da aprendizagem. Dados agregados por padrão; grupos pequenos são ocultados para proteger a identificação." />
      {canIndividual ? (
        <Tabs
          label="Visão dos indicadores"
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'agregados', label: 'Agregados' },
            { key: 'individual', label: 'Individual' },
          ]}
        />
      ) : null}
      {tab === 'agregados' || !canIndividual ? (
        <AsyncView state={state} loadingLabel="Carregando indicadores…">
          {(d) => <Aggregates d={d} />}
        </AsyncView>
      ) : (
        <IndividualTab />
      )}
    </>
  );
}

function Aggregates({ d }: { d: IndicatorsView }) {
  const teamColumns: Column<IndicatorsView['byTeam'][number]>[] = [
    { key: 'team', header: 'Equipe', sortValue: (t) => t.teamName, render: (t) => t.teamName },
    { key: 'members', header: 'Membros', align: 'right', sortValue: (t) => t.members, render: (t) => formatNumber(t.members) },
    { key: 'level', header: 'Nível médio', align: 'right', sortValue: (t) => t.avgLevel, render: (t) => formatNumber(t.avgLevel, 1) },
    { key: 'missions', header: 'Missões concluídas', align: 'right', sortValue: (t) => t.missionsCompleted, render: (t) => formatNumber(t.missionsCompleted) },
  ];
  return (
    <div className="stack stack--lg">
      <div className="kpis">
        <Kpi label="Ativos em 1 dia" value={formatNumber(d.activeUsers.d1)} />
        <Kpi label="Ativos em 7 dias" value={formatNumber(d.activeUsers.d7)} />
        <Kpi label="Ativos em 30 dias" value={formatNumber(d.activeUsers.d30)} />
        <Kpi label="Missões concluídas" value={formatNumber(d.missionsCompleted)} accent="#2BB673" hint={`Aproveitamento médio ${formatPercent(d.avgScoreRatio)}`} />
        <Kpi label="Treinamentos pendentes" value={formatNumber(d.pendingTrainings)} accent="#2B7BD6" />
      </div>
      <div className="grid-2">
        <Card title="Conclusão por missão" extra="concluídas / tentativas">
          <BarChart
            title="Conclusões por missão"
            data={d.completionByMission.map((m) => ({ label: m.name, value: m.attempts ? Math.round((m.completions / m.attempts) * 100) : null }))}
            max={100}
            format={(v) => `${v}%`}
            color="#2BB673"
          />
        </Card>
        <Card title="Competências" extra="aproveitamento médio">
          <BarChart
            title="Aproveitamento médio por competência"
            data={d.competencies.map((c) => ({ label: c.label, value: c.avgRatio === null ? null : Math.round(c.avgRatio * 100) }))}
            max={100}
            format={(v) => `${v}%`}
          />
        </Card>
      </div>
      <div className="grid-2">
        <Card title="Conteúdos mais consultados">
          {d.topDocs.length ? <BarChart title="Documentos mais consultados" data={d.topDocs.map((t) => ({ label: t.title, value: t.reads }))} color="#2B7BD6" /> : <p className="muted">Sem consultas registradas.</p>}
        </Card>
        <Card title="Por equipe" extra={`somente equipes com ${MIN_GROUP_SIZE} ou mais membros`}>
          <DataTable rows={d.byTeam} columns={teamColumns} rowKey={(t) => t.teamId} caption="Indicadores por equipe" emptyTitle="Nenhuma equipe exibível" emptyHint="Equipes pequenas são ocultadas (k-anonimato)." pageSize={10} />
        </Card>
      </div>
      <Card title="Dificuldades recorrentes">
        {d.recurringDifficulties.length ? (
          <ul className="timeline">
            {d.recurringDifficulties.map((r) => (
              <li key={`${r.missionId}-${r.nodeId}`}>
                <strong>{r.missionName}</strong> — {r.prompt}
                <div className="muted small">
                  {formatNumber(r.attempts)} tentativas · taxa de erro {formatPercent(r.errorRate)}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nenhuma dificuldade recorrente.</p>
        )}
      </Card>
      <p className="muted small">Atualizado em {formatDateTime(d.generatedAt)}.</p>
    </div>
  );
}
