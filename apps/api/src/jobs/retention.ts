import type { FastifyBaseLogger } from 'fastify';
import { RETENTION_INTERVAL_MS } from '../config';
import type { Db } from '../db';
import { daysAgo } from '../lib/sql';
import { deleteOldAudit } from '../repos/audit';
import { deleteClosedReports } from '../repos/reports';
import { deleteOldSanctions } from '../repos/sanctions';
import { deleteStaleRuns } from '../repos/runs';
import { defaultSettings, getSettings } from '../repos/settings';

export interface RetentionReport {
  closedReports: number;
  sanctions: number;
  audit: number;
  staleRuns: number;
}

/** Aplica os prazos de Settings (minimização/retenção — LGPD). Idempotente. */
export async function runRetention(db: Db, production: boolean, now = new Date()): Promise<RetentionReport> {
  const s = await getSettings(db, defaultSettings(production));
  return db.transaction(async (tx) => ({
    closedReports: await deleteClosedReports(tx, daysAgo(s.reportRetentionDays, now)),
    sanctions: await deleteOldSanctions(tx, daysAgo(s.reportRetentionDays, now)),
    audit: await deleteOldAudit(tx, daysAgo(s.auditRetentionDays, now)),
    staleRuns: await deleteStaleRuns(tx, daysAgo(s.staleRunRetentionDays, now)),
  }));
}

/** Executa na inicialização e a cada 6 horas. Retorna a função que encerra o agendamento. */
export function startRetentionJob(db: Db, production: boolean, log: FastifyBaseLogger): () => void {
  const tick = (): void => {
    runRetention(db, production)
      .then((r) => log.info({ retention: r }, 'job de retenção concluído'))
      .catch((err: unknown) => log.error({ err }, 'job de retenção falhou'));
  };
  tick();
  const timer = setInterval(tick, RETENTION_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
