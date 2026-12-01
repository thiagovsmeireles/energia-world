'use client';

import type { Sanction, UserAdminView } from '@energia/contracts';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DataTable, type Column } from '../../components/DataTable';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { Modal } from '../../components/Modal';
import { Alert, AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import { hasFieldErrors, validateSanctionForm, type FieldErrors, type SanctionFormValues } from '../../lib/validators';
import { MUTE_PRESETS } from '../../lib/reports';

export function ModerationPage() {
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Sanction | null>(null);
  const sanctions = useResource(() => api.admin.sanctions(), []);
  const users = useResource<UserAdminView[] | null>(() => api.admin.users().catch(() => null), []);

  const columns: Column<Sanction>[] = [
    { key: 'nick', header: 'Usuário', sortValue: (s) => s.nickname, render: (s) => <strong>{s.nickname}</strong> },
    { key: 'type', header: 'Sanção', render: () => 'Silenciamento no chat' },
    { key: 'until', header: 'Vigente até', sortValue: (s) => s.until, render: (s) => formatDateTime(s.until) },
    { key: 'reason', header: 'Motivo', render: (s) => s.reason },
    { key: 'at', header: 'Aplicada em', sortValue: (s) => s.createdAt, render: (s) => formatDateTime(s.createdAt) },
    {
      key: 'actions',
      header: 'Ações',
      className: 'actions',
      render: (s) => (
        <button type="button" className="ew-btn ew-btn--sm" onClick={() => setRemoving(s)} aria-label={`Remover silenciamento de ${s.nickname}`}>
          Remover silenciamento
        </button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Moderação"
        description="Sanções vigentes no chat. O silenciamento é temporário e fica registrado na auditoria."
        actions={
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={15} />
            Aplicar silenciamento
          </button>
        }
      />
      <Card>
        <AsyncView state={sanctions} loadingLabel="Carregando sanções…">
          {(rows) => (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(s) => `${s.userId}-${s.createdAt}`}
              searchText={(s) => `${s.nickname} ${s.reason}`}
              searchPlaceholder="Buscar usuário ou motivo…"
              initialSort={{ key: 'until', dir: 'asc' }}
              caption="Sanções vigentes"
              emptyTitle="Nenhuma sanção vigente"
            />
          )}
        </AsyncView>
      </Card>

      {creating ? (
        <SanctionDialog
          users={users.data}
          onClose={() => setCreating(false)}
          onDone={() => {
            toast.success('Silenciamento aplicado.');
            setCreating(false);
            sanctions.reload();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        title="Remover silenciamento"
        confirmLabel="Remover silenciamento"
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          await api.admin.removeSanction(removing.userId);
          toast.success('Silenciamento removido.');
          setRemoving(null);
          sanctions.reload();
        }}
      >
        <p>
          O usuário <strong>{removing?.nickname}</strong> voltará a poder usar o chat imediatamente.
        </p>
      </ConfirmDialog>
    </>
  );
}

function SanctionDialog({ users, onClose, onDone }: { users: UserAdminView[] | null; onClose: () => void; onDone: () => void }) {
  const [v, setV] = useState<SanctionFormValues>({ userId: '', minutes: 60, reason: '' });
  const [errors, setErrors] = useState<FieldErrors<keyof SanctionFormValues>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const found = validateSanctionForm(v);
    setErrors(found);
    setError(null);
    if (hasFieldErrors(found)) return;
    setBusy(true);
    try {
      await api.admin.createSanction({ userId: v.userId.trim(), minutes: v.minutes, reason: v.reason.trim() });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="Aplicar silenciamento"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Aplicando…' : 'Aplicar silenciamento'}
          </button>
        </>
      }
    >
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {users ? (
          <Field label="Usuário" required error={errors.userId}>
            <select className="ew-select" value={v.userId} onChange={(e) => setV((s) => ({ ...s, userId: e.target.value }))} data-autofocus>
              <option value="">Selecione…</option>
              {users
                .filter((u) => u.active)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nickname} — {u.name}
                  </option>
                ))}
            </select>
          </Field>
        ) : (
          <Field label="Identificador do usuário" required error={errors.userId} hint="Seu perfil não lista usuários; copie o identificador na tela de Denúncias.">
            <input className="ew-input mono" value={v.userId} onChange={(e) => setV((s) => ({ ...s, userId: e.target.value }))} data-autofocus />
          </Field>
        )}
        <Field label="Duração" required error={errors.minutes}>
          <select className="ew-select" value={v.minutes} onChange={(e) => setV((s) => ({ ...s, minutes: Number(e.target.value) }))}>
            {MUTE_PRESETS.map((p) => (
              <option key={p.minutes} value={p.minutes}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Motivo" required error={errors.reason} hint="Mínimo de 5 caracteres, máximo de 240.">
          <textarea className="ew-textarea" rows={3} value={v.reason} onChange={(e) => setV((s) => ({ ...s, reason: e.target.value }))} />
        </Field>
      </form>
    </Modal>
  );
}
