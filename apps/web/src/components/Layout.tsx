import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </header>
  );
}

export function Card({ title, extra, children, className }: { title?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`ew-panel card ${className ?? ''}`}>
      {title ? (
        <h2 className="card__title">
          <span>{title}</span>
          {extra ? <small>{extra}</small> : null}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, accent, href }: { label: string; value: ReactNode; hint?: ReactNode; accent?: string; href?: string }) {
  const style = accent ? ({ ['--kpi-accent' as string]: accent } as CSSProperties) : undefined;
  const body = (
    <>
      <div className="kpi__label">{label}</div>
      <div className="kpi__value">{value}</div>
      {hint ? <div className="kpi__hint">{hint}</div> : null}
    </>
  );
  return href ? (
    <Link className="kpi" style={style} href={href}>
      {body}
    </Link>
  ) : (
    <div className="kpi" style={style}>
      {body}
    </div>
  );
}

export function Tabs<K extends string>({
  tabs,
  active,
  onChange,
  label,
}: {
  tabs: { key: K; label: string; count?: number }[];
  active: K;
  onChange: (k: K) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" className="tab" aria-selected={t.key === active} onClick={() => onChange(t.key)}>
          {t.label}
          {t.count !== undefined ? <span className="count">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
