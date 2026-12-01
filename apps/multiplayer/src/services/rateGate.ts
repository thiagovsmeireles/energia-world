/**
 * Limitador de taxa por janela deslizante (em memória, por sessão).
 * Guarda no máximo `max` instantes; custo O(max) por chamada.
 */
export class RateGate {
  private readonly hits: number[] = [];

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** true se o evento é permitido (e o registra); false se excedeu a taxa. */
  allow(now: number): boolean {
    const limit = now - this.windowMs;
    while (this.hits.length > 0 && this.hits[0] <= limit) this.hits.shift();
    if (this.hits.length >= this.max) return false;
    this.hits.push(now);
    return true;
  }
}

/** Conjunto de limitadores de uma sessão (valores definidos pelo protocolo/spec). */
export interface SessionGates {
  move: RateGate;
  chat: RateGate;
  emote: RateGate;
  appearance: RateGate;
  vehicle: RateGate;
  block: RateGate;
  report: RateGate;
  coop: RateGate;
  presence: RateGate;
}

export function createGates(): SessionGates {
  return {
    // ~20 mensagens/s com folga para jitter de rede
    move: new RateGate(25, 1000),
    // proteção grosseira contra inundação (a moderação de spam é do ChatModerator)
    chat: new RateGate(20, 10_000),
    emote: new RateGate(2, 3000),
    appearance: new RateGate(3, 10_000),
    vehicle: new RateGate(5, 5000),
    block: new RateGate(10, 10_000),
    report: new RateGate(3, 60_000),
    coop: new RateGate(10, 5000),
    presence: new RateGate(4, 5000),
  };
}
