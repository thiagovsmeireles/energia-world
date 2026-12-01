import Link from 'next/link';
import { Icon } from '../Icon';

/** Exibido quando o perfil não possui a permissão do módulo (a API também barra a chamada). */
export function AccessDenied({ homeHref }: { homeHref: string | null }) {
  return (
    <section className="ew-panel access-denied" role="alert">
      <Icon name="lock" size={34} />
      <h1>Acesso negado</h1>
      <p className="muted">Seu perfil não possui permissão para acessar este módulo. Caso precise do acesso, solicite ao administrador da plataforma.</p>
      {homeHref ? (
        <p style={{ marginTop: 16 }}>
          <Link className="ew-btn" href={homeHref}>
            Voltar ao painel
          </Link>
        </p>
      ) : null}
    </section>
  );
}
