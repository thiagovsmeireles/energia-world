import { ACHIEVEMENTS } from '@energia/game-core';
import { sectorInfo } from '@energia/shared';
import { Modal, button, el, formatCoins } from '../dom';
import { shellState } from '../state';
import { openCharacterModal } from '../character';

function progressBar(ratio: number): HTMLElement {
  const bar = el('div', { class: 'ew-xp', ariaHidden: 'true' });
  const fill = el('i');
  fill.style.width = `${Math.min(100, Math.max(0, Math.round(ratio * 100)))}%`;
  bar.append(fill);
  return bar;
}

/**
 * Perfil do jogador: nível, XP, moedas, conquistas, histórico de missões e atalho para
 * trocar de setor/função. Todo número vem do servidor; a interface não recalcula nada.
 */
export function openProfile(root: HTMLElement): Modal {
  const modal = new Modal(root, {
    title: 'Meu personagem',
    eyebrow: 'Perfil e conquistas',
    subtitle: 'Seu progresso fica na conta. Você pode trocar de setor quando quiser sem perder nada.',
    wide: true,
    className: 'ew-modal--profile',
  });

  const render = () => {
    modal.body.replaceChildren();
    const me = shellState.me;
    if (!me) {
      modal.body.append(
        el('p', { class: 'ew-empty', text: 'Entre na sua conta para salvar XP e missões, ou personalize seu visual (Masculino / Feminino) agora mesmo.' }),
        button('👤 Personalizar gênero e aparência', () => {
          modal.close();
          openCharacterModal(root);
        }, { class: 'ew-btn--primary' }),
      );
      return;
    }
    const { profile, progress, user } = me;
    const sector = profile.sector ? sectorInfo(profile.sector) : null;
    const info = progress.levelInfo;

    const head = el('div', { class: 'ew-card' });
    head.append(
      el('p', { class: 'ew-eyebrow', text: `@${user.username ?? user.nickname}` }),
      el('h3', { text: profile.nickname || user.nickname }),
      el('p', { class: 'ew-small ew-muted', text: sector ? `${sector.icon} ${sector.label} — ${sector.description}` : 'Personagem ainda sem setor definido.' }),
      el('div', { class: 'ew-level-line' },
        el('strong', { text: `Nível ${progress.level}` }),
        progressBar(info?.ratio ?? 0),
        el('span', { class: 'ew-small', text: `${info?.current ?? 0}/${info?.needed ?? 0} XP` }),
      ),
      el('p', { class: 'ew-small', text: `💰 ${formatCoins(progress.coins)} moedas · 🎯 ${progress.completedMissions.length} missão(ões) concluída(s) · 📚 ${progress.consultedDocs.length} documento(s)` }),
    );
    modal.body.append(head);

    const actions = el('div', { class: 'ew-hud-actions' });
    actions.append(
      button('✏️ Trocar setor / aparência', () => {
        modal.close();
        openCharacterModal(root);
      }, { class: 'ew-btn--primary ew-btn--small' }),
    );
    modal.body.append(actions);

    const achievements = el('div', { class: 'ew-achievements' });
    for (const a of ACHIEVEMENTS) {
      const unlocked = progress.achievements.includes(a.id);
      const card = el('article', { class: `ew-achievement ${unlocked ? 'ew-achievement--on' : ''}` });
      card.append(
        el('span', { class: 'ew-achievement-icon', text: unlocked ? a.icon : '🔒', ariaHidden: 'true' }),
        el('div', {},
          el('h4', { text: a.name }),
          el('p', { text: a.description }),
          el('p', { class: 'ew-small ew-muted', text: unlocked ? `Conquistada · +${a.coins} moedas` : `Recompensa: ${a.coins} moedas` }),
        ),
      );
      achievements.append(card);
    }
    modal.body.append(el('h3', { class: 'ew-section-title', text: `Conquistas (${progress.achievements.length}/${ACHIEVEMENTS.length})` }), achievements);

    if (progress.results.length) {
      const list = el('div', { class: 'ew-mission-list' });
      for (const r of [...progress.results].slice(-8).reverse()) {
        const item = el('div', { class: 'ew-mission-item' });
        item.append(
          el('div', {},
            el('h4', { text: r.missionId }),
            el('p', { class: 'ew-small ew-muted', text: `${r.outcome} · ${r.score} pts · +${r.xp} XP · ${new Date(r.completedAt).toLocaleDateString('pt-BR')}` }),
          ),
          el('span', { class: `ew-pill ${r.outcome === 'SUCESSO' ? 'ew-pill--ok' : r.outcome === 'PARCIAL' ? 'ew-pill--warn' : 'ew-pill--off'}`, text: r.outcome }),
        );
        list.append(item);
      }
      modal.body.append(el('h3', { class: 'ew-section-title', text: 'Últimas missões' }), list);
    }

    if (progress.unlocks.length) {
      modal.body.append(
        el('h3', { class: 'ew-section-title', text: 'Conquistas de loja' }),
        el('p', { class: 'ew-small ew-muted', text: progress.unlocks.map((u) => u.replace(/^(vehicle|item|visual):/, '')).join(' · ') }),
      );
    }

    if (sector) {
      modal.body.append(
        el('p', { class: 'ew-small ew-muted', text: `Missão inicial do setor: ${sector.startMission}. Regiões recomendadas: ${sector.recommendedMissions.map((m) => m).join(', ')}.` }),
      );
    }
  };

  render();
  modal.footer.append(
    el('p', { class: 'ew-small ew-muted', text: 'Progresso validado pelo servidor.' }),
    button('Fechar', () => modal.close(), { class: 'ew-btn--ghost' }),
  );
  return modal;
}
