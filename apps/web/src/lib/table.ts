/** Lógica pura da DataTable: busca textual, ordenação e paginação. */

export type SortDir = 'asc' | 'desc';
export type SortValue = string | number | boolean | null | undefined;

/** Minúsculas e sem acentos, para busca tolerante. */
export function normalizeText(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Mantém as linhas cujo texto contém TODOS os termos da busca. */
export function filterRows<T>(rows: readonly T[], query: string, getText: (row: T) => string): T[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [...rows];
  return rows.filter((row) => {
    const text = normalizeText(getText(row));
    return terms.every((t) => text.includes(t));
  });
}

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

export function compareValues(a: SortValue, b: SortValue): number {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return collator.compare(String(a), String(b));
}

/** Ordenação estável; valores vazios sempre ao final, em qualquer direção. */
export function sortRows<T>(rows: readonly T[], accessor: (row: T) => SortValue, dir: SortDir): T[] {
  return rows
    .map((row, index) => ({ row, index, v: accessor(row) }))
    .sort((x, y) => {
      const xEmpty = x.v === null || x.v === undefined || x.v === '';
      const yEmpty = y.v === null || y.v === undefined || y.v === '';
      if (xEmpty !== yEmpty) return xEmpty ? 1 : -1;
      const c = compareValues(x.v, y.v);
      return (dir === 'asc' ? c : -c) || x.index - y.index;
    })
    .map((x) => x.row);
}

export function paginate<T>(rows: readonly T[], page: number, pageSize: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  return { items: rows.slice((p - 1) * pageSize, p * pageSize), page: p, pages };
}
