'use client';

import type { Report } from '@energia/shared';
import { useState } from 'react';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/States';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/http';
import { REPORT_STATUS_LABELS } from '../../lib/labels';
import { buildResolveRequest, MUTE_PRESETS, type ResolveStatus } from '../../lib/reports';
import { validateMuteMinutes } from '../../lib/validators';

const STATUSES: ResolveStatus[] = ['EM_ANALISE', 'PROCEDENTE', 'IMPROCEDENTE'];

/** Resolver denúncia: status, nota e silenciamento opcional do denunciado. */
export function ResolveDialog({ report, targetLabel, onClose, onDone }: { report: Report; targetLabel: string; onClose: () => void; onDone: () => void }) {
  const [status, setStatus] = useState<ResolveStatus>('PROCEDENTE');
  const [note, setNote] = useState('');
  const [mute, setMute] = useState(false);
  const [minutes, setMinutes] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [minutesError, setMinutesError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    const merr = status === 'PROCEDENTE' && mute ? validateMuteMinutes(minutes) : null;
    setMinutesError(merr);
    if (merr) return;
    setBusy(true);
    try {
      await api.admin.resolveReport(report.id, buildResolveRequest({ status, note, mute, minutes }));
      onDone();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="Resolver denúncia"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Salvando…' : 'Registrar decisão'}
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
        <dl className="dl">
          <dt>Denunciado</dt>
          <dd>{targetLabel}</dd>
          <dt>Motivo</dt>
          <dd>{report.reason}</dd>
          {report.messageExcerpt ? (
            <>
              <dt>Trecho</dt>
              <dd>
                <div className="pre">{report.messageExcerpt}</div>
              </dd>
            </>
          ) : null}
        </dl>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Field label="Decisão" required>
          <select className="ew-select" value={status} onChange={(e) => setStatus(e.target.value as ResolveStatus)} data-autofocus>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {REPORT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nota interna (opcional)" hint="Registrada na auditoria. Não inclua dados pessoais desnecessários.">
          <textarea className="ew-textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {status === 'PROCEDENTE' ? (
          <div className="stack">
            <label className="check">
              <input type="checkbox" checked={mute} onChange={(e) => setMute(e.target.checked)} />
              Silenciar o denunciado no chat
            </label>
            {mute ? (
              <Field label="Duração do silenciamento" error={minutesError ?? undefined}>
                <select className="ew-select" value={MUTE_PRESETS.some((p) => p.minutes === minutes) ? minutes : ''} onChange={(e) => setMinutes(Number(e.target.value))}>
                  {MUTE_PRESETS.map((p) => (
                    <option key={p.minutes} value={p.minutes}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
