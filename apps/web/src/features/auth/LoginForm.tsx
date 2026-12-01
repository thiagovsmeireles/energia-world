'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '../../components/States';
import { Field } from '../../components/Field';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/http';
import { EMAIL_PATTERN } from '../../lib/validators';
import { safeNext } from '../../lib/navigation';
import { loadSession, saveSession } from '../../lib/session';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const expired = params.get('expirada') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Sessão ainda válida: segue direto ao painel.
  useEffect(() => {
    if (loadSession()) router.replace(safeNext(params.get('next')));
  }, [router, params]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: { email?: string; password?: string } = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Informe um e-mail válido.';
    if (!password) next.password = 'Informe a senha.';
    setErrors(next);
    setFormError(null);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      const res = await api.auth.login({ email: email.trim().toLowerCase(), password });
      saveSession({ token: res.token, expiresAt: res.expiresAt, user: res.user });
      router.replace(safeNext(params.get('next')));
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate aria-label="Entrar no painel">
      <h2>Entrar no painel</h2>
      <p className="muted">Use a conta corporativa fornecida pela sua liderança.</p>
      {expired ? <Alert tone="warning">Sua sessão expirou. Entre novamente para continuar.</Alert> : null}
      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <Field label="E-mail" required error={errors.email}>
        <input className="ew-input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Senha" required error={errors.password}>
        <input className="ew-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <button type="submit" className="ew-btn ew-btn--primary ew-btn--lg" disabled={busy}>
        {busy ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}
