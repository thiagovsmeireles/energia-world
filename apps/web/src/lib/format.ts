/** Formatadores de exibição (pt-BR). Fuso padrão: America/Sao_Paulo. */

export const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';
const EMPTY = '—';

function validDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(iso: string | null | undefined, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = validDate(iso);
  if (!d) return EMPTY;
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone }).format(d);
}

export function formatDate(iso: string | null | undefined, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = validDate(iso);
  if (!d) return EMPTY;
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone }).format(d);
}

export function formatNumber(n: number | null | undefined, maxFractionDigits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return EMPTY;
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: maxFractionDigits }).format(n);
}

/** Razão 0..1 → "72%". null/indefinido → "—" (sem amostra suficiente). */
export function formatPercent(ratio: number | null | undefined, fractionDigits = 0): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return EMPTY;
  return `${(ratio * 100).toLocaleString('pt-BR', { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })}%`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return EMPTY;
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${units[i]}`;
}

/** Identificador encurtado para exibição em tabelas (o completo vai no title). */
export function shortId(id: string | null | undefined, size = 8): string {
  if (!id) return EMPTY;
  return id.length > size ? `${id.slice(0, size)}…` : id;
}

/** ISO → valor de <input type="date"> (AAAA-MM-DD) no fuso informado. */
export function toDateInput(iso: string | null | undefined, timeZone: string = DEFAULT_TIME_ZONE): string {
  const d = validDate(iso);
  if (!d) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Valor de <input type="date"> → ISO no fim do dia (23:59:59) no fuso de Brasília (UTC−3, sem horário de verão desde 2019).
 * Retorna null para valor vazio ou inválido.
 */
export function fromDateInput(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T23:59:59.000-03:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function pluralize(n: number, singular: string, plural: string): string {
  return `${formatNumber(n)} ${n === 1 ? singular : plural}`;
}
