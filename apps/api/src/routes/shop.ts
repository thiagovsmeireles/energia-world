import { API, type PurchaseResponse, type ShopItemView, type ShopView } from '@energia/contracts';
import { SHOP_ITEMS, itemLevel, itemOwned, priceFor, purchase } from '@energia/game-core';
import { sectorInfo } from '@energia/shared';
import { z } from 'zod';
import { conflict, domainError, notFound } from '../lib/errors';
import { parse } from '../lib/validation';
import { getProfileRow } from '../repos/profiles';
import { getProgress, saveProgress } from '../repos/progress';
import { buildProgressView } from '../services/progress';
import type { RouteModule } from './types';

const PurchaseBody = z.object({ itemId: z.string().trim().min(1).max(80) });

/**
 * Loja do mundo: catálogo + compra atômica.
 * Moedas nunca vêm do cliente; o preço e a posse são calculados no servidor.
 */
export const registerShopRoutes: RouteModule = (app, ctx, g) => {
  const auth = { preHandler: g.authenticate };

  app.get(API.shop.list, auth, async (req): Promise<ShopView> => {
    const rec = await getProgress(ctx.db, req.auth.user.id);
    if (!rec) throw notFound('Progresso não encontrado.');
    const profile = await getProfileRow(ctx.db, req.auth.user.id);
    const sector = profile?.sector ?? null;
    const items: ShopItemView[] = SHOP_ITEMS.map((item) => {
      const level = itemLevel(rec.progress, item.id);
      const maxed = item.category === 'upgrade' && level >= (item.maxLevel ?? 1);
      const owned = item.category === 'upgrade' ? maxed : itemOwned(rec.progress, item.id);
      const price = priceFor(item, level);
      const locked = Boolean(item.sector && item.sector !== sector);
      return {
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        price,
        icon: item.icon,
        maxLevel: item.maxLevel ?? null,
        level,
        owned,
        affordable: rec.progress.coins >= price,
        locked,
        lockReason: locked && item.sector ? `Exclusivo do setor ${sectorInfo(item.sector).label}.` : null,
        sector: item.sector ?? null,
      };
    });
    return { coins: rec.progress.coins, items };
  });

  app.post(API.shop.purchase, auth, async (req): Promise<PurchaseResponse> => {
    const body = parse(PurchaseBody, req.body);
    return ctx.db.transaction(async (tx) => {
      const rec = await getProgress(tx, req.auth.user.id, true);
      if (!rec) throw notFound('Progresso não encontrado.');
      const profile = await getProfileRow(tx, req.auth.user.id);
      const out = purchase(rec.progress, body.itemId, profile?.sector ?? null);
      if (out.error === 'unknown') throw domainError('Item inexistente.');
      if (out.error === 'locked') throw domainError('Este item é exclusivo de outro setor.');
      if (out.error === 'owned') throw conflict('Você já possui este item.');
      if (out.error === 'insufficient') throw conflict('Moedas insuficientes para esta compra.');
      await saveProgress(tx, out.progress);
      return { itemId: body.itemId, progress: await buildProgressView(tx, out.progress) };
    });
  });
};
