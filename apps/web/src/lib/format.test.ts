import { describe, expect, it } from 'vitest';
import { formatBytes, formatDate, formatDateTime, formatNumber, formatPercent, fromDateInput, pluralize, shortId, toDateInput } from './format';

describe('formatadores pt-BR', () => {
  it('datas no fuso de Brasília e "—" para vazio/inválido', () => {
    expect(formatDateTime('2026-11-30T15:05:00.000Z')).toBe('30/11/2026, 12:05');
    expect(formatDate('2026-01-01T02:00:00.000Z')).toBe('31/12/2025');
    expect(formatDateTime(null)).toBe('—');
    expect(formatDate('não é data')).toBe('—');
  });

  it('percentuais a partir de razão', () => {
    expect(formatPercent(0.725)).toBe('73%');
    expect(formatPercent(0.725, 1)).toBe('72,5%');
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(Number.NaN)).toBe('—');
  });

  it('números e bytes', () => {
    expect(formatNumber(12345)).toBe('12.345');
    expect(formatNumber(undefined)).toBe('—');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
    expect(formatBytes(-1)).toBe('—');
  });

  it('id curto, plural e conversão de datas de formulário', () => {
    expect(shortId('0123456789abcdef')).toBe('01234567…');
    expect(shortId('abc')).toBe('abc');
    expect(pluralize(1, 'missão', 'missões')).toBe('1 missão');
    expect(pluralize(3, 'missão', 'missões')).toBe('3 missões');
    const iso = fromDateInput('2026-12-15');
    expect(iso).toBe('2026-12-16T02:59:59.000Z');
    expect(toDateInput(iso)).toBe('2026-12-15');
    expect(fromDateInput('15/12/2026')).toBeNull();
    expect(toDateInput(null)).toBe('');
  });
});
