import type { PlayerProgress, SectorId } from '@energia/shared';

/**
 * ECONOMIA DO MUNDO — moedas, loja e upgrades.
 *
 * Regras: o servidor é a única fonte de verdade (missões/conquistas creditam moedas).
 * O cliente apenas envia "quero comprar X"; o servidor valida saldo, posse e setor.
 * Tudo é demonstrativo: os itens são ilustrativos e não representam equipamentos reais.
 */

export type ShopCategory = 'upgrade' | 'veiculo' | 'visual';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  /** Preço base em moedas. Upgrades ficam mais caros por nível (ver priceFor). */
  price: number;
  icon: string;
  /** Somente para upgrades. */
  maxLevel?: number;
  /** Item exclusivo do setor (bloqueado para os demais). */
  sector?: SectorId;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'upgrade-botas', name: 'Botas de campo+', description: 'Melhora o conforto e a firmeza nos deslocamentos (ilustrativo).', category: 'upgrade', price: 150, icon: '🥾', maxLevel: 3 },
  { id: 'upgrade-luvas', name: 'Luvas de precisão+', description: 'Aumenta a precisão percebida ao inspecionar componentes (ilustrativo).', category: 'upgrade', price: 120, icon: '🧤', maxLevel: 3 },
  { id: 'upgrade-capacete', name: 'Capacete premium+', description: 'Acabamento e visibilidade melhores no personagem (ilustrativo).', category: 'upgrade', price: 180, icon: '⛑️', maxLevel: 2 },
  { id: 'upgrade-cinto', name: 'Cinto de ferramentas+', description: 'Mais espaço para ferramentas de demonstração (ilustrativo).', category: 'upgrade', price: 100, icon: '🧰', maxLevel: 3 },
  { id: 'veiculo-moto', name: 'Moto de apoio', description: 'Deslocamento rápido pela Vila (direção simplificada).', category: 'veiculo', price: 250, icon: '🏍️' },
  { id: 'veiculo-caminhonete', name: 'Caminhonete operacional', description: 'Veículo de apoio para equipes de campo.', category: 'veiculo', price: 400, icon: '🛻' },
  { id: 'veiculo-cesto', name: 'Caminhão com cesto aéreo', description: 'Equipamento de elevação para treinos de altura (ilustrativo).', category: 'veiculo', price: 700, icon: '🚛' },
  { id: 'veiculo-guindauto', name: 'Caminhão com guindauto', description: 'Movimentação de cargas em cenários de treino.', category: 'veiculo', price: 900, icon: '🏗️' },
  { id: 'kit-sinalizacao', name: 'Kit de sinalização', description: 'Cones e placas para cenários de treino (visual).', category: 'visual', price: 200, icon: '🚧' },
  { id: 'radio-digital', name: 'Rádio digital', description: 'Comunicação de equipe no mundo (visual).', category: 'visual', price: 150, icon: '📻' },
  { id: 'visual-uniforme-eletricista', name: 'Uniforme Eletricista', description: 'Uniforme temático do setor de redes.', category: 'visual', price: 120, icon: '⚡', sector: 'ELETRICISTA' },
  { id: 'visual-uniforme-seguranca', name: 'Uniforme Segurança', description: 'Uniforme temático do setor de segurança do trabalho.', category: 'visual', price: 120, icon: '🦺', sector: 'SEGURANCA_TRABALHO' },
  { id: 'visual-uniforme-engenharia', name: 'Uniforme Engenharia', description: 'Uniforme temático do setor de projetos.', category: 'visual', price: 120, icon: '📐', sector: 'ENGENHEIRO' },
  { id: 'visual-uniforme-operacao', name: 'Uniforme Operação', description: 'Uniforme temático da operação de subestação.', category: 'visual', price: 120, icon: '🏭', sector: 'OPERADOR_SUBESTACAO' },
];

/** Moedas concedidas ao desbloquear cada conquista. */
export const ACHIEVEMENT_COINS: Record<string, number> = {
  primeiro_passo: 25,
  seguranca_primeiro: 40,
  leitor: 30,
  explorador: 50,
  aprender_com_erro: 35,
  nivel5: 100,
  equipe: 80,
};

export function shopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

export function itemOwned(p: PlayerProgress, itemId: string): boolean {
  const item = shopItem(itemId);
  if (!item) return false;
  if (item.category === 'upgrade') return (p.upgrades?.[itemId] ?? 0) > 0;
  return (p.unlocks ?? []).includes(`vehicle:${itemId}`) || (p.unlocks ?? []).includes(`item:${itemId}`) || (p.unlocks ?? []).includes(`visual:${itemId}`);
}

export function itemLevel(p: PlayerProgress, itemId: string): number {
  return Math.max(0, Math.floor(p.upgrades?.[itemId] ?? 0));
}

/** Preço do próximo nível: base * (1 + 0,6 * nível atual). */
export function priceFor(item: ShopItem, level: number): number {
  return Math.round(item.price * (1 + 0.6 * Math.max(0, level)));
}

export type PurchaseError = 'unknown' | 'locked' | 'owned' | 'insufficient';

/**
 * Compra pura (sem I/O): retorna o novo progresso ou um erro de domínio.
 * Nunca deixa o saldo negativo.
 */
export function purchase(p: PlayerProgress, itemId: string, sector: SectorId | null): { progress: PlayerProgress; error?: PurchaseError } {
  const item = shopItem(itemId);
  if (!item) return { progress: p, error: 'unknown' };
  if (item.sector && item.sector !== sector) return { progress: p, error: 'locked' };

  const level = itemLevel(p, itemId);
  if (item.category === 'upgrade') {
    if (level >= (item.maxLevel ?? 1)) return { progress: p, error: 'owned' };
  } else if (itemOwned(p, itemId)) {
    return { progress: p, error: 'owned' };
  }

  const price = priceFor(item, level);
  if ((p.coins ?? 0) < price) return { progress: p, error: 'insufficient' };

  const next: PlayerProgress = {
    ...p,
    coins: (p.coins ?? 0) - price,
    unlocks: [...(p.unlocks ?? [])],
    upgrades: { ...(p.upgrades ?? {}) },
  };
  if (item.category === 'upgrade') next.upgrades[itemId] = level + 1;
  else next.unlocks.push(item.category === 'veiculo' ? `vehicle:${itemId}` : `item:${itemId}`);
  return { progress: next };
}
