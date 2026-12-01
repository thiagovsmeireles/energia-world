import { audio } from '../../../audio/AudioService';
import { FOOD_ITEMS, vitals, type FoodId } from '../../../core/vitals';
import { Modal, button, clearNode, el, toast } from '../dom';
import { pixelIcon, type PixelIconName } from '../pixelIcons';

export interface SnacksOptions {
  /** 'bag' usa a mochila do jogador; 'cafeteria' (Copa/Refeitório) oferece grátis e reabastece. */
  mode?: 'bag' | 'cafeteria';
}

const FOOD_ICON: Record<FoodId, PixelIconName> = {
  agua: 'water',
  fruta: 'food',
  lanche: 'snack',
  marmita: 'snack',
};

/** Mochila de lanches / Copa para manter alimentação e recuperar vida. */
export function openSnacksModal(root: HTMLElement, options: SnacksOptions = {}): Modal {
  const isCafeteria = options.mode === 'cafeteria';
  const modal = new Modal(root, {
    title: isCafeteria ? 'Copa e Refeitório' : 'Alimentação e Lanches',
    eyebrow: isCafeteria ? 'Base Operacional · Pausa Segura' : 'Mochila do Colaborador',
    subtitle: isCafeteria
      ? 'Faça sua refeição gratuitamente e leve lanches para o serviço em campo.'
      : 'Alimente-se para evitar fadiga e recuperar sua disposição.',
    autoFocus: 'close',
  });

  const stage = el('div', { class: 'ew-form' });
  modal.body.append(stage);

  const render = () => {
    clearNode(stage);
    const snap = vitals.snapshot();

    const bars = el('div', { class: 'ew-clinic-bars' });
    const hpFill = el('i');
    hpFill.style.width = `${snap.hp}%`;
    hpFill.style.background = 'linear-gradient(90deg, #d93c3c, #ff6f6f)';
    const hungerFill = el('i');
    hungerFill.style.width = `${snap.hunger}%`;
    hungerFill.style.background = 'linear-gradient(90deg, #d9821f, #f5c74e)';

    bars.append(
      el(
        'div',
        { class: 'ew-clinic-stat' },
        el(
          'div',
          { class: 'ew-clinic-stat-head' },
          el('span', {}, pixelIcon('heart', 14), document.createTextNode(' Vida (HP)')),
          el('span', { text: `${snap.hp}/${snap.maxHp}` }),
        ),
        el('div', { class: 'ew-clinic-bar' }, hpFill),
      ),
      el(
        'div',
        { class: 'ew-clinic-stat' },
        el(
          'div',
          { class: 'ew-clinic-stat-head' },
          el('span', {}, pixelIcon('food', 14), document.createTextNode(' Alimentação')),
          el('span', { text: `${snap.hunger}/${snap.maxHunger}` }),
        ),
        el('div', { class: 'ew-clinic-bar' }, hungerFill),
      ),
    );

    const grid = el('div', { class: 'ew-snack-grid' });
    for (const item of FOOD_ITEMS) {
      const qty = snap.snacks[item.id] ?? 0;
      const card = el('article', { class: 'ew-snack-card' });
      const head = el(
        'div',
        { class: 'ew-snack-head' },
        pixelIcon(FOOD_ICON[item.id], 22),
        el('strong', { text: item.label }),
        el('span', { class: 'ew-snack-qty', text: isCafeteria ? 'Copa' : `x${qty}` }),
      );
      const desc = el('p', { class: 'ew-small ew-muted', text: item.description });
      const gain = el('p', {
        class: 'ew-small',
        text: `+${item.hungerRestore} Alimentação · +${item.hpRestore} Vida`,
      });

      const actionBtn = button(
        isCafeteria ? 'Servir-se' : qty > 0 ? 'Consumir' : 'Sem estoque',
        () => {
          if (isCafeteria) {
            vitals.eatFree(item.id);
            audio.play('eat');
            toast(`Você consumiu ${item.label}.`, 'success');
          } else if (vitals.eat(item.id)) {
            audio.play('eat');
            toast(`Você consumiu ${item.label}.`, 'success');
          }
          render();
        },
        {
          class: isCafeteria ? 'ew-btn--green ew-btn--small' : 'ew-btn--primary ew-btn--small',
          disabled: !isCafeteria && qty <= 0,
        },
      );
      card.append(head, desc, gain, actionBtn);
      grid.append(card);
    }

    stage.append(bars, grid);
    if (isCafeteria) {
      stage.append(
        button('Reabastecer mochila para o turno', () => {
          vitals.restockStarterSnacks();
          audio.play('success');
          toast('Mochila reabastecida com água, frutas e lanches!', 'success');
          render();
        }, { class: 'ew-btn--primary' }),
      );
    }
  };

  render();
  modal.footer.append(button('Fechar', () => modal.close(), { class: 'ew-btn--ghost' }));
  return modal;
}
