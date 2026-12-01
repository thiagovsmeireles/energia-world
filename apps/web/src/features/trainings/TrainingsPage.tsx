'use client';

import type { Training } from '@energia/contracts';
import { useMemo, useState } from 'react';
import { ActiveBadge } from '../../components/Badges';
import { DataTable, type Column } from '../../components/DataTable';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { Alert, AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import { TrainingFormDialog, type TrainingOptions } from './TrainingFormDialog';

export function TrainingsPage() {
  const toast = useToast();
  const [editing, setEditing] = useState<Training | 'new' | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  const trainings = useResource(() => api.admin.trainings(), []);
  const options = useResource<TrainingOptions>(async () => {
    const [missions, docs, teams] = await Promise.all([api.admin.missions(), api.library.docs().catch(() => []), api.admin.teams()]);
    return { missions: missions.map((m) => ({ id: m.id, name: m.name })), docs: docs.map((d) => ({ id: d.id, title: d.title })), teams };
  }, []);

  const teamName = useMemo(() => new Map((options.data?.teams ?? []).map((t) => [t.id, t.name])), [options.data]);
  const missionName = useMemo(() => new Map((options.data?.missions ?? []).map((m) => [m.id, m.name])), [options.data]);

  const setActive = async (t: Training, active: boolean) => {
    setToggling(t.id);
    try {
      await api.admin.updateTraining(t.id, { active });
      toast.success(active ? 'Treinamento reativado.' : 'Treinamento desativado.');
      trainings.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setToggling(null);
    }
  };

  const columns: Column<Training>[] = [
    {
      key: 'title',
      header: 'Treinamento',
      sortValue: (t) => t.title,
      render: (t) => (
        <div>
          <strong>{t.title}</strong>
          {t.description ? <div className="muted small">{t.description}</div> : null}
        </div>
      ),
    },
    { key: 'missions', header: 'Missões', render: (t) => (t.missionIds.length ? t.missionIds.map((id) => missionName.get(id) ?? id).join(', ') : '—') },
    { key: 'docs', header: 'Documentos', align: 'right', sortValue: (t) => t.docIds.length, render: (t) => t.docIds.length },
    { key: 'teams', header: 'Equipes', render: (t) => (t.teamIds.length ? t.teamIds.map((id) => teamName.get(id) ?? id).join(', ') : '—') },
    { key: 'due', header: 'Prazo', sortValue: (t) => t.dueAt, render: (t) => formatDate(t.dueAt) },
    { key: 'active', header: 'Situação', sortValue: (t) => t.active, render: (t) => <ActiveBadge active={t.active} /> },
    {
      key: 'actions',
      header: 'Ações',
      className: 'actions',
      render: (t) => (
        <span className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="ew-btn ew-btn--sm" onClick={() => setEditing(t)} aria-label={`Editar ${t.title}`}>
            <Icon name="edit" size={14} />
            Editar
          </button>
          <button type="button" className="ew-btn ew-btn--sm" disabled={toggling === t.id} onClick={() => void setActive(t, !t.active)}>
            {t.active ? 'Desativar' : 'Reativar'}
          </button>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Treinamentos"
        description="Conjuntos de missões e documentos atribuídos a equipes, com prazo e acompanhamento."
        actions={
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => setEditing('new')} disabled={!options.data}>
            <Icon name="plus" size={15} />
            Novo treinamento
          </button>
        }
      />
      {options.error ? <Alert tone="warning">Não foi possível carregar missões, documentos e equipes para o formulário: {options.error}</Alert> : null}
      <Card>
        <AsyncView state={trainings} loadingLabel="Carregando treinamentos…">
          {(rows) => (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(t) => t.id}
              searchText={(t) => `${t.title} ${t.description}`}
              searchPlaceholder="Buscar treinamento…"
              initialSort={{ key: 'due', dir: 'asc' }}
              caption="Treinamentos"
              emptyTitle="Nenhum treinamento cadastrado"
            />
          )}
        </AsyncView>
      </Card>
      {editing && options.data ? (
        <TrainingFormDialog
          training={editing === 'new' ? null : editing}
          options={options.data}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(editing === 'new' ? 'Treinamento criado.' : 'Treinamento atualizado.');
            setEditing(null);
            trainings.reload();
          }}
        />
      ) : null}
    </>
  );
}
