'use client';

import { useState, type ReactNode } from 'react';
import { errorMessage } from '../lib/http';
import { Modal } from './Modal';

/**
 * Confirmação própria do painel (nunca window.confirm). Mantém o diálogo aberto
 * e mostra o erro caso a ação falhe.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirmar',
  tone = 'primary',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onCancel();
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      onClose={close}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={close} disabled={busy} data-autofocus>
            Cancelar
          </button>
          <button type="button" className={`ew-btn ${tone === 'danger' ? 'ew-btn--danger' : 'ew-btn--primary'}`} onClick={confirm} disabled={busy}>
            {busy ? 'Aguarde…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="stack">
        {children}
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
