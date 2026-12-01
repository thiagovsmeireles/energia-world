import { SANDBOX_AVAILABLE } from '../../core/config';
import { sectorInfo } from '@energia/shared';
import { button, el, formatCoins } from './dom';
import { shellState } from './state';

export interface MenuActions {
  login(): void;
  register(): void;
  play(): void;
  character(): void;
  logout(): void;
  help(): void;
  credits(): void;
  sandbox(): void;
}

/**
 * Menu da tela de título. É montado no slot `[data-slot="menu"]` da camada de título,
 * que é o ponto de extensão oficial (ver ui/titleLayer.ts). O slot é recriado a cada
 * entrada na cena de título; este módulo apenas desenha o conteúdo.
 */
export function renderTitleMenu(slot: HTMLElement, actions: MenuActions): HTMLElement {
  slot.querySelector('.ew-shell-menu')?.remove();
  // O atalho de sandbox antigo é substituído pelo menu completo (mesmo comportamento em DEV).
  for (const old of [...slot.querySelectorAll('.ew-title-dev')]) old.remove();

  const menu = el('div', { class: 'ew-shell-menu ew-ui' });

  if (shellState.status === 'restoring') {
    menu.append(el('p', { class: 'ew-shell-status', text: 'Carregando sua conta…' }));
    slot.append(menu);
    return menu;
  }

  const me = shellState.me;
  if (!shellState.authenticated || !me) {
    menu.append(
      button('Criar conta', actions.register, { class: 'ew-btn--primary' }),
      button('Entrar', actions.login),
    );
    if (SANDBOX_AVAILABLE) menu.append(button('Entrar no sandbox (DEV)', actions.sandbox, { class: 'ew-btn--ghost ew-btn--small' }));
    menu.append(el('p', { class: 'ew-shell-status', text: import.meta.env.VITE_OFFLINE_DEMO === '1'
      ? 'Demonstração offline: contas e progresso ficam salvos só neste navegador.'
      : 'Grátis, sem e-mail. Só usuário e senha.' }));
    const links = el('div', { class: 'ew-shell-account' });
    links.append(button('Como jogar', actions.help, { class: 'ew-btn--ghost ew-btn--small' }));
    links.append(button('Créditos', actions.credits, { class: 'ew-btn--ghost ew-btn--small' }));
    menu.append(links);
    slot.append(menu);
    return menu;
  }

  const profile = me.profile;
  const sector = profile.sector ? sectorInfo(profile.sector) : null;
  const account = el('div', { class: 'ew-shell-account-info' });
  account.append(
    el('p', { class: 'ew-eyebrow', text: 'Sua conta' }),
    el('p', { class: 'ew-shell-hello', text: `Olá, ${profile.nickname || me.user.nickname}!` }),
  );
  const meta = el('p', { class: 'ew-shell-meta' });
  meta.textContent = sector
    ? `${sector.icon} ${sector.label} · Nível ${me.progress.level} · ${formatCoins(me.progress.coins)} moedas`
    : `@${me.user.username ?? me.user.nickname} · personagem ainda não criado`;
  account.append(meta);
  menu.append(account);

  if (!sector) {
    menu.append(
      el('p', { class: 'ew-shell-status', text: 'Falta escolher o setor e a aparência do seu personagem.' }),
      button('Criar personagem', actions.character, { class: 'ew-btn--primary' }),
    );
  } else {
    menu.append(
      button('Entrar no mundo', actions.play, { class: 'ew-btn--primary' }),
      el('p', { class: 'ew-shell-status', text: `A missão inicial do setor de ${sector.label} espera por você na ${sector.startingRegion === 'vila' ? 'Vila Energia' : 'sua região'}.` }),
    );
  }

  const links = el('div', { class: 'ew-shell-account' });
  links.append(
    button('Meu personagem', actions.character, { class: 'ew-btn--small' }),
    button('Como jogar', actions.help, { class: 'ew-btn--small' }),
  );
  if (SANDBOX_AVAILABLE) links.append(button('Sandbox (DEV)', actions.sandbox, { class: 'ew-btn--ghost ew-btn--small' }));
  menu.append(links);

  const foot = el('div', { class: 'ew-shell-account' });
  foot.append(
    button('Créditos', actions.credits, { class: 'ew-btn--ghost ew-btn--small' }),
    button('Sair', actions.logout, { class: 'ew-btn--ghost ew-btn--small' }),
  );
  menu.append(foot);

  slot.append(menu);
  return menu;
}
