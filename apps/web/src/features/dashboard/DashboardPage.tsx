'use client';

import type { DashboardView } from '@energia/contracts';
import Link from 'next/link';
import { useAuth } from '../../components/auth/AuthContext';
import { BarChart } from '../../components/BarChart';
import { Card, Kpi, PageHeader } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';

export function DashboardPage() {
  const state = useResource(() => api.admin.dashboard(), []);
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Visão geral da aprendizagem, da biblioteca técnica e da convivência na plataforma."
        actions={
          <button type="button" className="ew-btn" onClick={state.reload} disabled={state.loading}>
            Atualizar
          </button>
        }
      />
      <AsyncView state={state} loadingLabel="Carregando indicadores…">
        {(d) => <DashboardContent d={d} />}
      </AsyncView>
    </>
  );
}

function DashboardContent({ d }: { d: DashboardView }) {
  const { can } = useAuth();
  return (
    <div className="stack--lg stack">
      <div className="kpis">
        <Kpi label="Usuários cadastrados" value={formatNumber(d.totalUsers)} hint={`${formatNumber(d.activeUsers7d)} ativos nos últimos 7 dias`} />
        <Kpi label="Missões concluídas" value={formatNumber(d.missionsCompleted)} hint={`Aproveitamento médio ${formatPercent(d.avgScoreRatio)}`} accent="#2BB673" />
        <Kpi
          label="Denúncias abertas"
          value={formatNumber(d.openReports)}
          accent={d.openReports > 0 ? '#E5484D' : '#6B7A86'}
          href={can('reports:view') ? '/admin/denuncias' : undefined}
          hint={can('reports:view') ? 'Abrir fila de denúncias' : undefined}
        />
        <Kpi
          label="Conteúdo pendente de revisão"
          value={formatNumber(d.contentPendingReview)}
          accent="#E8772E"
          href={can('library:view') ? '/admin/biblioteca' : undefined}
          hint={can('library:view') ? 'Ver biblioteca' : undefined}
        />
        <Kpi
          label="Treinamentos pendentes"
          value={formatNumber(d.pendingTrainings)}
          accent="#2B7BD6"
          href={can('trainings:manage') ? '/admin/treinamentos' : undefined}
          hint={can('trainings:manage') ? 'Gerenciar treinamentos' : undefined}
        />
      </div>

      <div className="grid-2">
        <Card title="Competências" extra="aproveitamento médio">
          <BarChart
            title="Aproveitamento médio por competência"
            data={d.competencies.map((c) => ({ label: c.label, value: c.avgRatio === null ? null : Math.round(c.avgRatio * 100) }))}
            max={100}
            format={(v) => `${v}%`}
          />
          <p className="muted small">Competências sem amostra suficiente aparecem como “—”.</p>
        </Card>

        <Card title="Conteúdos mais consultados" extra="biblioteca">
          {d.topDocs.length ? (
            <BarChart title="Documentos mais consultados" data={d.topDocs.map((t) => ({ label: t.title, value: t.reads }))} color="#2B7BD6" />
          ) : (
            <p className="muted">Nenhuma consulta registrada ainda.</p>
          )}
        </Card>
      </div>

      <Card title="Dificuldades recorrentes" extra="decisões com maior taxa de erro">
        {d.recurringDifficulties.length ? (
          <div className="table-wrap">
            <table className="ew-table">
              <thead>
                <tr>
                  <th scope="col">Missão</th>
                  <th scope="col">Decisão</th>
                  <th scope="col" className="num">
                    Tentativas
                  </th>
                  <th scope="col" className="num">
                    Taxa de erro
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.recurringDifficulties.map((r) => (
                  <tr key={`${r.missionId}-${r.nodeId}`}>
                    <td>
                      {can('missions:view') ? <Link href={`/admin/missoes/${encodeURIComponent(r.missionId)}`}>{r.missionName}</Link> : r.missionName}
                    </td>
                    <td>{r.prompt}</td>
                    <td className="num">{formatNumber(r.attempts)}</td>
                    <td className="num">{formatPercent(r.errorRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Nenhuma dificuldade recorrente identificada.</p>
        )}
      </Card>
      <p className="muted small">Atualizado em {formatDateTime(d.generatedAt)}. Dados agregados; grupos pequenos são ocultados (k-anonimato).</p>
    </div>
  );
}
