import { describe, expect, it } from 'vitest';
import type { PlayerProgress } from '@energia/shared';
import { itemOwned, priceFor, purchase, shopItem, SHOP_ITEMS } from './economy';
import { newProgress } from './progression';

const base = (coins: number): PlayerProgress => ({ ...newProgress('u1'), coins });

describe('economia', () => {
  it('todo item tem id único, preço positivo e ícone', () => {
    expect(new Set(SHOP_ITEMS.map((i) => i.id)).size).toBe(SHOP_ITEMS.length);
    for (const i of SHOP_ITEMS) {
      expect(i.price).toBeGreaterThan(0);
      expect(i.icon.length).toBeGreaterThan(0);
      expect(i.name.length).toBeGreaterThan(0);
    }
  });

  it('preço de upgrade cresce por nível', () => {
    const botas = shopItem('upgrade-botas')!;
    expect(priceFor(botas, 0)).toBe(150);
    expect(priceFor(botas, 1)).toBe(240);
    expect(priceFor(botas, 2)).toBe(330);
  });

  it('compra upgrade respeita saldo, posse e nível máximo', () => {
    let p = base(150);
    const first = purchase(p, 'upgrade-botas', null);
    expect(first.error).toBeUndefined();
    p = first.progress;
    expect(p.coins).toBe(0);
    expect(p.upgrades['upgrade-botas']).toBe(1);
    expect(purchase(p, 'upgrade-botas', null).error).toBe('insufficient');
    p = { ...p, coins: 10000 };
    p = purchase(p, 'upgrade-botas', null).progress;
    p = purchase(p, 'upgrade-botas', null).progress;
    expect(p.upgrades['upgrade-botas']).toBe(3);
    expect(purchase(p, 'upgrade-botas', null).error).toBe('owned');
  });

  it('posse única de veículo não pode ser comprada duas vezes', () => {
    let p = base(1000);
    p = purchase(p, 'veiculo-moto', null).progress;
    expect(itemOwned(p, 'veiculo-moto')).toBe(true);
    expect(purchase(p, 'veiculo-moto', null).error).toBe('owned');
    expect(p.unlocks).toEqual(['vehicle:veiculo-moto']);
  });

  it('item de setor é bloqueado para outros setores', () => {
    const p = base(1000);
    expect(purchase(p, 'visual-uniforme-seguranca', 'ELETRICISTA').error).toBe('locked');
    expect(purchase(p, 'visual-uniforme-seguranca', null).error).toBe('locked');
    const ok = purchase(p, 'visual-uniforme-seguranca', 'SEGURANCA_TRABALHO');
    expect(ok.error).toBeUndefined();
    expect(ok.progress.coins).toBe(880);
  });

  it('nunca deixa o saldo negativo', () => {
    const p = base(10);
    const out = purchase(p, 'veiculo-guindauto', null);
    expect(out.error).toBe('insufficient');
    expect(out.progress.coins).toBe(10);
  });
});
