'use client';

import type { AuditEntry } from '@energia/shared';
import { ROLE_LABELS } from '@energia/shared';
import { useEffect, useState } from 'react';
import { DataTable, type Column } from '../../components/DataTable';
import { Field } from '../../components/Field';
import { Card, PageHeader } from '../../components/Layout';
import { AsyncView } from '../../components/States';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

const LIMITS = [100, 200, 500, 1000];

/** Atraso para só consultar a API depois que o usuário parar de digitar. */
function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function detailsText(d: AuditEntry['details']): string {
  if (!d) return '—';
  try {
    return JSON.stringify(d);
  } catch {
    return '—';
  }
}

export function AuditPage() {
  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');
  const [limit, setLimit] = useState(200);
  const dAction = useDebounced(action.trim());
  const dActor = useDebounced(actorId.trim());
  const state = useResource(() => api.admin.audit({ action: dAction || undefined, actorId: dActor || undefined, limit }), [dAction, dActor, limit]);

  const columns: Column<AuditEntry>[] = [
    { key: 'at', header: 'Quando', sortValue: (a) => a.at, render: (a) => formatDateTime(a.at) },
    { key: 'action', header: 'Ação', sortValue: (a) => a.action, render: (a) => <span className="mono">{a.action}</span> },
    { key: 'actor', header: 'Autor', sortValue: (a) => a.actorId, render: (a) => (
      <div>
        <span className="mono small">{a.actorId}</span>
        <div className="muted small">{ROLE_LABELS[a.actorRole]}</div>
      </div>
    ) },
    { key: 'target', header: 'Alvo', sortValue: (a) => a.target, render: (a) => <span className="mono small">{a.target}</span> },
    { key: 'details', header: 'Detalhes', render: (a) => <span className="mono small">{detailsText(a.details)}</span> },
  ];

  return (
    <>
      <PageHeader title="Auditoria" description="Registro de ações sensíveis (quem fez o quê e quando). Os registros são retidos conforme as configurações de retenção." />
      <Card>
        <div className="filters">
          <Field label="Ação" hint="Ex.: library.transition">
            <input className="ew-input" value={action} onChange={(e) => setAction(e.target.value)} />
          </Field>
          <Field label="Identificador do autor">
            <input className="ew-input" value={actorId} onChange={(e) => setActorId(e.target.value)} />
          </Field>
          <Field label="Máximo de registros">
            <select className="ew-select" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
              {LIMITS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <AsyncView state={state} loadingLabel="Carregando auditoria…">
          {(rows) => (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(a) => a.id}
              searchText={(a) => `${a.action} ${a.actorId} ${a.target} ${detailsText(a.details)}`}
              searchPlaceholder="Buscar nos registros carregados…"
              initialSort={{ key: 'at', dir: 'desc' }}
              caption="Registros de auditoria"
              emptyTitle="Nenhum registro encontrado"
              pageSize={25}
            />
          )}
        </AsyncView>
      </Card>
    </>
  );
}
