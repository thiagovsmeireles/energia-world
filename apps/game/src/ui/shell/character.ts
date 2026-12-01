import type { PlayerProfile } from '@energia/shared';
import { SECTORS, sectorInfo, type SectorId } from '@energia/shared';
import { DEFAULT_APPEARANCE, PALETTES, sanitizeAppearance, validateNickname } from '@energia/game-core';
import type { CharacterAppearance } from '@energia/shared';
import { ApiClientError, api } from '../../net/api';
import { Modal, button, el, field, selectInput, textInput, toast } from './dom';
import { shellState } from './state';

function colorSwatches(
  values: string[],
  current: number,
  onPick: (index: number) => void,
  names?: string[],
): HTMLElement {
  const wrap = el('div', { class: 'ew-swatches' });
  values.forEach((color, index) => {
    const swatch = el('button', {
      class: 'ew-swatch',
      type: 'button',
      ariaLabel: names?.[index] ?? `Cor ${index + 1}`,
      title: names?.[index] ?? `Cor ${index + 1}`,
    });
    swatch.style.background = color;
    swatch.setAttribute('aria-pressed', String(index === current));
    swatch.addEventListener('click', () => {
      for (const other of wrap.querySelectorAll('.ew-swatch')) other.setAttribute('aria-pressed', 'false');
      swatch.setAttribute('aria-pressed', 'true');
      onPick(index);
    });
    wrap.append(swatch);
  });
  return wrap;
}

export interface CharacterOptions {
  firstTime?: boolean;
  onDone?: (profile: PlayerProfile) => void;
}

/**
 * Criação/edição do personagem: setor (função) + aparência + apelido.
 * Trocar de setor NÃO apaga progresso; o servidor preserva XP, moedas e conquistas.
 */
export function openCharacterModal(root: HTMLElement, opts: CharacterOptions = {}): Modal {
  const profile = shellState.profile;
  let sector: SectorId | null = profile?.sector ?? null;
  let appearance: CharacterAppearance = sanitizeAppearance(profile?.appearance ?? DEFAULT_APPEARANCE);
  let nickname = profile?.nickname ?? '';

  const modal = new Modal(root, {
    title: opts.firstTime ? 'Crie seu personagem' : 'Meu personagem',
    eyebrow: opts.firstTime ? 'Passo 2 de 2' : 'Identidade no mundo',
    subtitle: opts.firstTime
      ? 'Escolha o setor em que você quer começar. Você pode trocar de função quando quiser, sem perder o progresso.'
      : 'Altere seu setor, apelido ou aparência. Seu progresso, moedas e conquistas são preservados.',
    wide: true,
    className: 'ew-modal--character',
  });

  const layout = el('div', { class: 'ew-create' });

  // ── Prévia do avatar (CSS puro) ────────────────────────────────────────────
  const preview = el('aside', { class: 'ew-avatar-preview' });
  const figure = el('div', { class: 'ew-avatar-figure', ariaHidden: 'true' });
  figure.append(
    el('div', { class: 'ew-avatar-helmet' }),
    el('div', { class: 'ew-avatar-head' }),
    el('div', { class: 'ew-avatar-body' }),
    el('div', { class: 'ew-avatar-badge' }),
    el('div', { class: 'ew-avatar-legs' }),
  );
  const previewName = el('p', { class: 'ew-shell-hello', text: nickname || 'Seu personagem' });
  const previewSector = el('p', { class: 'ew-shell-meta', text: 'Escolha um setor ao lado' });
  const previewMission = el('p', { class: 'ew-small ew-muted', text: '' });
  preview.append(figure, previewName, previewSector, previewMission);

  const syncPreview = () => {
    figure.style.setProperty('--skin', PALETTES.skin[appearance.skin] ?? PALETTES.skin[1]!);
    figure.style.setProperty('--helmet', PALETTES.helmet[appearance.helmet] ?? PALETTES.helmet[1]!);
    figure.style.setProperty('--uniform', PALETTES.uniform[appearance.uniform] ?? PALETTES.uniform[0]!);
    figure.style.setProperty('--badge', appearance.teamBadge);
    previewName.textContent = nickname || 'Seu personagem';
    if (sector) {
      const info = sectorInfo(sector);
      previewSector.textContent = `${info.icon} ${info.label}`;
      previewMission.textContent = `Missão inicial sugerida: ${info.startMission}.`;
    } else {
      previewSector.textContent = 'Escolha um setor ao lado';
      previewMission.textContent = '';
    }
  };

  // ── Setores ────────────────────────────────────────────────────────────────
  const form = el('div', { class: 'ew-form' });
  const sectorTitle = el('h3', { class: 'ew-section-title', text: 'Setor / função' });
  const sectorGrid = el('div', { class: 'ew-sector-grid' });
  const sectorButtons = new Map<SectorId, HTMLButtonElement>();
  for (const info of SECTORS) {
    const b = el('button', { class: 'ew-sector', type: 'button' });
    b.setAttribute('aria-pressed', String(info.id === sector));
    b.append(
      el('span', { class: 'ew-sector-icon', text: info.icon, ariaHidden: 'true' }),
      el('span', {}, el('span', { class: 'ew-sector-name', text: info.label }), el('span', { class: 'ew-sector-desc', text: info.description })),
    );
    b.addEventListener('click', () => {
      sector = info.id;
      appearance.uniform = info.uniform;
      for (const [id, other] of sectorButtons) other.setAttribute('aria-pressed', String(id === info.id));
      syncPreview();
      syncUniform();
    });
    sectorButtons.set(info.id, b);
    sectorGrid.append(b);
  }

  // ── Aparência ──────────────────────────────────────────────────────────────
  const appearanceTitle = el('h3', { class: 'ew-section-title', text: 'Aparência' });
  const appearanceGrid = el('div', { class: 'ew-create-grid' });

  const skinGroup = el('div', { class: 'ew-field' }, el('span', { class: 'ew-field-label', text: 'Tom de pele' }));
  skinGroup.append(colorSwatches(PALETTES.skin, appearance.skin, (i) => {
    appearance.skin = i;
    syncPreview();
  }));

  const hairSelect = selectInput(PALETTES.hair.map((label, i) => ({ value: String(i), label })), String(appearance.hair));
  hairSelect.addEventListener('change', () => {
    appearance.hair = Number(hairSelect.value);
    syncPreview();
  });

  const hairColorGroup = el('div', { class: 'ew-field' }, el('span', { class: 'ew-field-label', text: 'Cor do cabelo' }));
  hairColorGroup.append(colorSwatches(PALETTES.hairColor, appearance.hairColor, (i) => {
    appearance.hairColor = i;
    syncPreview();
  }));

  const helmetGroup = el('div', { class: 'ew-field' }, el('span', { class: 'ew-field-label', text: 'Capacete' }));
  helmetGroup.append(colorSwatches(PALETTES.helmet, appearance.helmet, (i) => {
    appearance.helmet = i;
    syncPreview();
  }, PALETTES.helmetNames));

  const uniformGroup = el('div', { class: 'ew-field' }, el('span', { class: 'ew-field-label', text: 'Uniforme' }));
  const uniformWrap = colorSwatches(PALETTES.uniform, appearance.uniform, (i) => {
    appearance.uniform = i;
    syncPreview();
  }, PALETTES.uniformNames);
  const syncUniform = () => {
    let i = 0;
    for (const swatch of uniformWrap.querySelectorAll('.ew-swatch')) {
      swatch.setAttribute('aria-pressed', String(i === appearance.uniform));
      i++;
    }
  };
  uniformGroup.append(uniformWrap);

  const bootsSelect = selectInput(PALETTES.bootsNames.map((label, i) => ({ value: String(i), label })), String(appearance.boots));
  bootsSelect.addEventListener('change', () => {
    appearance.boots = Number(bootsSelect.value);
  });

  const toolSelect = selectInput(PALETTES.tools.map((label) => ({ value: label, label })), appearance.tool);
  toolSelect.addEventListener('change', () => {
    appearance.tool = toolSelect.value;
  });

  appearanceGrid.append(
    skinGroup,
    field('Cabelo', hairSelect),
    hairColorGroup,
    helmetGroup,
    uniformGroup,
    field('Calçado', bootsSelect),
    field('Ferramenta', toolSelect),
  );

  const nickInput = textInput({ value: nickname, placeholder: 'Seu nome no mundo', maxLength: 60, autocomplete: 'nickname' });
  nickInput.addEventListener('input', () => {
    nickname = nickInput.value;
    syncPreview();
  });

  const err = el('p', { class: 'ew-form-error', hidden: true });
  form.append(sectorTitle, sectorGrid, appearanceTitle, appearanceGrid, field('Apelido no mundo', nickInput, 'É o nome exibido acima da cabeça do personagem.'), err);
  layout.append(preview, form);

  const save = button(opts.firstTime ? 'Começar no mundo' : 'Salvar personagem', () => undefined, { class: 'ew-btn--primary' });
  save.type = 'button';
  const later = button('Agora não', () => modal.close(), { class: 'ew-btn--ghost' });
  later.type = 'button';

  save.addEventListener('click', async () => {
    err.hidden = true;
    if (!sector) {
      err.textContent = 'Escolha um setor para começar.';
      err.hidden = false;
      sectorGrid.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const chosenSector = sector;
    const nick = nickname.trim();
    const problem = validateNickname(nick || 'jogador');
    if (nick && problem) {
      err.textContent = problem;
      err.hidden = false;
      nickInput.focus();
      return;
    }
    save.disabled = true;
    save.textContent = 'Salvando…';
    try {
      const updated = await api.updateProfile({
        sector: chosenSector,
        appearance: sanitizeAppearance(appearance),
        nickname: nick || undefined,
      });
      shellState.setProfile(updated);
      modal.close();
      toast(`${sectorInfo(chosenSector).icon} ${sectorInfo(chosenSector).label}: personagem salvo!`, 'success');
      opts.onDone?.(updated);
    } catch (e) {
      err.textContent = e instanceof ApiClientError ? e.message : 'Não foi possível salvar o personagem.';
      err.hidden = false;
    } finally {
      save.disabled = false;
      save.textContent = opts.firstTime ? 'Começar no mundo' : 'Salvar personagem';
    }
  });

  modal.body.append(layout);
  modal.footer.append(later, save);
  syncPreview();
  syncUniform();
  return modal;
}
