'use client';

import type { KnowledgeDoc } from '@energia/knowledge';
import type { ContentStatus } from '@energia/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { StatusBadge } from '../../components/Badges';
import { Icon } from '../../components/Icon';
import { Card, PageHeader, Tabs } from '../../components/Layout';
import { DemoSeal } from '../../components/Notices';
import { AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import { docCategoryLabel } from '../../lib/labels';
import { STATUS_LABELS } from '@energia/knowledge';
import { allowedDocTransitions, transitionLabel } from '../../lib/workflow';
import { AttachmentsPanel } from './AttachmentsPanel';
import { TransitionDialog } from './TransitionDialog';

type TabKey = 'conteudo' | 'versoes' | 'historico' | 'anexos';

export function DocDetailPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params?.id ?? '');
  const state = useResource(() => api.library.doc(id), [id]);
  return (
    <AsyncView state={state} loadingLabel="Carregando documento…">
      {(doc) => <DocDetail doc={doc} onChange={(d) => state.setData(d)} />}
    </AsyncView>
  );
}

function DocDetail({ doc, onChange }: { doc: KnowledgeDoc; onChange: (doc: KnowledgeDoc) => void }) {
  const { can, role } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<TabKey>('conteudo');
  const [target, setTarget] = useState<ContentStatus | null>(null);
  const canEdit = can('library:edit');
  const transitions = allowedDocTransitions(doc.status, role);

  return (
    <>
      <PageHeader
        title={doc.title}
        description={
          <span className="row">
            <StatusBadge status={doc.status} />
            <span>v{doc.version}</span>
            <span>· {docCategoryLabel(doc.category)}</span>
            {doc.demo ? <DemoSeal /> : null}
          </span>
        }
        actions={
          <>
            <Link href="/admin/biblioteca" className="ew-btn">
              Voltar
            </Link>
            {canEdit ? (
              <Link href={`/admin/biblioteca/${encodeURIComponent(doc.id)}/editar`} className="ew-btn">
                <Icon name="edit" size={15} />
                Editar
              </Link>
            ) : null}
            {transitions.map((to) => (
              <button key={to} type="button" className={`ew-btn ${to === 'RASCUNHO' ? '' : 'ew-btn--primary'}`} onClick={() => setTarget(to)}>
                {transitionLabel(doc.status, to)}
              </button>
            ))}
          </>
        }
      />

      <Card>
        <dl className="dl">
          <dt>Resumo</dt>
          <dd>{doc.summary}</dd>
          <dt>Fonte / procedência</dt>
          <dd data-testid="doc-source">{doc.source}</dd>
          <dt>Responsável técnico</dt>
          <dd>{doc.technicalOwner ?? '—'}</dd>
          <dt>Aprovado em</dt>
          <dd>{formatDate(doc.approvedAt)}</dd>
          <dt>Revisão até</dt>
          <dd>{formatDate(doc.reviewDueAt)}</dd>
          <dt>Tags</dt>
          <dd>{doc.tags.length ? doc.tags.map((t) => <span key={t} className="chip">{t}</span>) : '—'}</dd>
        </dl>
      </Card>

      <div style={{ marginTop: 16 }}>
        <Tabs
          label="Seções do documento"
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'conteudo', label: 'Conteúdo' },
            { key: 'versoes', label: 'Versões', count: doc.versions.length },
            { key: 'historico', label: 'Histórico de status', count: doc.history.length },
            { key: 'anexos', label: 'Anexos', count: doc.attachments.length },
          ]}
        />
        {tab === 'conteudo' ? (
          <Card>
            <div className="pre" data-testid="doc-body">
              {doc.body}
            </div>
          </Card>
        ) : null}
        {tab === 'versoes' ? (
          <Card>
            {doc.versions.length ? (
              <ul className="timeline">
                {[...doc.versions].reverse().map((v) => (
                  <li key={v.version}>
                    <details>
                      <summary>
                        <strong>v{v.version}</strong> — {v.title} · {formatDateTime(v.changedAt)} · {v.changedBy}
                        {v.note ? <span className="muted"> · {v.note}</span> : null}
                      </summary>
                      <p className="muted small" style={{ margin: '8px 0' }}>
                        {v.summary}
                      </p>
                      <div className="pre">{v.body}</div>
                    </details>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Sem versões anteriores registradas.</p>
            )}
          </Card>
        ) : null}
        {tab === 'historico' ? (
          <Card>
            {doc.history.length ? (
              <ul className="timeline">
                {[...doc.history].reverse().map((h, i) => (
                  <li key={`${h.at}-${i}`}>
                    <strong>
                      {h.from ? STATUS_LABELS[h.from] : 'Criado'} → {STATUS_LABELS[h.to]}
                    </strong>{' '}
                    · {formatDateTime(h.at)} · {h.by}
                    {h.note ? <div className="muted">{h.note}</div> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nenhuma mudança de status registrada.</p>
            )}
          </Card>
        ) : null}
        {tab === 'anexos' ? (
          <Card>
            <AttachmentsPanel doc={doc} canEdit={canEdit} onChange={onChange} />
          </Card>
        ) : null}
      </div>

      {target ? (
        <TransitionDialog
          doc={doc}
          to={target}
          onClose={() => setTarget(null)}
          onDone={(updated) => {
            onChange(updated);
            setTarget(null);
            toast.success(`Status atualizado para “${STATUS_LABELS[updated.status]}”.`);
          }}
        />
      ) : null}
    </>
  );
}
