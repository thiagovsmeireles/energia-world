'use client';

import type { UserAdminView } from '@energia/contracts';
import { ROLE_LABELS, type Team } from '@energia/shared';
import { useState } from 'react';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/States';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/http';
import { hasFieldErrors, PASSWORD_MIN, ROLES, toCreateUser, toUpdateUser, validateUserForm, type FieldErrors, type UserFormValues } from '../../lib/validators';

/** Criar (user = null) ou editar usuário: perfil, equipe, situação e redefinição de senha. */
export function UserFormDialog({ user, teams, onClose, onSaved }: { user: UserAdminView | null; teams: Team[]; onClose: () => void; onSaved: () => void }) {
  const mode = user ? 'edit' : 'create';
  const [v, setV] = useState<UserFormValues>({
    email: user?.email ?? '',
    name: user?.name ?? '',
    nickname: user?.nickname ?? '',
    role: user?.role ?? 'COLABORADOR',
    teamId: user?.teamId ?? '',
    password: '',
    active: user?.active ?? true,
  });
  const [errors, setErrors] = useState<FieldErrors<keyof UserFormValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof UserFormValues>(k: K, val: UserFormValues[K]) => setV((s) => ({ ...s, [k]: val }));

  const submit = async () => {
    const found = validateUserForm(v, mode);
    setErrors(found);
    setFormError(null);
    if (hasFieldErrors(found)) return;
    setBusy(true);
    try {
      if (user) {
        const patch = toUpdateUser(v, user);
        if (Object.keys(patch).length) await api.admin.updateUser(user.id, patch);
      } else {
        await api.admin.createUser(toCreateUser(v));
      }
      onSaved();
    } catch (e) {
      setFormError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={user ? `Editar usuário` : 'Novo usuário'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Salvando…' : user ? 'Salvar alterações' : 'Criar usuário'}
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
          <Field label="Nome completo" required error={errors.name} className="span-2">
            <input className="ew-input" value={v.name} onChange={(e) => set('name', e.target.value)} data-autofocus />
          </Field>
          <Field label="E-mail" required={mode === 'create'} error={errors.email} hint={mode === 'edit' ? 'O e-mail não pode ser alterado.' : undefined}>
            <input className="ew-input" type="email" value={v.email} disabled={mode === 'edit'} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label="Apelido (nome no jogo)" required error={errors.nickname}>
            <input className="ew-input" value={v.nickname} onChange={(e) => set('nickname', e.target.value)} />
          </Field>
          <Field label="Perfil" required error={errors.role}>
            <select className="ew-select" value={v.role} onChange={(e) => set('role', e.target.value as UserFormValues['role'])}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Equipe">
            <select className="ew-select" value={v.teamId} onChange={(e) => set('teamId', e.target.value)}>
              <option value="">Sem equipe</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label={mode === 'create' ? 'Senha inicial' : 'Nova senha (opcional)'}
            required={mode === 'create'}
            error={errors.password}
            hint={`Mínimo de ${PASSWORD_MIN} caracteres. A senha nunca é exibida nem registrada.`}
          >
            <input className="ew-input" type="password" autoComplete="new-password" value={v.password} onChange={(e) => set('password', e.target.value)} />
          </Field>
          {mode === 'edit' ? (
            <label className="check">
              <input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} />
              Conta ativa (desmarque para impedir o acesso)
            </label>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
