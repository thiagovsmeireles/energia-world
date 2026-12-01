'use client';

import type { MeResponse } from '@energia/contracts';
import { isStaff } from '@energia/shared';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from '../../lib/api';
import { GAME_URL } from '../../lib/config';
import { errorMessage } from '../../lib/http';
import { canAccessPath, homePathFor } from '../../lib/menu';
import { clearSession, loadSession, saveSession } from '../../lib/session';
import { AuthContext, buildAuthValue } from '../auth/AuthContext';
import { ErrorState, Loading } from '../States';
import { ToastProvider } from '../Toasts';
import { AccessDenied } from './AccessDenied';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

type BootState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; me: MeResponse };

/**
 * Raiz do painel: exige sessão, carrega /api/auth/me e aplica o controle de acesso por rota.
 * Toda autorização é revalidada pela API em cada chamada.
 */
export function AdminApp({ children }: { children: ReactNode }) {
  const router = useRouter();
  // A identidade do router pode mudar em recompilações do modo dev; a sessão não deve ser recarregada por isso.
  const routerRef = useRef(router);
  routerRef.current = router;
  const pathname = usePathname() ?? '/admin';
  const [state, setState] = useState<BootState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const logout = useCallback(() => {
    clearSession();
    routerRef.current.replace('/login');
  }, []);

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      routerRef.current.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    let cancelled = false;
    setState({ kind: 'loading' });
    api.auth
      .me()
      .then((me) => {
        if (cancelled) return;
        // Atualiza dados públicos do usuário (perfil pode ter mudado no servidor).
        saveSession({ ...session, user: me.user });
        setState({ kind: 'ready', me });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ kind: 'error', message: errorMessage(e) });
      });
    return () => {
      cancelled = true;
    };
    // pathname fica fora de propósito: a sessão é carregada uma vez por montagem/tentativa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const auth = useMemo(() => (state.kind === 'ready' ? buildAuthValue(state.me, logout) : null), [state, logout]);

  if (state.kind === 'loading') {
    return (
      <div className="boot-screen">
        <Loading label="Verificando sessão…" />
      </div>
    );
  }
  if (state.kind === 'error' || !auth) {
    return (
      <div className="boot-screen">
        <div className="ew-panel card" style={{ maxWidth: 520 }}>
          <ErrorState message={state.kind === 'error' ? state.message : 'Falha ao carregar a sessão.'} onRetry={() => setAttempt((a) => a + 1)} />
          <p style={{ textAlign: 'center' }}>
            <button type="button" className="ew-btn ew-btn--link" onClick={logout}>
              Entrar com outra conta
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (!isStaff(auth.role)) {
    return (
      <div className="boot-screen">
        <section className="ew-panel access-denied" role="alert">
          <h1>Painel restrito à equipe de gestão</h1>
          <p className="muted">
            Seu perfil ({auth.user.name}) é de colaborador. O painel administrativo é destinado a gestores, instrutores, supervisores e técnicos de
            segurança. Seu progresso e suas missões estão no jogo.
          </p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
            <a className="ew-btn ew-btn--primary" href={GAME_URL}>
              Jogar agora
            </a>
            <button type="button" className="ew-btn" onClick={logout}>
              Sair
            </button>
          </div>
        </section>
      </div>
    );
  }

  const allowed = canAccessPath(auth.role, pathname);
  return (
    <AuthContext.Provider value={auth}>
      <ToastProvider>
        <div className="shell">
          <Sidebar />
          <div className="main">
            <Topbar />
            <main className="content" id="conteudo">
              {allowed ? children : <AccessDenied homeHref={homePathFor(auth.role)} />}
            </main>
          </div>
        </div>
      </ToastProvider>
    </AuthContext.Provider>
  );
}
