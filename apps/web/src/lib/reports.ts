import type { ResolveReportRequest } from '@energia/contracts';

export type ResolveStatus = ResolveReportRequest['status'];

export const MUTE_PRESETS = [
  { minutes: 15, label: '15 minutos' },
  { minutes: 60, label: '1 hora' },
  { minutes: 24 * 60, label: '24 horas' },
  { minutes: 7 * 24 * 60, label: '7 dias' },
];

/** Monta o corpo da resolução; o silenciamento só vale para denúncia PROCEDENTE. */
export function buildResolveRequest(v: { status: ResolveStatus; note: string; mute: boolean; minutes: number }): ResolveReportRequest {
  const body: ResolveReportRequest = { status: v.status };
  if (v.note.trim()) body.note = v.note.trim();
  if (v.status === 'PROCEDENTE' && v.mute) body.sanction = { type: 'mute', minutes: v.minutes };
  return body;
}
