'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { filterRows, paginate, sortRows, type SortDir, type SortValue } from '../lib/table';
import { Icon } from './Icon';
import { EmptyState } from './States';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Valor para ordenação; sem ele a coluna não é ordenável. */
  sortValue?: (row: T) => SortValue;
  align?: 'left' | 'right';
  className?: string;
}

/**
 * Tabela própria com busca textual (sem acentos), ordenação por coluna e paginação.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchPlaceholder = 'Buscar…',
  initialSort,
  emptyTitle = 'Nenhum registro encontrado',
  emptyHint,
  toolbar,
  pageSize = 20,
  caption,
}: {
  rows: readonly T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Texto pesquisável de cada linha; sem ele a busca não é exibida. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  initialSort?: { key: string; dir: SortDir };
  emptyTitle?: string;
  emptyHint?: ReactNode;
  toolbar?: ReactNode;
  pageSize?: number;
  caption?: string;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(initialSort ?? null);
  const [page, setPage] = useState(1);

  const processed = useMemo(() => {
    const filtered = searchText ? filterRows(rows, query, searchText) : [...rows];
    const col = sort ? columns.find((c) => c.key === sort.key) : undefined;
    return col?.sortValue && sort ? sortRows(filtered, col.sortValue, sort.dir) : filtered;
  }, [rows, query, sort, columns, searchText]);

  const { items, page: current, pages } = paginate(processed, page, pageSize);

  const toggleSort = (key: string) => {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
    setPage(1);
  };

  return (
    <div>
      {searchText || toolbar ? (
        <div className="table-toolbar">
          {searchText ? (
            <input
              type="search"
              className="ew-input"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          ) : (
            <span />
          )}
          {toolbar ? <div className="row">{toolbar}</div> : null}
        </div>
      ) : null}
      <div className="table-wrap">
        <table className="ew-table">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const ariaSort = active ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : undefined;
                return (
                  <th key={c.key} className={c.align === 'right' ? 'num' : undefined} aria-sort={ariaSort} scope="col">
                    {c.sortValue ? (
                      <button type="button" className="sort" data-active={active} onClick={() => toggleSort(c.key)}>
                        {c.header}
                        <Icon name={active ? (sort?.dir === 'asc' ? 'up' : 'down') : 'sort'} size={13} />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((c) => (
                  <td key={c.key} className={[c.align === 'right' ? 'num' : '', c.className ?? ''].join(' ').trim() || undefined}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length ? <EmptyState title={emptyTitle}>{query ? 'Ajuste a busca para ver mais resultados.' : emptyHint}</EmptyState> : null}
      {pages > 1 ? (
        <nav className="pagination" aria-label="Paginação">
          <span>
            {processed.length} registros · página {current} de {pages}
          </span>
          <button type="button" className="ew-btn ew-btn--sm" onClick={() => setPage(current - 1)} disabled={current <= 1}>
            Anterior
          </button>
          <button type="button" className="ew-btn ew-btn--sm" onClick={() => setPage(current + 1)} disabled={current >= pages}>
            Próxima
          </button>
        </nav>
      ) : null}
    </div>
  );
}
