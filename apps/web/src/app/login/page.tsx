import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Logo } from '../../components/Logo';
import { SafetyDisclaimer } from '../../components/Notices';
import { LoginForm } from '../../features/auth/LoginForm';

export const metadata: Metadata = { title: 'Entrar' };

export default function LoginPage() {
  return (
    <div className="login">
      <aside className="login__aside">
        <Link href="/" className="portal__brand">
          <Logo size={40} />
          <span>ENERGIA WORLD</span>
        </Link>
        <div>
          <h1>Painel de gestão da aprendizagem</h1>
          <p>Missões, biblioteca técnica, treinamentos, indicadores e moderação da plataforma ENERGIA WORLD da Construtora Energia.</p>
        </div>
        <SafetyDisclaimer />
      </aside>
      <main className="login__panel">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
