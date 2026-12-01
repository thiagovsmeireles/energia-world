import type {
  ClientBlockMsg,
  ClientChatMsg,
  ClientCoopProgressMsg,
  ClientEmoteMsg,
  ClientMoveMsg,
  ClientReportMsg,
  ClientVehicleMsg,
} from '@energia/contracts';
import type { CharacterAppearance, Direction, Track } from '@energia/shared';
import { cleanId, cleanText, moderateLabel } from '../services/text';

/**
 * Validação defensiva de TODA mensagem do cliente: tipos, tamanhos e valores permitidos.
 * Cada parser devolve a mensagem normalizada ou null (mensagem descartada sem derrubar a sala).
 */

type Obj = Record<string, unknown>;

function asObject(raw: unknown): Obj | null {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Obj) : null;
}

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const CHANNELS: readonly ClientChatMsg['channel'][] = ['global', 'sala', 'equipe', 'privado'];
const EMOTES: readonly ClientEmoteMsg['emote'][] = ['comemorar', 'acenar', 'interagir'];
const TRACKS: readonly Track[] = ['LINHA_VIVA', 'LINHA_MORTA'];
const MAX_COORD = 1_000_000;

export const REPORT_REASON_MIN = 3;
export const REPORT_REASON_MAX = 300;
export const COOP_LABEL_MAX = 80;
/** Teto bruto do texto de chat aceito para avaliação (o limite de exibição é LIMITS.chatMaxLength). */
const CHAT_RAW_MAX = 4000;

function finiteCoord(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_COORD;
}

export function parseMove(raw: unknown): ClientMoveMsg | null {
  const o = asObject(raw);
  if (!o) return null;
  const { x, y, dir, moving, seq } = o;
  if (!finiteCoord(x) || !finiteCoord(y)) return null;
  if (typeof dir !== 'string' || !(DIRECTIONS as readonly string[]).includes(dir)) return null;
  if (typeof moving !== 'boolean') return null;
  if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) return null;
  return { x, y, dir: dir as Direction, moving, seq };
}

export interface ParsedChat {
  channel: ClientChatMsg['channel'];
  text: string;
  to?: string;
}

export function parseChat(raw: unknown): ParsedChat | null {
  const o = asObject(raw);
  if (!o) return null;
  if (typeof o.channel !== 'string' || !(CHANNELS as readonly string[]).includes(o.channel)) return null;
  if (typeof o.text !== 'string' || o.text.length > CHAT_RAW_MAX) return null;
  const channel = o.channel as ClientChatMsg['channel'];
  if (channel === 'privado') {
    const to = cleanId(o.to);
    if (!to) return null;
    return { channel, text: o.text, to };
  }
  return { channel, text: o.text };
}

export function parseEmote(raw: unknown): ClientEmoteMsg['emote'] | null {
  const o = asObject(raw);
  if (!o || typeof o.emote !== 'string') return null;
  return (EMOTES as readonly string[]).includes(o.emote) ? (o.emote as ClientEmoteMsg['emote']) : null;
}

export function parseVehicle(raw: unknown): ClientVehicleMsg | null {
  const o = asObject(raw);
  if (!o || (o.action !== 'enter' && o.action !== 'exit')) return null;
  const vehicleId = cleanId(o.vehicleId);
  if (!vehicleId) return null;
  return { action: o.action, vehicleId };
}

export interface ParsedAppearance {
  appearance: Partial<CharacterAppearance>;
  /** Extensão opcional (ver docs): trilha exibida no personagem. '' limpa. */
  track?: Track | '';
}

const INDEX_KEYS = ['skin', 'hair', 'hairColor', 'helmet', 'uniform', 'boots'] as const;

/** Copia apenas campos conhecidos com tipos primitivos corretos; o restante é descartado. */
export function parseAppearance(raw: unknown): ParsedAppearance | null {
  const o = asObject(raw);
  const a = o ? asObject(o.appearance) : null;
  if (!o || !a) return null;
  const appearance: Partial<CharacterAppearance> = {};
  for (const k of INDEX_KEYS) {
    const v = a[k];
    if (typeof v === 'number' && Number.isInteger(v)) appearance[k] = v;
  }
  if (typeof a.teamBadge === 'string' && a.teamBadge.length <= 7) appearance.teamBadge = a.teamBadge;
  if (typeof a.tool === 'string' && a.tool.length <= 32) appearance.tool = a.tool;
  const ppe = asObject(a.ppe);
  if (ppe) {
    appearance.ppe = {
      helmet: true,
      boots: true,
      gloves: typeof ppe.gloves === 'boolean' ? ppe.gloves : true,
      glasses: typeof ppe.glasses === 'boolean' ? ppe.glasses : false,
    };
  }
  const out: ParsedAppearance = { appearance };
  if (o.track === '' || o.track === null) out.track = '';
  else if (typeof o.track === 'string' && (TRACKS as readonly string[]).includes(o.track)) out.track = o.track as Track;
  return out;
}

export function parseReport(raw: unknown): ClientReportMsg | null {
  const o = asObject(raw);
  if (!o) return null;
  const reason = cleanText(o.reason, REPORT_REASON_MAX);
  if (!reason || reason.length < REPORT_REASON_MIN) return null;
  const out: ClientReportMsg = { reason };
  const sid = cleanId(o.targetSessionId);
  const uid = cleanId(o.targetUserId);
  const mid = cleanId(o.messageId);
  if (sid) out.targetSessionId = sid;
  if (uid) out.targetUserId = uid;
  if (mid) out.messageId = mid;
  if (!sid && !uid && !mid) return null;
  return out;
}

export function parseBlock(raw: unknown): ClientBlockMsg | null {
  const o = asObject(raw);
  if (!o || typeof o.blocked !== 'boolean') return null;
  const userId = cleanId(o.userId);
  return userId ? { userId, blocked: o.blocked } : null;
}

export function parseCoop(raw: unknown): ClientCoopProgressMsg | null {
  const o = asObject(raw);
  if (!o) return null;
  const missionId = cleanId(o.missionId);
  const nodeId = cleanId(o.nodeId);
  const label = moderateLabel(o.label, COOP_LABEL_MAX);
  if (!missionId || !nodeId || !label) return null;
  return { missionId, nodeId, label };
}
