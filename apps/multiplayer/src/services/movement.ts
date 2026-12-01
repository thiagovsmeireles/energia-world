import { LIMITS } from '@energia/shared';
import { getVehicle } from '@energia/game-core';

/**
 * Validação de velocidade baseada no RELÓGIO DO SERVIDOR.
 *
 * Cada jogador tem um "orçamento de deslocamento" (px) que cresce com o tempo real decorrido
 * entre mensagens, à taxa maxSpeed × tolerância, até um teto (rajada curta + folga fixa).
 * Cada movimento aceito consome a distância percorrida. Isso tolera jitter/agrupamento de
 * pacotes da rede, mas impede velocidade sustentada acima de maxSpeed × tolerância.
 */
export const SPEED_TOLERANCE = 1.35;
/** Segundos de deslocamento acumuláveis (absorve rajadas após atraso de rede). */
export const BURST_SECONDS = 0.5;
/** Folga fixa em px (arredondamentos e pequenas diferenças de simulação). */
export const SLACK_PX = 16;

export class MovementBudget {
  private budget = Number.POSITIVE_INFINITY;
  private last: number;

  constructor(now: number) {
    this.last = now;
  }

  /** Reinicia após spawn/reconexão. */
  reset(now: number): void {
    this.budget = Number.POSITIVE_INFINITY;
    this.last = now;
  }

  /** Tenta consumir `dist` px sob a velocidade máxima informada. Só consome se aceito. */
  tryConsume(dist: number, maxSpeedPxPerSec: number, now: number): boolean {
    const ratePerMs = (maxSpeedPxPerSec * SPEED_TOLERANCE) / 1000;
    const cap = maxSpeedPxPerSec * SPEED_TOLERANCE * BURST_SECONDS + SLACK_PX;
    const elapsed = Math.max(0, now - this.last);
    this.last = now;
    this.budget = Math.min(cap, this.budget + elapsed * ratePerMs);
    if (dist > this.budget) return false;
    this.budget -= dist;
    return true;
  }
}

/** Velocidade máxima conforme o meio de locomoção (a pé ou veículo em uso). */
export function maxSpeedFor(vehicleId: string): number {
  if (!vehicleId) return LIMITS.maxSpeedPxPerSec;
  return getVehicle(vehicleId)?.maxSpeed ?? LIMITS.maxSpeedPxPerSec;
}
