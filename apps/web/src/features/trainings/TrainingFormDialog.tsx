'use client';

import type { Training } from '@energia/contracts';
import type { Team } from '@energia/shared';
import { useState } from 'react';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/States';
import { api } from '../../lib/api';
import { fromDateInput, toDateInput } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import { hasFieldErrors, validateTrainingForm, type FieldErrors, type TrainingFormValues } from '../../lib/validators';

export interface TrainingOptions {
  missions: { id: string; name: string }[];
  docs: { id: string; title: string }[];
  teams: Team[];
}

function toggle(list: string[], id: string, on: boolean): string[] {
  return on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
}

/** Criar (training = null) ou editar um treinamento: missões, documentos, equipes, prazo e situação. */
export function TrainingFormDialog({ training, options, onClose, onSaved }: { training: Training | null; options: TrainingOptions; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState<TrainingFormValues>({
    title: training?.title ?? '',
    description: training?.description ?? '',
    missionIds: training?.missionIds ?? [],
    docIds: training?.docIds ?? [],
    teamIds: training?.teamIds ?? [],
    dueAt: toDateInput(training?.dueAt),
    active: training?.active ?? true,
  });
  const [errors, setErrors] = useState<FieldErrors<keyof TrainingFormValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof TrainingFormValues>(k: K, val: TrainingFormValues[K]) => setV((s) => ({ ...s, [k]: val }));

  const submit = async () => {
    const found = validateTrainingForm(v);
    setErrors(found);
    setFormError(null);
    if (hasFieldErrors(found)) return;
    setBusy(true);
    try {
      const body = { title: v.title.trim(), description: v.description.trim(), missionIds: v.missionIds, docIds: v.docIds, teamIds: v.teamIds, dueAt: fromDateInput(v.dueAt) };
      if (training) await api.admin.updateTraining(training.id, { ...body, active: v.active });
      else await api.admin.createTraining(body);
      onSaved();
    } catch (e) {
      setFormError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={training ? 'Editar treinamento' : 'Novo treinamento'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Salvando…' : 'Salvar'}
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
        {formError ? <Alert tone="danger">{formError}</Alert> : null}
        <div className="form-grid">
          <Field label="Título" required error={errors.title}>
            <input className="ew-input" value={v.title} onChange={(e) => set('title', e.target.value)} data-autofocus />
          </Field>
          <Field label="Prazo" error={errors.dueAt} hint="Opcional.">
            <input className="ew-input" type="date" value={v.dueAt} onChange={(e) => set('dueAt', e.target.value)} />
          </Field>
          <Field label="Descrição" className="span-2">
            <textarea className="ew-textarea" rows={2} value={v.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
        </div>
        <div className="form-grid">
          <fieldset className="fieldset">
            <legend>Missões</legend>
            <div className="checklist">
              {options.missions.map((m) => (
                <label key={m.id} className="check">
                  <input type="checkbox" checked={v.missionIds.includes(m.id)} onChange={(e) => set('missionIds', toggle(v.missionIds, m.id, e.target.checked))} />
                  {m.name}
                </label>
              ))}
            </div>
            {errors.missionIds ? <span className="field__error">{errors.missionIds}</span> : null}
          </fieldset>
          <fieldset className="fieldset">
            <legend>Documentos</legend>
            <div className="checklist">
              {options.docs.length ? (
                options.docs.map((d) => (
                  <label key={d.id} className="check">
                    <input type="checkbox" checked={v.docIds.includes(d.id)} onChange={(e) => set('docIds', toggle(v.docIds, d.id, e.target.checked))} />
                    {d.title}
                  </label>
                ))
              ) : (
                <span className="muted small">Nenhum documento disponível.</span>
              )}
            </div>
          </fieldset>
          <fieldset className="fieldset span-2">
            <legend>Equipes atribuídas</legend>
            <div className="checklist checklist--inline">
              {options.teams.map((t) => (
                <label key={t.id} className="check">
                  <input type="checkbox" checked={v.teamIds.includes(t.id)} onChange={(e) => set('teamIds', toggle(v.teamIds, t.id, e.target.checked))} />
                  {t.name}
                </label>
              ))}
            </div>
            {errors.teamIds ? <span className="field__error">{errors.teamIds}</span> : null}
          </fieldset>
        </div>
        {training ? (
          <label className="check">
            <input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} />
            Treinamento ativo
          </label>
        ) : null}
      </form>
    </Modal>
  );
}
