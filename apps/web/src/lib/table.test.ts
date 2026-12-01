import { describe, expect, it } from 'vitest';
import { filterRows, normalizeText, paginate, sortRows } from './table';

interface Row { name: string; level: number | null; active: boolean }
const rows: Row[] = [
  { name: 'José Álvares', level: 3, active: true },
  { name: 'ana souza', level: null, active: false },
  { name: 'Bruno Lima', level: 10, active: true },
  { name: 'Célia Prado', level: 2, active: true },
];

describe('DataTable — busca, ordenação e paginação', () => {
  it('busca sem acentos e com múltiplos termos', () => {
    expect(normalizeText('Célia')).toBe('celia');
    expect(filterRows(rows, 'jose alv', (r) => r.name).map((r) => r.name)).toEqual(['José Álvares']);
    expect(filterRows(rows, '  ', (r) => r.name)).toHaveLength(4);
    expect(filterRows(rows, 'inexistente', (r) => r.name)).toEqual([]);
  });

  it('ordena texto em pt-BR, números naturalmente e vazios ao final', () => {
    expect(sortRows(rows, (r) => r.name, 'asc').map((r) => r.name)).toEqual(['ana souza', 'Bruno Lima', 'Célia Prado', 'José Álvares']);
    expect(sortRows(rows, (r) => r.level, 'asc').map((r) => r.level)).toEqual([2, 3, 10, null]);
    expect(sortRows(rows, (r) => r.level, 'desc').map((r) => r.level)).toEqual([10, 3, 2, null]);
    expect(sortRows(rows, (r) => r.active, 'asc')[0]?.active).toBe(false);
  });

  it('pagina limitando a página ao intervalo válido', () => {
    const many = Array.from({ length: 45 }, (_, i) => i);
    expect(paginate(many, 1, 20).items).toHaveLength(20);
    expect(paginate(many, 3, 20)).toMatchObject({ page: 3, pages: 3 });
    expect(paginate(many, 3, 20).items).toEqual([40, 41, 42, 43, 44]);
    expect(paginate(many, 99, 20).page).toBe(3);
    expect(paginate([], 1, 20)).toEqual({ items: [], page: 1, pages: 1 });
  });
});
