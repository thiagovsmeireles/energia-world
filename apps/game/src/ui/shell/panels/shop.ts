import type { ShopCategory, ShopItemView, ShopView } from '@energia/contracts';
import { ApiClientError, api } from '../../../net/api';
import { Modal, button, clearNode, el, formatCoins, toast } from '../dom';
import { shellState } from '../state';

const LABELS: Record<ShopCategory, string> = {
  upgrade: 'Upgrades',
  veiculo: 'Veículos',
  visual: 'Visuais',
};

const ICONS: Record<ShopCategory, string> = {
  upgrade: '🛠️',
  veiculo: '🚚',
  visual: '🎽',
};

export interface ShopOptions {
  onClose?: () => void;
}

function priceLabel(item: ShopItemView): string {
  if (item.level > 0 && item.maxLevel !== null) return `Próximo nível · ${formatCoins(item.price)} moedas`;
  return `${formatCoins(item.price)} moedas`;
}

/**
 * Loja do mundo. O servidor decide preço, bloqueio e posse; aqui só mostramos o estado
 * devolvido pela API e atualizamos o progresso com a resposta da compra.
 */
export function openShop(root: HTMLElement, opts: ShopOptions = {}): Modal {
  const modal = new Modal(root, {
    title: 'Loja de campo',
    eyebrow: 'Recompensas e upgrades',
    subtitle: 'Ganhe moedas concluindo missões com segurança. Compras são validadas pelo servidor.',
    wide: true,
    className: 'ew-modal--shop',
    onClose: opts.onClose,
  });

  let view: ShopView | null = null;
  let loading = true;
  let error: string | null = null;
  let filter: ShopCategory | 'all' = 'all';
  let purchasing: string | null = null;

  const tabs = el('div', { class: 'ew-tabs', role: 'tablist', ariaLabel: 'Categorias da loja' });

  const refresh = async () => {
    try {
      view = await api.shop();
      error = null;
      if (shellState.progress && view.coins !== shellState.progress.coins) {
        try {
          shellState.setProgress(await api.progress());
        } catch {
          /* mantém o progresso anterior */
        }
      }
    } catch (e) {
      error = e instanceof ApiClientError ? e.message : 'Não foi possível abrir a loja.';
    } finally {
      loading = false;
      render();
    }
  };

  const buy = async (item: ShopItemView) => {
    if (purchasing) return;
    purchasing = item.id;
    render();
    try {
      const res = await api.purchase(item.id);
      shellState.setProgress(res.progress);
      toast(`${item.name}: compra concluída!`, 'success');
      view = await api.shop();
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : 'Não foi possível concluir a compra.', 'error');
    } finally {
      purchasing = null;
      render();
    }
  };

  const card = (item: ShopItemView): HTMLElement => {
    const box = el('article', { class: `ew-shop-card ${item.owned && item.maxLevel === null ? 'ew-shop-card--owned' : ''}` });
    const head = el('div', { class: 'ew-shop-head' });
    head.append(
      el('span', { class: 'ew-shop-icon', text: item.icon || ICONS[item.category], ariaHidden: 'true' }),
      el('div', {},
        el('h4', { class: 'ew-shop-name', text: item.name }),
        el('p', { class: 'ew-small ew-muted', text: LABELS[item.category] }),
      ),
    );
    box.append(head, el('p', { class: 'ew-shop-desc', text: item.description }));

    const pills = el('div', { class: 'ew-doc-tags' });
    if (item.maxLevel !== null) {
      pills.append(el('span', { class: 'ew-tag', text: `Nível ${item.level}/${item.maxLevel}` }));
      if (item.level >= item.maxLevel) pills.append(el('span', { class: 'ew-pill ew-pill--ok', text: 'Máximo' }));
    }
    if (item.owned && item.maxLevel === null) pills.append(el('span', { class: 'ew-pill ew-pill--ok', text: 'Adquirido' }));
    if (item.locked) pills.append(el('span', { class: 'ew-pill ew-pill--warn', text: item.lockReason ?? 'Bloqueado' }));
    if (!item.locked && item.affordable) pills.append(el('span', { class: 'ew-pill', text: 'Você pode comprar' }));
    box.append(pills);

    const foot = el('div', { class: 'ew-shop-foot' });
    const price = el('span', { class: 'ew-price', text: item.locked ? 'Indisponível' : priceLabel(item) });
    const action = button(
      purchasing === item.id ? 'Comprando…' : item.maxLevel !== null && item.level >= item.maxLevel ? 'Nível máximo' : item.locked ? 'Bloqueado' : item.owned && item.maxLevel === null ? 'Adquirido' : 'Comprar',
      () => void buy(item),
      {
        class: item.affordable && !item.locked ? 'ew-btn--primary ew-btn--small' : 'ew-btn--small',
      },
    );
    action.disabled =
      purchasing !== null ||
      item.locked ||
      !item.affordable ||
      (item.maxLevel !== null && item.level >= item.maxLevel) ||
      (item.owned && item.maxLevel === null);
    foot.append(price, action);
    box.append(foot);
    return box;
  };

  const render = () => {
    clearNode(modal.body);
    for (const b of tabs.querySelectorAll<HTMLButtonElement>('button')) {
      b.setAttribute('aria-selected', String(b.dataset.filter === filter));
    }

    if (loading) {
      modal.body.append(el('p', { class: 'ew-empty', text: 'Abrindo a loja…' }));
      return;
    }
    if (error || !view) {
      modal.body.append(el('p', { class: 'ew-form-error', text: error ?? 'Loja indisponível.' }));
      modal.body.append(button('Tentar de novo', () => void refresh(), { class: 'ew-btn--small' }));
      return;
    }

    const bar = el('div', { class: 'ew-coins-bar' });
    bar.append(el('span', { text: 'Saldo disponível' }), el('strong', { text: `${formatCoins(view.coins)} moedas` }));
    modal.body.append(bar, tabs);

    if (!shellState.authenticated) {
      modal.body.append(el('p', { class: 'ew-empty', text: 'Entre na sua conta para comprar e guardar suas moedas.' }));
      return;
    }

    const items = view.items.filter((i) => filter === 'all' || i.category === filter);
    if (!items.length) {
      modal.body.append(el('p', { class: 'ew-empty', text: 'Nada nesta categoria ainda.' }));
      return;
    }
    const grid = el('div', { class: 'ew-shop-grid' });
    for (const item of items) grid.append(card(item));
    modal.body.append(grid);
    modal.body.append(
      el('p', {
        class: 'ew-small ew-muted',
        text: 'Upgrades e veículos são ilustrativos: representam sua evolução no jogo, sem instruções reais de operação.',
      }),
    );
  };

  const addTab = (id: ShopCategory | 'all', label: string) => {
    const b = el('button', { class: 'ew-tab', type: 'button', role: 'tab', text: label });
    b.dataset.filter = id;
    b.addEventListener('click', () => {
      filter = id;
      render();
    });
    tabs.append(b);
  };
  addTab('all', 'Tudo');
  addTab('upgrade', `🛠️ ${LABELS.upgrade}`);
  addTab('veiculo', `🚚 ${LABELS.veiculo}`);
  addTab('visual', `🎽 ${LABELS.visual}`);

  modal.footer.append(
    button('Atualizar', () => void refresh(), { class: 'ew-btn--ghost' }),
    button('Fechar', () => modal.close(), { class: 'ew-btn--ghost' }),
  );

  if (shellState.authenticated) void refresh();
  else {
    loading = false;
    render();
  }
  return modal;
}
