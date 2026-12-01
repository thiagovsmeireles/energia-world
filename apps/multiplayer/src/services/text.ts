import { checkLinks, checkProfanity } from '@energia/moderation';
import { LIMITS } from '@energia/shared';

/** Caracteres de controle, invisíveis e de controle bidirecional (evitam spoofing visual). */
const CONTROL_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x00, 0x1f],
  [0x7f, 0x9f],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x2064],
  [0xfeff, 0xfeff],
];

function stripControl(s: string): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    if (!CONTROL_RANGES.some(([a, b]) => cp >= a && cp <= b)) out += ch;
  }
  return out;
}

/**
 * Normaliza texto vindo do cliente: exige string, remove caracteres de controle,
 * colapsa espaços e corta no tamanho máximo. Retorna null se não for string.
 */
export function cleanText(raw: unknown, max: number): string | null {
  if (typeof raw !== 'string') return null;
  // corta antes de processar para limitar custo com entradas enormes
  const clipped = raw.length > max * 4 ? raw.slice(0, max * 4) : raw;
  return stripControl(clipped).replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Apelido exibido (vem do JWT emitido pela API, mas é tratado defensivamente). */
export function sanitizeNickname(raw: unknown): string {
  const nick = cleanText(raw, LIMITS.nicknameMax);
  return nick && nick.length > 0 ? nick : 'Jogador';
}

/**
 * Texto curto exibido a outros jogadores fora do chat (título de sala, rótulo de etapa cooperativa).
 * Links são recusados (retorna null) e termos ofensivos são mascarados.
 */
export function moderateLabel(raw: unknown, max: number): string | null {
  const text = cleanText(raw, max);
  if (!text) return null;
  if (checkLinks(text).hasLinks) return null;
  const prof = checkProfanity(text);
  return prof.clean ? text : prof.masked.slice(0, max);
}

/** Identificadores enviados pelo cliente (ids de missão, etapa, usuário). */
const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

export function cleanId(raw: unknown): string | null {
  return typeof raw === 'string' && ID_RE.test(raw) ? raw : null;
}
