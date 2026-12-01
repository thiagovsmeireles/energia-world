import { MISSION_CATEGORIES } from '@energia/missions';
import { COMPETENCIES, CREDITS, PRODUCT_VERSION } from '@energia/shared';
import Link from 'next/link';
import { Logo } from '../components/Logo';
import { SafetyDisclaimer } from '../components/Notices';
import { GAME_URL } from '../lib/config';
import { PILLARS, REGION_SUMMARIES, TRACK_NOTE, TRACK_SUMMARIES } from '../lib/portalContent';

export default function PortalPage() {
  return (
    <div className="portal">
      <header className="portal__nav">
        <Link href="/" className="portal__brand">
          <Logo size={34} />
          <span>ENERGIA WORLD</span>
        </Link>
        <nav aria-label="Seções do portal">
          <a href="#regioes">Regiões</a>
          <a href="#trilhas">Trilhas</a>
          <a href="#aprendizagem">Aprendizagem</a>
          <a href="#seguranca">Segurança</a>
          <Link href="/login" className="ew-btn ew-btn--sm">
            Painel administrativo
          </Link>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero__text">
            <span className="eyebrow">Construtora Energia · Plataforma de aprendizagem</span>
            <h1>
              Aprenda a rede <em>jogando</em> com a sua equipe.
            </h1>
            <p>
              O ENERGIA WORLD é um jogo 2D multiplayer de exploração e simulação técnica: eletrotécnica, redes de distribuição e segurança do trabalho em um
              universo próprio da Construtora Energia.
            </p>
            <div className="row hero__cta">
              <a className="ew-btn ew-btn--primary ew-btn--lg" href={GAME_URL}>
                Jogar agora
              </a>
              <Link className="ew-btn ew-btn--lg" href="/login">
                Acessar o painel
              </Link>
            </div>
            <p className="hero__note">Funciona no navegador do computador. Use a conta corporativa fornecida pela sua liderança.</p>
          </div>
          <div className="hero__art" aria-hidden>
            <div className="hero__badge">
              <Logo size={168} />
            </div>
            <div className="hero__grid" />
          </div>
        </section>

        <section id="regioes" className="portal__section">
          <h2>Cinco regiões para explorar</h2>
          <p className="section-lead">Cada região tem mapas, personagens e missões próprios. O avanço segue os pré-requisitos de conhecimento.</p>
          <div className="region-grid">
            {REGION_SUMMARIES.map((r) => (
              <article key={r.id} className="region-card" style={{ ['--region' as string]: r.accent }}>
                <span className="region-card__order">Região {r.order}</span>
                <h3>{r.name}</h3>
                <p>{r.summary}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="trilhas" className="portal__section">
          <h2>Duas trilhas de aprendizagem</h2>
          <div className="track-grid">
            {TRACK_SUMMARIES.map((t) => (
              <article key={t.id} className={`track-card track-card--${t.id === 'LINHA_VIVA' ? 'viva' : 'morta'}`}>
                <h3>{t.name}</h3>
                <p>{t.summary}</p>
              </article>
            ))}
          </div>
          <p className="ew-disclaimer" style={{ marginTop: 16 }}>
            {TRACK_NOTE}
          </p>
        </section>

        <section id="aprendizagem" className="portal__section">
          <h2>Como se aprende no ENERGIA WORLD</h2>
          <div className="pillars">
            {PILLARS.map((p) => (
              <article key={p.title} className="pillar">
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
          <div className="grid-2" style={{ marginTop: 24 }}>
            <div>
              <h3 className="mini-title">Competências desenvolvidas</h3>
              <div>
                {COMPETENCIES.map((c) => (
                  <span key={c.id} className="chip">
                    {c.label}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mini-title">Tipos de missão</h3>
              <div>
                {MISSION_CATEGORIES.map((c) => (
                  <span key={c.id} className="chip">
                    {c.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="seguranca" className="portal__section portal__safety">
          <h2>Importante: aprendizagem não é autorização</h2>
          <SafetyDisclaimer />
          <p className="muted small" style={{ marginTop: 10 }}>
            Todo conteúdo técnico do jogo é demonstrativo até ser substituído por documentos oficiais aprovados por profissional competente designado pela
            empresa. Simulações nunca são instruções para execução real de serviços elétricos.
          </p>
        </section>
      </main>

      <footer className="portal__footer">
        <div className="row">
          <Logo size={26} />
          <strong>ENERGIA WORLD</strong>
          <span className="muted">v{PRODUCT_VERSION}</span>
        </div>
        <dl className="credits">
          <div>
            <dt>Idealização</dt>
            <dd>{CREDITS.idealizacao}</dd>
          </div>
          <div>
            <dt>Desenvolvimento</dt>
            <dd>{CREDITS.desenvolvimento}</dd>
          </div>
          <div>
            <dt>Empresa</dt>
            <dd>
              {CREDITS.empresa} © {CREDITS.ano}
            </dd>
          </div>
        </dl>
        <p className="muted small">Sem rastreadores, fontes externas ou analytics de terceiros.</p>
      </footer>
    </div>
  );
}
