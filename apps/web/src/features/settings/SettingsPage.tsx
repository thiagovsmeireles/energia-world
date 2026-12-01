'use client';

import type { Settings } from '@energia/contracts';
import { useState, type FormEvent } from 'react';
import { Field } from '../../components/Field';
import { Card, PageHeader } from '../../components/Layout';
import { Alert, AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/http';
import { hasFieldErrors, RETENTION_LIMITS, validateSettingsForm, type FieldErrors } from '../../lib/validators';

export function SettingsPage() {
  const state = useResource(() => api.admin.settings(), []);
  return (
    <>
      <PageHeader title="Configurações" description="Cadastro, retenção de dados (LGPD) e mensagem de manutenção da plataforma." />
      <AsyncView state={state} loadingLabel="Carregando configurações…">
        {(s) => <SettingsForm initial={s} onSaved={(saved) => state.setData(saved)} />}
      </AsyncView>
    </>
  );
}

function SettingsForm({ initial, onSaved }: { initial: Settings; onSaved: (s: Settings) => void }) {
  const toast = useToast();
  const [v, setV] = useState<Settings>(initial);
  const [errors, setErrors] = useState<FieldErrors<keyof Settings>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const num = (k: 'reportRetentionDays' | 'auditRetentionDays' | 'staleRunRetentionDays', raw: string) => setV((s) => ({ ...s, [k]: raw === '' ? Number.NaN : Number(raw) }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateSettingsForm(v);
    setErrors(found);
    setFormError(null);
    if (hasFieldErrors(found)) return;
    setBusy(true);
    try {
      const body: Settings = { ...v, maintenanceMessage: v.maintenanceMessage?.trim() ? v.maintenanceMessage.trim() : null };
      const saved = await api.admin.updateSettings(body);
      onSaved(saved);
      setV(saved);
      toast.success('Configurações salvas.');
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const days = (k: 'reportRetentionDays' | 'auditRetentionDays' | 'staleRunRetentionDays') => (Number.isFinite(v[k]) ? v[k] : '');

  return (
    <form className="form" onSubmit={submit} noValidate aria-label="Configurações da plataforma">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <Card title="Cadastro">
        <label className="check">
          <input type="checkbox" checked={v.allowSelfSignup} onChange={(e) => setV((s) => ({ ...s, allowSelfSignup: e.target.checked }))} />
          Permitir auto-cadastro de jogadores (sem convite da gestão)
        </label>
        <p className="muted small" style={{ marginTop: 6 }}>
          Com o auto-cadastro desativado, apenas administradores criam contas.
        </p>
      </Card>
      <Card title="Retenção de dados" extra="LGPD — minimização e eliminação">
        <div className="form-grid">
          <Field label="Denúncias encerradas (dias)" error={errors.reportRetentionDays} hint={`Entre ${RETENTION_LIMITS.min} e ${RETENTION_LIMITS.max} dias.`}>
            <input className="ew-input" type="number" min={RETENTION_LIMITS.min} max={RETENTION_LIMITS.max} value={days('reportRetentionDays')} onChange={(e) => num('reportRetentionDays', e.target.value)} />
          </Field>
          <Field label="Registros de auditoria (dias)" error={errors.auditRetentionDays} hint="Excluídos após este prazo.">
            <input className="ew-input" type="number" min={RETENTION_LIMITS.min} max={RETENTION_LIMITS.max} value={days('auditRetentionDays')} onChange={(e) => num('auditRetentionDays', e.target.value)} />
          </Field>
          <Field label="Execuções de missão abandonadas (dias)" error={errors.staleRunRetentionDays} hint="Execuções ativas sem atividade são excluídas.">
            <input className="ew-input" type="number" min={RETENTION_LIMITS.min} max={RETENTION_LIMITS.max} value={days('staleRunRetentionDays')} onChange={(e) => num('staleRunRetentionDays', e.target.value)} />
          </Field>
        </div>
      </Card>
      <Card title="Mensagem de manutenção">
        <Field label="Mensagem exibida aos jogadores" error={errors.maintenanceMessage} hint="Deixe em branco para não exibir nenhuma mensagem. Máximo de 500 caracteres.">
          <textarea className="ew-textarea" rows={3} value={v.maintenanceMessage ?? ''} onChange={(e) => setV((s) => ({ ...s, maintenanceMessage: e.target.value }))} />
        </Field>
      </Card>
      <div className="row">
        <button type="submit" className="ew-btn ew-btn--primary" disabled={busy || !dirty}>
          {busy ? 'Salvando…' : 'Salvar configurações'}
        </button>
        {dirty ? (
          <button type="button" className="ew-btn" onClick={() => setV(initial)} disabled={busy}>
            Descartar alterações
          </button>
        ) : null}
      </div>
    </form>
  );
}
