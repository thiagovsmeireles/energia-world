import { LIMITS } from '@energia/shared';
import { checkLinks, checkProfanity } from './filter';
import { SlidingWindowLimiter, SpamDetector } from './rateLimit';

export type ModerationVerdict =
  | { action: 'allow'; text: string }
  | { action: 'mask'; text: string; reason: string }
  | { action: 'block'; reason: string };

export interface ModeratorOptions {
  extraBlockedTerms?: string[];
  allowedDomains?: string[];
  maxLength?: number;
  messagesPerWindow?: number;
  windowMs?: number;
  /** Infrações em janela que geram silenciamento automático */
  autoMuteThreshold?: number;
  autoMuteMs?: number;
}

/**
 * Moderador contextual: combina limite de frequência, spam, links, filtro com
 * normalização anti-evasão e histórico de infrações do usuário (contexto).
 */
export class ChatModerator {
  private limiter: SlidingWindowLimiter;
  private spam = new SpamDetector();
  private strikes = new Map<string, number[]>();
  private mutedUntil = new Map<string, number>();
  private opts: Required<ModeratorOptions>;

  constructor(opts: ModeratorOptions = {}) {
    this.opts = {
      extraBlockedTerms: opts.extraBlockedTerms ?? [],
      // Somente domínios próprios. Hospedagens públicas (ex.: github.io) ficam fora: qualquer pessoa publica nelas.
      allowedDomains: opts.allowedDomains ?? ['construtoraenergia.com.br'],
      maxLength: opts.maxLength ?? LIMITS.chatMaxLength,
      messagesPerWindow: opts.messagesPerWindow ?? LIMITS.chatMessagesPerWindow,
      windowMs: opts.windowMs ?? LIMITS.chatWindowMs,
      autoMuteThreshold: opts.autoMuteThreshold ?? 3,
      autoMuteMs: opts.autoMuteMs ?? 5 * 60_000,
    };
    this.limiter = new SlidingWindowLimiter(this.opts.messagesPerWindow, this.opts.windowMs);
  }

  mute(userId: string, ms: number, now = Date.now()) {
    this.mutedUntil.set(userId, now + ms);
  }
  unmute(userId: string) {
    this.mutedUntil.delete(userId);
  }
  isMuted(userId: string, now = Date.now()): boolean {
    const u = this.mutedUntil.get(userId);
    return !!u && u > now;
  }

  private strike(userId: string, now: number) {
    const list = (this.strikes.get(userId) ?? []).filter((t) => now - t < 10 * 60_000);
    list.push(now);
    this.strikes.set(userId, list);
    if (list.length >= this.opts.autoMuteThreshold) this.mute(userId, this.opts.autoMuteMs, now);
  }

  evaluate(userId: string, raw: string, now = Date.now()): ModerationVerdict {
    if (this.isMuted(userId, now)) return { action: 'block', reason: 'Você está silenciado temporariamente.' };
    const text = (raw ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u2060]/g, '').trim();
    if (!text) return { action: 'block', reason: 'Mensagem vazia.' };
    if (text.length > this.opts.maxLength) return { action: 'block', reason: `Limite de ${this.opts.maxLength} caracteres.` };
    if (!this.limiter.hit(userId, now)) return { action: 'block', reason: 'Muitas mensagens em pouco tempo. Aguarde.' };

    const spam = this.spam.isSpam(userId, text, now);
    if (spam.spam) {
      this.strike(userId, now);
      return { action: 'block', reason: spam.reason! };
    }
    const links = checkLinks(text, this.opts.allowedDomains);
    if (links.suspicious.length) {
      this.strike(userId, now);
      return { action: 'block', reason: 'Links externos não autorizados são bloqueados.' };
    }
    const prof = checkProfanity(text, this.opts.extraBlockedTerms);
    if (!prof.clean) {
      this.strike(userId, now);
      // Contexto: reincidência ou mensagem majoritariamente ofensiva → bloqueia; caso isolado → mascara.
      const recent = this.strikes.get(userId)?.length ?? 0;
      const words = text.split(/\s+/).length;
      if (recent >= 2 || prof.matches.length >= Math.max(2, Math.ceil(words / 2))) {
        return { action: 'block', reason: 'Linguagem ofensiva não é permitida.' };
      }
      return { action: 'mask', text: prof.masked, reason: 'Linguagem inadequada filtrada.' };
    }
    return { action: 'allow', text };
  }
}
