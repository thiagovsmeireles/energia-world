/** Janela deslizante por chave (usuário). Sem armazenamento de conteúdo. */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number) {}

  hit(key: string, now = Date.now()): boolean {
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (arr.length >= this.max) {
      this.hits.set(key, arr);
      return false;
    }
    arr.push(now);
    this.hits.set(key, arr);
    return true;
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}

/** Detecta repetição de mensagens recentes (guarda apenas hash curto, não o texto). */
export class SpamDetector {
  private recent = new Map<string, { h: number; at: number }[]>();
  constructor(private repeatLimit = 3, private windowMs = 30_000) {}

  private hash(s: string): number {
    let h = 2166136261;
    const n = s.toLowerCase().replace(/\s+/g, ' ').trim();
    for (let i = 0; i < n.length; i++) h = Math.imul(h ^ n.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  isSpam(key: string, text: string, now = Date.now()): { spam: boolean; reason?: string } {
    const letters = text.replace(/[^a-zA-ZÀ-ú]/g, '');
    if (letters.length >= 12 && letters === letters.toUpperCase() && /[A-Z]/.test(letters)) {
      return { spam: true, reason: 'Excesso de letras maiúsculas' };
    }
    if (/(.)\1{9,}/.test(text)) return { spam: true, reason: 'Caracteres repetidos em excesso' };
    const h = this.hash(text);
    const list = (this.recent.get(key) ?? []).filter((e) => now - e.at < this.windowMs);
    const same = list.filter((e) => e.h === h).length;
    list.push({ h, at: now });
    this.recent.set(key, list.slice(-10));
    if (same + 1 >= this.repeatLimit) return { spam: true, reason: 'Mensagem repetida' };
    return { spam: false };
  }
}
