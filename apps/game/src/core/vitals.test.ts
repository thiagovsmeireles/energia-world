import { describe, expect, it } from 'vitest';
import { FOOD_ITEMS, VitalsStore } from './vitals';

describe('VitalsStore (vida, dano e alimentação)', () => {
  it('inicia com vida e alimentação cheias e kit de lanches', () => {
    const store = new VitalsStore(false);
    const snap = store.snapshot();
    expect(snap.hp).toBe(100);
    expect(snap.hunger).toBe(100);
    expect(snap.fainted).toBe(false);
    expect(snap.snacks.agua).toBeGreaterThan(0);
    expect(snap.snacks.marmita).toBeGreaterThan(0);
  });

  it('reduz alimentação com movimento e causa dano por exaustão quando zera', () => {
    const store = new VitalsStore(false);
    store.tick(40, { moving: true, running: true, driving: false });
    expect(store.snapshot().hunger).toBeLessThan(80);

    // Zera a fome e verifica perda gradual de HP
    store.tick(200, { moving: true, running: true, driving: false });
    expect(store.snapshot().hunger).toBe(0);
    expect(store.snapshot().hp).toBeLessThan(100);
  });

  it('aplica cooldown de dano e dispara desmaio + recuperação clínica', () => {
    const store = new VitalsStore(false);
    expect(store.damage(40, 'colisao', 1000)).toBe(true);
    expect(store.damage(40, 'colisao', 1500)).toBe(false); // dentro do cooldown
    expect(store.snapshot().hp).toBe(60);

    expect(store.damage(65, 'colisao', 3000)).toBe(true);
    expect(store.snapshot().hp).toBe(0);
    expect(store.snapshot().fainted).toBe(true);

    store.reviveAtClinic();
    expect(store.snapshot().fainted).toBe(false);
    expect(store.snapshot().hp).toBe(65);
    expect(store.snapshot().hunger).toBeGreaterThanOrEqual(45);
  });

  it('consome lanche da mochila para restaurar alimentação e vida', () => {
    const store = new VitalsStore(false);
    store.damage(40, 'teste', 1000);
    store.tick(60, { moving: true, running: true, driving: false });
    const before = store.snapshot();

    const ok = store.eat('marmita');
    expect(ok).toBe(true);
    const after = store.snapshot();
    expect(after.snacks.marmita).toBe(before.snacks.marmita - 1);
    expect(after.hp).toBeGreaterThan(before.hp);
    expect(after.hunger).toBeGreaterThan(before.hunger);
    expect(FOOD_ITEMS.length).toBeGreaterThanOrEqual(4);
  });
});
