import type { Direction, RegionId } from '@energia/shared';

/**
 * Barramento de eventos TIPADO do mundo. É o ponto de extensão da ETAPA 2 (interface):
 * painéis, diálogos e rastreador de missões assinam estes eventos; o mundo nunca importa a UI.
 * Nenhum evento carrega XP/resultado: o servidor (API) é a única fonte de progresso.
 */

export type InteractionKind = 'npc' | 'object' | 'structure' | 'vehicle' | 'building' | 'pole';

export interface InteractionTargetInfo {
  kind: InteractionKind;
  id: string;
  label: string;
  verb: string;
}

export type PropMap = Record<string, string | number | boolean>;

export interface GameEvents {
  /** Cena pronta para uso (mundo carregado ou título exibido). */
  'game:ready': { mode: 'title' | 'world' };
  'scene:changed': { scene: 'boot' | 'title' | 'world' | 'interior' };
  /** Região carregada (também na primeira entrada: from = null). */
  'region:changed': { region: RegionId; from: RegionId | null; spawn: string };
  'interior:enter': { buildingId: string; label: string; kind: string; region: RegionId };
  'interior:exit': { buildingId: string; label: string; region: RegionId };
  'player:moved': {
    x: number;
    y: number;
    dir: Direction;
    moving: boolean;
    region: RegionId;
    vehicle?: { id: string; angle: number; role: 'driver' | 'passenger'; seat: number; driverId?: string } | null;
  };
  /** E sobre um NPC. `npcId` é o id de @energia/game-core (NPCS). */
  'interact:npc': { npcId: string; name: string; role: string };
  /** E sobre um objeto interativo ou porta de prédio (`kind`). `action` vem do mapa Tiled. */
  'interact:object': { name: string; action: string; label: string; kind: 'object' | 'building'; props: PropMap };
  /** E sobre uma estrutura inspecionável (abre o visualizador técnico na etapa 2). */
  'inspect:structure': { structureId: string; label: string };
  /** E sobre qualquer poste da rede (ficha técnica + manutenção jogável). */
  'inspect:pole': {
    poleId: string;
    poleCode: string;
    structureCode: string;
    region: RegionId;
    voltage: string;
    circuit: string;
    poleSpec: string;
    defectId?: string;
    notes?: string;
    label: string;
  };
  'pole:repaired': { poleId: string; poleCode: string; defectId: string };
  'poi:enter': { name: string; label: string; region: RegionId };
  'poi:exit': { name: string; label: string; region: RegionId };
  'vehicle:enter': { vehicleId: string };
  'vehicle:exit': { vehicleId: string };
  'vehicle:passengers': { vehicleId: string; names: string[]; max: number };
  'portal:use': { from: RegionId; to: RegionId; spawn: string };
  /** Alvo de interação atual (null = nenhum): útil para dicas de teclas na interface. */
  'target:changed': { target: InteractionTargetInfo | null };
  'input:lock-changed': { locked: boolean; reasons: string[] };
  'vehicle:crash': { vehicleId: string; impact: number };
  'vitals:changed': { hp: number; maxHp: number; hunger: number; maxHunger: number; lowHp: boolean; lowHunger: boolean; fainted: boolean };
  'vitals:damaged': { amount: number; reason: string; hp: number };
  'vitals:healed': { amount: number; reason: string; hp: number };
  'vitals:ate': { foodId: string; label: string; hunger: number; hp: number };
  'vitals:fainted': { reason: string };
  'tournament:open': { tab?: 'arena' | 'ranking' };
  'tournament:start-race': { official: boolean; windowKey: string };
  'tournament:race-finished': {
    elapsedMs: number;
    score: number;
    official: boolean;
    windowKey: string;
    aborted?: boolean;
  };
}

export type GameEventName = keyof GameEvents;
type Handler<T> = (payload: T) => void;

export class TypedEmitter<E extends object> {
  private handlers = new Map<keyof E, Set<Handler<never>>>();
  private any = new Set<(name: keyof E, payload: E[keyof E]) => void>();

  on<K extends keyof E>(name: K, fn: Handler<E[K]>): () => void {
    let set = this.handlers.get(name);
    if (!set) { set = new Set(); this.handlers.set(name, set); }
    set.add(fn as Handler<never>);
    return () => this.off(name, fn);
  }

  once<K extends keyof E>(name: K, fn: Handler<E[K]>): () => void {
    const off = this.on(name, (p) => { off(); fn(p); });
    return off;
  }

  off<K extends keyof E>(name: K, fn: Handler<E[K]>): void {
    this.handlers.get(name)?.delete(fn as Handler<never>);
  }

  /** Observa todos os eventos (log de testes/diagnóstico). */
  onAny(fn: (name: keyof E, payload: E[keyof E]) => void): () => void {
    this.any.add(fn);
    return () => { this.any.delete(fn); };
  }

  emit<K extends keyof E>(name: K, payload: E[K]): void {
    for (const fn of [...(this.handlers.get(name) ?? [])]) {
      try { (fn as Handler<E[K]>)(payload); } catch (err) { reportHandlerError(String(name), err); }
    }
    for (const fn of [...this.any]) {
      try { fn(name, payload); } catch (err) { reportHandlerError('*', err); }
    }
  }

  clear(): void {
    this.handlers.clear();
    this.any.clear();
  }
}

function reportHandlerError(event: string, err: unknown) {
  // Um assinante com erro não pode derrubar o loop do jogo.
  queueMicrotask(() => { throw new Error(`Erro no assinante do evento "${event}": ${err instanceof Error ? err.message : String(err)}`); });
}

export const gameEvents = new TypedEmitter<GameEvents>();
