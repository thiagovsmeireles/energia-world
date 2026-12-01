import { gameEvents } from './events';

export type FoodId = 'agua' | 'fruta' | 'lanche' | 'marmita';

export interface FoodItem {
  id: FoodId;
  label: string;
  description: string;
  hungerRestore: number;
  hpRestore: number;
}

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: 'agua',
    label: 'Água Mineral',
    description: 'Mantém a hidratação durante vistorias ao sol.',
    hungerRestore: 15,
    hpRestore: 5,
  },
  {
    id: 'fruta',
    label: 'Fruta da Estação',
    description: 'Energia leve para não bater fadiga em campo.',
    hungerRestore: 25,
    hpRestore: 10,
  },
  {
    id: 'lanche',
    label: 'Pão de Queijo & Café',
    description: 'Clássico da copa antes da saída da equipe.',
    hungerRestore: 35,
    hpRestore: 15,
  },
  {
    id: 'marmita',
    label: 'Marmita Balanceada',
    description: 'Refeição completa para recuperar o turno inteiro.',
    hungerRestore: 60,
    hpRestore: 25,
  },
];

export interface VitalsSnapshot {
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  snacks: Record<FoodId, number>;
  lowHp: boolean;
  lowHunger: boolean;
  fainted: boolean;
}

export interface ActivityInput {
  moving: boolean;
  running: boolean;
  driving: boolean;
  resting?: boolean;
}

const STORAGE_KEY = 'energia.vitals.v1';
const MAX_STAT = 100;
const DAMAGE_COOLDOWN_MS = 1200;

const STARTER_SNACKS: Record<FoodId, number> = {
  agua: 2,
  fruta: 2,
  lanche: 1,
  marmita: 1,
};

function clamp(v: number, min = 0, max = MAX_STAT): number {
  return Math.max(min, Math.min(max, v));
}

export class VitalsStore {
  private hp = MAX_STAT;
  private hunger = MAX_STAT;
  private fainted = false;
  private snacks: Record<FoodId, number> = { ...STARTER_SNACKS };
  private lastDamageByReason = new Map<string, number>();
  private starvationAcc = 0;
  private listeners = new Set<(snap: VitalsSnapshot) => void>();

  constructor(private readonly persist = true) {
    if (persist) this.load();
  }

  snapshot(): VitalsSnapshot {
    const hp = Math.round(this.hp);
    const hunger = Math.round(this.hunger);
    return {
      hp,
      maxHp: MAX_STAT,
      hunger,
      maxHunger: MAX_STAT,
      snacks: { ...this.snacks },
      lowHp: hp <= 30,
      lowHunger: hunger <= 25,
      fainted: this.fainted,
    };
  }

  subscribe(fn: (snap: VitalsSnapshot) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const snap = this.snapshot();
    if (this.persist) this.save();
    gameEvents.emit('vitals:changed', {
      hp: snap.hp,
      maxHp: snap.maxHp,
      hunger: snap.hunger,
      maxHunger: snap.maxHunger,
      lowHp: snap.lowHp,
      lowHunger: snap.lowHunger,
      fainted: snap.fainted,
    });
    for (const fn of this.listeners) fn(snap);
  }

  private load() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<VitalsSnapshot>;
      if (typeof data.hp === 'number' && Number.isFinite(data.hp)) this.hp = clamp(data.hp, 1, MAX_STAT);
      if (typeof data.hunger === 'number' && Number.isFinite(data.hunger)) this.hunger = clamp(data.hunger, 0, MAX_STAT);
      if (data.snacks && typeof data.snacks === 'object') {
        for (const item of FOOD_ITEMS) {
          const n = (data.snacks as Record<string, unknown>)[item.id];
          if (typeof n === 'number' && Number.isFinite(n) && n >= 0) {
            this.snacks[item.id] = Math.min(99, Math.floor(n));
          }
        }
      }
    } catch {
      /* armazenamento indisponível */
    }
  }

  private save() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot()));
    } catch {
      /* armazenamento indisponível */
    }
  }

  tick(dtSec: number, activity: ActivityInput): void {
    if (dtSec <= 0 || this.fainted) return;
    const prevHp = Math.round(this.hp);
    const prevHunger = Math.round(this.hunger);

    if (activity.resting) {
      // No Consultório Médico há pequena estabilização gradual
      if (this.hp < 50) this.hp = clamp(this.hp + dtSec * 1.5);
    } else {
      const drain = activity.driving
        ? 0.22
        : activity.moving
          ? activity.running
            ? 0.7
            : 0.38
          : 0.12;
      this.hunger = clamp(this.hunger - drain * dtSec);
    }

    if (this.hunger <= 0 && !activity.resting) {
      this.starvationAcc += dtSec;
      this.hp = clamp(this.hp - 1.4 * dtSec);
      if (this.starvationAcc >= 4) {
        this.starvationAcc = 0;
        if (this.hp <= 0) {
          this.triggerFaint('Exaustão por falta de alimentação');
          return;
        }
      }
    } else {
      this.starvationAcc = 0;
    }

    if (this.hp <= 0) {
      this.triggerFaint('Fadiga severa em serviço');
      return;
    }

    if (Math.round(this.hp) !== prevHp || Math.round(this.hunger) !== prevHunger) {
      this.emit();
    }
  }

  damage(amount: number, reason: string, nowMs = Date.now()): boolean {
    if (amount <= 0 || this.fainted) return false;
    const last = this.lastDamageByReason.get(reason) ?? -Infinity;
    if (nowMs - last < DAMAGE_COOLDOWN_MS) return false;
    this.lastDamageByReason.set(reason, nowMs);

    this.hp = clamp(this.hp - amount);
    const roundedHp = Math.round(this.hp);
    gameEvents.emit('vitals:damaged', { amount: Math.round(amount), reason, hp: roundedHp });

    if (this.hp <= 0) {
      this.triggerFaint(reason);
      return true;
    }
    this.emit();
    return true;
  }

  heal(amount: number, reason = 'Atendimento médico'): void {
    if (amount <= 0) return;
    this.fainted = false;
    this.hp = clamp(this.hp + amount);
    gameEvents.emit('vitals:healed', { amount: Math.round(amount), reason, hp: Math.round(this.hp) });
    this.emit();
  }

  eat(foodId: FoodId): boolean {
    const count = this.snacks[foodId] ?? 0;
    if (count <= 0) return false;
    const item = FOOD_ITEMS.find((f) => f.id === foodId);
    if (!item) return false;

    this.snacks[foodId] = count - 1;
    this.applyFood(item);
    return true;
  }

  eatFree(foodId: FoodId): FoodItem | null {
    const item = FOOD_ITEMS.find((f) => f.id === foodId);
    if (!item) return null;
    this.applyFood(item);
    return item;
  }

  private applyFood(item: FoodItem) {
    this.fainted = false;
    this.hunger = clamp(this.hunger + item.hungerRestore);
    this.hp = clamp(this.hp + item.hpRestore);
    gameEvents.emit('vitals:ate', {
      foodId: item.id,
      label: item.label,
      hunger: Math.round(this.hunger),
      hp: Math.round(this.hp),
    });
    this.emit();
  }

  restockStarterSnacks(): void {
    for (const item of FOOD_ITEMS) {
      this.snacks[item.id] = Math.max(this.snacks[item.id] ?? 0, STARTER_SNACKS[item.id]);
    }
    this.emit();
  }

  reviveAtClinic(): void {
    this.fainted = false;
    this.hp = Math.max(this.hp, 65);
    this.hunger = Math.max(this.hunger, 45);
    this.emit();
  }

  reset(): void {
    this.hp = MAX_STAT;
    this.hunger = MAX_STAT;
    this.fainted = false;
    this.snacks = { ...STARTER_SNACKS };
    this.lastDamageByReason.clear();
    this.starvationAcc = 0;
    this.emit();
  }

  private triggerFaint(reason: string) {
    this.hp = 0;
    this.fainted = true;
    this.emit();
    gameEvents.emit('vitals:fainted', { reason });
  }
}

export const vitals = new VitalsStore(true);
