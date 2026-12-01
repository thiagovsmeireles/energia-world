import type { Settings } from '@energia/contracts';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

export function defaultSettings(production: boolean): Settings {
  return {
    allowSelfSignup: !production,
    reportRetentionDays: 180,
    auditRetentionDays: 730,
    staleRunRetentionDays: 30,
    maintenanceMessage: null,
  };
}

/** Garante a linha singleton (não altera valores existentes). */
export async function ensureSettings(q: Queryable, defaults: Settings): Promise<void> {
  await q.query('INSERT INTO settings (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING', [json(defaults)]);
}

export async function getSettings(q: Queryable, fallback: Settings): Promise<Settings> {
  const r = await q.query<{ data: Partial<Settings> }>('SELECT data FROM settings WHERE id = 1');
  return { ...fallback, ...(r.rows[0]?.data ?? {}) };
}

export async function saveSettings(q: Queryable, s: Settings): Promise<void> {
  await q.query(
    'INSERT INTO settings (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()',
    [json(s)],
  );
}
