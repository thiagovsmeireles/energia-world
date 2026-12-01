/**
 * Monta "col1 = $n, col2 = $n+1" apenas com os campos definidos.
 * Os NOMES de coluna vêm sempre do código (nunca da entrada do usuário).
 */
export function buildSet(fields: Record<string, unknown>, startIndex = 1): { clause: string; values: unknown[] } {
  const parts: string[] = [];
  const values: unknown[] = [];
  for (const [col, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    values.push(value);
    parts.push(`${col} = $${startIndex + values.length - 1}`);
  }
  return { clause: parts.join(', '), values };
}

export const json = (v: unknown): string => JSON.stringify(v);

export const iso = (d: Date | string): string => (d instanceof Date ? d : new Date(d)).toISOString();

export const isoOrNull = (d: Date | string | null | undefined): string | null => (d ? iso(d) : null);

export const daysAgo = (days: number, now = new Date()): Date => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
