'use client';

import type { DocumentFileRow } from '@energia/contracts';
import Link from 'next/link';
import { useState } from 'react';
import { DataTable, type Column } from '../../components/DataTable';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatBytes, formatDateTime } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import { downloadAttachment } from '../library/AttachmentsPanel';

export function DocumentsPage() {
  const toast = useToast();
  const state = useResource(() => api.admin.documents(), []);
  const [busyId, setBusyId] = useState<string | null>(null);

  const download = async (row: DocumentFileRow) => {
    setBusyId(row.fileId);
    try {
      await downloadAttachment({ id: row.fileId, url: '', filename: row.filename, kind: row.kind, sizeBytes: row.sizeBytes });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const columns: Column<DocumentFileRow>[] = [
    { key: 'filename', header: 'Arquivo', sortValue: (r) => r.filename, render: (r) => <strong>{r.filename}</strong> },
    {
      key: 'doc',
      header: 'Documento da biblioteca',
      sortValue: (r) => r.docTitle,
      render: (r) => <Link href={`/admin/biblioteca/${encodeURIComponent(r.docId)}`}>{r.docTitle}</Link>,
    },
    { key: 'kind', header: 'Tipo', sortValue: (r) => r.kind, render: (r) => (r.kind === 'pdf' ? 'PDF' : 'Imagem') },
    { key: 'size', header: 'Tamanho', align: 'right', sortValue: (r) => r.sizeBytes, render: (r) => formatBytes(r.sizeBytes) },
    { key: 'at', header: 'Enviado em', sortValue: (r) => r.uploadedAt, render: (r) => formatDateTime(r.uploadedAt) },
    {
      key: 'actions',
      header: 'Ações',
      className: 'actions',
      render: (r) => (
        <button type="button" className="ew-btn ew-btn--sm" disabled={busyId === r.fileId} onClick={() => void download(r)}>
          <Icon name="download" size={14} />
          {busyId === r.fileId ? 'Baixando…' : 'Baixar'}
        </button>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Documentos" description="Todos os arquivos enviados à biblioteca técnica. Para enviar ou remover, abra o documento correspondente." />
      <Card>
        <AsyncView state={state} loadingLabel="Carregando arquivos…">
          {(rows) => (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(r) => r.fileId}
              searchText={(r) => `${r.filename} ${r.docTitle}`}
              searchPlaceholder="Buscar arquivo ou documento…"
              initialSort={{ key: 'at', dir: 'desc' }}
              caption="Arquivos da biblioteca"
              emptyTitle="Nenhum arquivo enviado"
              emptyHint="Os anexos aparecem aqui quando enviados em um documento da biblioteca."
            />
          )}
        </AsyncView>
      </Card>
    </>
  );
}
