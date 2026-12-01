import { useId } from 'react';

export interface BarDatum {
  label: string;
  /** null = sem amostra suficiente (exibe "—" e nenhuma barra). */
  value: number | null;
  color?: string;
}

/**
 * Gráfico de barras horizontais em SVG próprio (sem bibliotecas externas).
 * Acessível: título/descrição para leitores de tela e valores escritos ao lado das barras.
 */
export function BarChart({
  data,
  title,
  max,
  format = (v) => String(v),
  color = '#F2B705',
  labelWidth = 200,
}: {
  data: BarDatum[];
  title: string;
  max?: number;
  format?: (v: number) => string;
  color?: string;
  labelWidth?: number;
}) {
  const id = useId();
  const rowH = 30;
  const width = 640;
  const valueW = 64;
  const barW = width - labelWidth - valueW - 16;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value ?? 0), 1);
  const height = Math.max(rowH * data.length, rowH);
  const desc = data.map((d) => `${d.label}: ${d.value === null ? 'sem dados' : format(d.value)}`).join('; ');

  if (!data.length) return <p className="muted small">Sem dados para exibir.</p>;

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-t ${id}-d`}>
      <title id={`${id}-t`}>{title}</title>
      <desc id={`${id}-d`}>{desc}</desc>
      {data.map((d, i) => {
        const y = i * rowH;
        const w = d.value === null ? 0 : Math.max(2, (d.value / top) * barW);
        const label = d.label.length > 30 ? `${d.label.slice(0, 29)}…` : d.label;
        return (
          <g key={`${d.label}-${i}`} transform={`translate(0 ${y})`}>
            <text x={labelWidth - 10} y={rowH / 2 + 4} textAnchor="end">
              <title>{d.label}</title>
              {label}
            </text>
            <rect className="track" x={labelWidth} y={7} width={barW} height={rowH - 14} rx={3} />
            {w > 0 ? <rect x={labelWidth} y={7} width={w} height={rowH - 14} rx={3} fill={d.color ?? color} /> : null}
            <text className="value" x={labelWidth + barW + 8} y={rowH / 2 + 4}>
              {d.value === null ? '—' : format(d.value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
