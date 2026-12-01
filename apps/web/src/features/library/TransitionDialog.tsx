'use client';

import { STATUS_LABELS, type KnowledgeDoc } from '@energia/knowledge';
import type { ContentStatus } from '@energia/shared';
import { useState } from 'react';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/States';
import { api } from '../../lib/api';
import { fromDateInput, toDateInput } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import { toTransitionRequest, validateTransition, type TransitionErrors, type TransitionFormValues } from '../../lib/transition';
import { transitionLabel } from '../../lib/workflow';

const YEAR_MS = 365 * 24 * 3600 * 1000;

/** Diálogo de transição de status do documento (aprovação exige responsável técnico e data de revisão). */
export function TransitionDialog({
  doc,
  to,
  onClose,
  onDone,
}: {
  doc: KnowledgeDoc;
  to: ContentStatus;
  onClose: () => void;
  onDone: (doc: KnowledgeDoc) => void;
}) {
  const [values, setValues] = useState<TransitionFormValues>({
    note: '',
    technicalOwner: doc.technicalOwner ?? '',
    reviewDue: toDateInput(doc.reviewDueAt ?? new Date(Date.now() + YEAR_MS).toISOString()),
  });
  const [errors, setErrors] = useState<TransitionErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = transitionLabel(doc.status, to);

  const submit = async () => {
    const found = validateTransition(to, values);
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      onDone(await api.library.transition(doc.id, toTransitionRequest(to, values)));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={label}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={submit} disabled={busy}>
            {busy ? 'Aguarde…' : label}
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        noValidate
      >
        <p>
          <strong>{doc.title}</strong> — {STATUS_LABELS[doc.status]} → <strong>{STATUS_LABELS[to]}</strong>
        </p>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {to === 'APROVADO' ? (
          <>
            <Field label="Responsável técnico" required error={errors.technicalOwner} hint="Profissional competente que responde pelo conteúdo.">
              <input className="ew-input" value={values.technicalOwner} onChange={(e) => setValues((s) => ({ ...s, technicalOwner: e.target.value }))} data-autofocus />
            </Field>
            <Field label="Próxima revisão em" required error={errors.reviewDue}>
              <input className="ew-input" type="date" value={values.reviewDue} onChange={(e) => setValues((s) => ({ ...s, reviewDue: e.target.value }))} />
            </Field>
          </>
        ) : null}
        <Field label={to === 'RASCUNHO' ? 'Motivo' : 'Observação (opcional)'} required={to === 'RASCUNHO'} error={errors.note}>
          <textarea className="ew-textarea" rows={3} value={values.note} onChange={(e) => setValues((s) => ({ ...s, note: e.target.value }))} />
        </Field>
      </form>
    </Modal>
  );
}
