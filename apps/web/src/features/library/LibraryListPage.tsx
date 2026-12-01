'use client';

import type { DocSummary } from '@energia/contracts';
import { CATEGORIES, STATUS_LABELS } from '@energia/knowledge';
import type { ContentStatus } from '@energia/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { StatusBadge } from '../../components/Badges';
import { DataTable, type Column } from '../../components/DataTable';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { DemoSeal } from '../../components/Notices';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDate, formatNumber } from '../../lib/format';
import { docCategoryLabel } from '../../lib/labels';
import { collectTags, filterDocs } from '../../lib/libraryFilter';
import { CONTENT_STATUSES } from '../../lib/workflow';

export function LibraryListPage() {
  const { can } = useAuth();
  const canEdit = can('library:edit');
  // Quem edita enxerga também os não publicados; os demais perfis só veem os publicados (a API aplica a regra).
  const state = useResource(() => api.library.docs(canEdit ? { all: '1' } : {}), [canEdit]);

  return (
    <>
      <PageHeader
        title="Biblioteca técnica"
        description="Central de conhecimento com fonte identificada, versionamento e fluxo de aprovação antes da publicação."
        actions={
          canEdit ? (
            <Link href="/admin/biblioteca/novo" className="ew-btn ew-btn--primary">
              <Icon name="plus" size={15} />
              Novo documento
            </Link>
          ) : null
        }
      />
      <AsyncView state={state} loadingLabel="Carregando documentos…">
        {(docs) => <LibraryTable docs={docs} />}
      </AsyncView>
    </>
  );
}

function LibraryTable({ docs }: { docs: DocSummary[] }) {
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [tag, setTag] = useState('');
  const tags = useMemo(() => collectTags(docs), [docs]);
  const rows = useMemo(() => filterDocs(docs, { category, status, tag }), [docs, category, status, tag]);

  const columns: Column<DocSummary>[] = [
    {
      key: 'title',
      header: 'Documento',
      sortValue: (d) => d.title,
      render: (d) => (
        <div>
          <Link href={`/admin/biblioteca/${encodeURIComponent(d.id)}`}>
            <strong>{d.title}</strong>
          </Link>
          <div className="muted small">{d.summary}</div>
          {d.demo ? <DemoSeal /> : null}
        </div>
      ),
    },
    { key: 'category', header: 'Categoria', sortValue: (d) => docCategoryLabel(d.category), render: (d) => docCategoryLabel(d.category) },
    { key: 'status', header: 'Status', sortValue: (d) => STATUS_LABELS[d.status], render: (d) => <StatusBadge status={d.status} /> },
    { key: 'version', header: 'Versão', align: 'right', sortValue: (d) => d.version, render: (d) => `v${d.version}` },
    { key: 'owner', header: 'Responsável técnico', sortValue: (d) => d.technicalOwner, render: (d) => d.technicalOwner ?? '—' },
    { key: 'review', header: 'Revisão até', sortValue: (d) => d.reviewDueAt, render: (d) => formatDate(d.reviewDueAt) },
    { key: 'attachments', header: 'Anexos', align: 'right', sortValue: (d) => d.attachmentCount, render: (d) => formatNumber(d.attachmentCount) },
    { key: 'updated', header: 'Atualizado', sortValue: (d) => d.updatedAt, render: (d) => formatDate(d.updatedAt) },
  ];

  return (
    <Card>
      <div className="filters">
        <Field label="Categoria">
          <select className="ew-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="ew-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            {CONTENT_STATUSES.map((s: ContentStatus) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tag">
          <select className="ew-select" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Todas</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(d) => d.id}
        searchText={(d) => `${d.title} ${d.summary} ${d.tags.join(' ')} ${d.source}`}
        searchPlaceholder="Buscar por título, resumo, tag ou fonte…"
        initialSort={{ key: 'updated', dir: 'desc' }}
        caption="Documentos da biblioteca técnica"
        emptyTitle="Nenhum documento encontrado"
        emptyHint="Ajuste os filtros para ver outros documentos."
      />
    </Card>
  );
}
