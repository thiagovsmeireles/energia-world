import { getTournamentStatus } from '@energia/game-core';
import type { InteractionTargetInfo } from '../../core/events';
import { vitals, type VitalsSnapshot } from '../../core/vitals';
import { sectorInfo } from '@energia/shared';
import { button, el, formatCoins, iconButton } from './dom';
import { pixelIcon } from './pixelIcons';
import { shellState } from './state';

export interface HudActions {
  missions(): void;
  tournaments(): void;
  library(): void;
  shop(): void;
  character(): void;
  snacks(): void;
  help(): void;
  chat(): void;
  logout(): void;
  structure(id: string, label: string): void;
}

export interface HudMissionCard {
  title: string;
  text: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface HudHandle {
  element: HTMLElement;
  update(): void;
  setMission(card: HudMissionCard | null): void;
  setContext(target: InteractionTargetInfo | null): void;
  destroy(): void;
}

/** HUD principal no estilo pixel próprio: placa de personagem, barras vitais, ações com ícones em pixel art e missão ativa. */
export function mountHud(root: HTMLElement, actions: HudActions): HudHandle {
  const elRoot = el('div', { class: 'ew-hud ew-ui' });

  const card = el('div', { class: 'ew-hud-card' });
  const avatar = el('div', { class: 'ew-hud-avatar', ariaHidden: 'true' }, pixelIcon('character', 24));
  const idBox = el('div', { class: 'ew-hud-id' });
  const name = el('p', { class: 'ew-hud-name', text: 'Jogador' });
  const role = el('p', { class: 'ew-hud-role', text: 'Visitante' });
  const stats = el('div', { class: 'ew-hud-stats' });
  const level = el('span', { text: 'Nv. 1' });
  const xp = el('span', { class: 'ew-xp', ariaHidden: 'true' });
  const xpFill = el('i');
  xp.append(xpFill);
  const coins = el('span', { class: 'ew-hud-coins', text: '0 moedas' });
  stats.append(level, xp, coins);

  // Barras vitais (Vida e Alimentação) + botão rápido de mochila de lanches
  const vitalsRow = el('div', { class: 'ew-vitals-row', ariaLabel: 'Estado vital do personagem' });
  const hpFill = el('i');
  const hpVal = el('span', { class: 'ew-vital-val', text: '100' });
  const hpBox = el(
    'div',
    { class: 'ew-vital ew-vital--hp', title: 'Vida (HP)' },
    pixelIcon('heart', 12),
    el('div', { class: 'ew-vital-track' }, hpFill),
    hpVal,
  );

  const hungerFill = el('i');
  const hungerVal = el('span', { class: 'ew-vital-val', text: '100' });
  const hungerBox = el(
    'div',
    { class: 'ew-vital ew-vital--hunger', title: 'Alimentação' },
    pixelIcon('food', 12),
    el('div', { class: 'ew-vital-track' }, hungerFill),
    hungerVal,
  );

  const snackBtn = el(
    'button',
    {
      class: 'ew-vital-snack-btn',
      type: 'button',
      ariaLabel: 'Abrir lanches e hidratação',
      title: 'Lanches e hidratação',
      onClick: actions.snacks,
    },
    pixelIcon('snack', 12),
    el('span', { text: 'Lanche' }),
  );
  vitalsRow.append(hpBox, hungerBox, snackBtn);

  idBox.append(name, role, stats, vitalsRow);
  card.append(avatar, idBox);

  const actionsBar = el('div', { class: 'ew-hud-actions' });
  const tournamentBtn = iconButton('Torneio', pixelIcon('trophy'), actions.tournaments, {
    shortcut: 'T',
    class: 'ew-hud-tournament-btn',
  });
  const tournamentBadge = el('span', { class: 'ew-live-badge', text: 'LIVE' });
  const syncTournamentBadge = () => {
    const st = getTournamentStatus();
    tournamentBtn.classList.toggle('is-tournament-live', st.active);
    tournamentBadge.hidden = !st.active;
    tournamentBtn.title = st.active
      ? `Torneio AO VIVO (${st.title}) — clique ou pressione T`
      : `Arena de Mini-Torneios (${st.scheduleText}) — próximo: ${st.nextWindowLabel}`;
  };
  tournamentBtn.append(tournamentBadge);
  syncTournamentBadge();
  const tournamentTimer = window.setInterval(syncTournamentBadge, 15_000);

  actionsBar.append(
    iconButton('Missões', pixelIcon('missions'), actions.missions, { shortcut: 'M' }),
    tournamentBtn,
    iconButton('Biblioteca', pixelIcon('library'), actions.library, { shortcut: 'L' }),
    iconButton('Loja', pixelIcon('shop'), actions.shop, { shortcut: 'B' }),
    iconButton('Personagem', pixelIcon('character'), actions.character, { shortcut: 'P' }),
    iconButton('Chat', pixelIcon('chat'), actions.chat, { shortcut: 'Espaço' }),
    iconButton('Ajuda', pixelIcon('help'), actions.help, { shortcut: '?' }),
  );
  const fullscreen = iconButton('Tela cheia', pixelIcon('fullscreen'), () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
  }, { class: 'ew-fullscreen-button' });
  const syncFullscreen = () => {
    const active = Boolean(document.fullscreenElement);
    fullscreen.title = active ? 'Sair da tela cheia' : 'Tela cheia';
    fullscreen.setAttribute('aria-label', fullscreen.title);
  };
  document.addEventListener('fullscreenchange', syncFullscreen);
  actionsBar.append(fullscreen);

  const context = el('div', { class: 'ew-hud-context', hidden: true });

  const mission = el('section', { class: 'ew-hud-mission', hidden: true });
  const missionTitle = el('h3', { text: '' });
  const missionText = el('p', { text: '' });
  const missionHint = el('p', { class: 'ew-small ew-muted', text: '' });
  const missionAction = button('Abrir missão', actions.missions, { class: 'ew-btn--small' });
  mission.append(missionTitle, missionText, missionHint, missionAction);

  const hint = el('p', { class: 'ew-hud-hint ew-pc-only' });
  hint.innerHTML = '<kbd>Espaço</kbd> chat · <kbd>M</kbd> missões · <kbd>L</kbd> biblioteca · <kbd>K</kbd> lanche · <kbd>E</kbd> interagir';

  elRoot.append(card, actionsBar, context, mission, hint);
  elRoot.style.pointerEvents = 'none';
  for (const child of [...elRoot.children]) (child as HTMLElement).style.pointerEvents = 'auto';
  root.append(elRoot);

  let currentCard: HudMissionCard | null = null;
  const applyMission = () => {
    if (!currentCard) {
      mission.hidden = true;
      return;
    }
    mission.hidden = false;
    missionTitle.textContent = currentCard.title;
    missionText.textContent = currentCard.text;
    missionHint.textContent = currentCard.hint ?? '';
    missionHint.hidden = !currentCard.hint;
    missionAction.textContent = currentCard.actionLabel ?? 'Abrir missão';
    missionAction.onclick = currentCard.onAction ?? actions.missions;
  };

  const applyVitals = (snap: VitalsSnapshot) => {
    hpFill.style.width = `${Math.max(0, Math.min(100, snap.hp))}%`;
    hpVal.textContent = String(snap.hp);
    hpBox.classList.toggle('ew-vital--warn', snap.lowHp);

    hungerFill.style.width = `${Math.max(0, Math.min(100, snap.hunger))}%`;
    hungerVal.textContent = String(snap.hunger);
    hungerBox.classList.toggle('ew-vital--warn', snap.lowHunger);
  };

  const update = () => {
    const me = shellState.me;
    const profile = me?.profile;
    const progress = me?.progress;
    const sector = profile?.sector ? sectorInfo(profile.sector) : null;
    name.textContent = profile?.nickname || 'Visitante';
    role.textContent = sector ? sector.label : 'Visitante (sem conta)';
    if (progress) {
      level.textContent = `Nv. ${progress.level}`;
      const pct = Math.round((progress.levelInfo?.ratio ?? 0) * 100);
      xpFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      coins.textContent = `${formatCoins(progress.coins)} moedas`;
      coins.hidden = false;
    } else {
      level.textContent = 'Sandbox';
      xpFill.style.width = '0%';
      coins.hidden = true;
    }
    applyVitals(vitals.snapshot());
  };

  update();
  applyMission();
  const offShell = shellState.subscribe(update);
  const offVitals = vitals.subscribe(applyVitals);
  const onActions = () => update();
  elRoot.addEventListener('focusin', onActions);

  return {
    element: elRoot,
    update,
    setMission(cardInfo) {
      currentCard = cardInfo;
      applyMission();
    },
    setContext(target) {
      if (!target) {
        context.hidden = true;
        context.replaceChildren();
        return;
      }
      context.hidden = false;
      context.replaceChildren();
      if (target.kind === 'structure') {
        const b = button(`? ${target.label}`, () => actions.structure(target.id, target.label), {
          class: 'ew-btn--primary ew-btn--small',
          ariaLabel: `Explicar a estrutura ${target.label}`,
          title: 'Abrir páginas da estrutura',
        });
        context.append(b, el('span', { class: 'ew-small ew-muted ew-pc-only', text: 'Explicação · materiais · desenhos · curiosidades' }));
      } else {
        context.append(el('span', { class: 'ew-pill', text: `${target.verb} ${target.label}` }));
      }
    },
    destroy() {
      window.clearInterval(tournamentTimer);
      offShell();
      offVitals();
      document.removeEventListener('fullscreenchange', syncFullscreen);
      elRoot.removeEventListener('focusin', onActions);
      elRoot.remove();
    },
  };
}
