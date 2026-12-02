import type { CharacterAppearance, PlayerProfile, SectorId } from '@energia/shared';
import { SECTORS, sectorInfo } from '@energia/shared';
import { DEFAULT_APPEARANCE, PALETTES, sanitizeAppearance, validateNickname } from '@energia/game-core';
import { ApiClientError, api } from '../../net/api';
import { gameApi } from '../../core/gameApi';
import { session } from '../../core/session';
import { multiplayer } from '../../net/multiplayer';
import { createCharacterStage } from './characterStage';
import { Modal, button, el, textInput, toast } from './dom';
import { pixelIcon, type PixelIconName } from './pixelIcons';
import { shellState } from './state';

/** Ícone pixel de cada setor (substitui emojis do sistema). */
export const SECTOR_ICON: Record<SectorId, PixelIconName> = {
  ELETRICISTA: 'bolt',
  SEGURANCA_TRABALHO: 'vest',
  ENGENHEIRO: 'ruler',
  SUPERVISOR: 'team',
  MOTORISTA: 'truck',
  ALMOXARIFE: 'crate',
  INSTRUTOR: 'cap',
  OPERADOR_SUBESTACAO: 'substation',
};

let styled = false;
function ensureCharacterStyles() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.id = 'ew-character-styles';
  s.textContent = `
.ew-modal--character{width:min(1180px,97vw);max-height:min(98vh,880px)}
.ew-modal--character .ew-modal-body{padding:10px 16px}
.ew-create{display:grid;grid-template-columns:minmax(290px,310px) 1fr;gap:16px;align-items:start}
.ew-create-left,.ew-create-main{display:flex;flex-direction:column;gap:10px;min-width:0}
.ew-stage-wrap{display:flex;flex-direction:column;align-items:center;gap:6px}
.ew-stage{position:relative;width:288px;max-width:100%;border:4px solid #2a160b;box-shadow:0 0 0 2px #e4b44c,0 4px 0 #2a160b;image-rendering:pixelated;line-height:0;background:#34535f}
.ew-stage:focus-visible{outline:3px solid #fff3b0}
.ew-stage-canvas{width:100%;height:auto;aspect-ratio:72/68;image-rendering:pixelated;display:block}
.ew-stage-dir{position:absolute;left:6px;bottom:6px;font:700 14px/1.2 var(--ew-font-ui);color:#fff1c8;background:rgba(42,22,11,.85);padding:1px 6px;margin:0}
.ew-stage-controls{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.ew-stage-controls .ew-btn{display:inline-flex;align-items:center;gap:4px}
.ew-preview-name{display:flex;align-items:center;gap:8px;justify-content:center;flex-wrap:wrap}
.ew-epi{border:3px solid #6b3b18;background:#fff6dc;padding:8px 10px;display:flex;flex-direction:column;gap:6px}
.ew-epi h4{margin:0;font:800 14px var(--ew-font-ui);color:#2a160b}
.ew-epi-list{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
.ew-epi-item{display:inline-flex;align-items:center;gap:4px;font:700 14px var(--ew-font-ui);background:#ecd7a6;border:2px solid #8a5a2a;padding:1px 6px;color:#2a160b}
.ew-epi-item--locked{background:#dfe8ee;border-color:#1d4f73}
.ew-epi p{margin:0;font:500 14px/1.3 var(--ew-font-ui);color:#4a2b12}
.ew-sector-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ew-sector{display:flex;gap:8px;align-items:flex-start;padding:0 2px;position:relative;color:#2a160b}
.ew-sector-icon{flex:none;display:grid;place-items:center;width:36px;height:36px;background:#e7cd96;border:2px solid #8a5a2a}
.ew-sector-body{display:flex;flex-direction:column;gap:2px;min-width:0}
.ew-sector-name{display:block;font:800 15px/1.2 var(--ew-font-ui);color:#2a160b}
.ew-sector-desc{display:block;font:500 14px/1.25 var(--ew-font-ui);color:#5a3a1c}
.ew-sector-check{position:absolute;top:-6px;right:-6px;display:none}
.ew-sector[aria-pressed="true"] .ew-sector-check{display:block}
.ew-sector[aria-pressed="true"] .ew-sector-icon{background:#ffe580;border-color:#2a160b}
.ew-sector-detail{margin:0;padding:4px 10px;border:3px solid #6b3b18;background:#fff6dc;font:500 14px/1.3 var(--ew-font-ui);color:#2a160b}
.ew-sector-detail strong{font-weight:800}
.ew-appearance{display:grid;grid-template-columns:1fr 1fr;gap:5px 16px}
.ew-opt--wide{grid-column:1/-1}
.ew-opt--wide .ew-input{max-width:420px}
.ew-opt{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.ew-opt>.ew-field-label{font:800 14px var(--ew-font-ui);flex:none;color:#2a160b}
.ew-swatches{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
.ew-swatch{width:26px;height:26px;border-radius:0;border:2px solid #2a160b;cursor:pointer;padding:0;box-shadow:inset 2px 2px 0 rgba(255,255,255,.35),inset -2px -2px 0 rgba(0,0,0,.25)}
.ew-swatch:hover{transform:translateY(-2px)}
.ew-swatch[aria-pressed="true"]{box-shadow:0 0 0 2px #fff3b0,0 0 0 5px #2a160b}
.ew-chips{display:flex;flex-wrap:wrap;gap:3px;justify-content:flex-end}
.ew-chip{font:700 14px var(--ew-font-ui);padding:0 6px;border:2px solid #6b3b18;background:#fff6dc;color:#2a160b;cursor:pointer}
.ew-chip:hover{background:#fffdf0}
.ew-chip[aria-pressed="true"]{background:#f4bd2f;border-color:#2a160b;box-shadow:inset 0 -3px 0 #d28f12}
.ew-nick{display:flex;flex-direction:column;gap:2px}
@media (max-width:980px){.ew-create{grid-template-columns:1fr}.ew-sector-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.ew-appearance{grid-template-columns:1fr}}
`;
  document.head.appendChild(s);
}

function swatchGroup(values: string[], current: number, onPick: (index: number) => void, names?: string[]): HTMLElement {
  const wrap = el('div', { class: 'ew-swatches' });
  values.forEach((color, index) => {
    const label = names?.[index] ?? `Cor ${index + 1}`;
    const swatch = el('button', { class: 'ew-swatch', type: 'button', ariaLabel: label, title: label });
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

function chipGroup(labels: string[], current: number, onPick: (index: number) => void): HTMLElement {
  const wrap = el('div', { class: 'ew-chips' });
  labels.forEach((label, index) => {
    const chip = el('button', { class: 'ew-chip', type: 'button', text: label });
    chip.setAttribute('aria-pressed', String(index === current));
    chip.addEventListener('click', () => {
      for (const other of wrap.querySelectorAll('.ew-chip')) other.setAttribute('aria-pressed', 'false');
      chip.setAttribute('aria-pressed', 'true');
      onPick(index);
    });
    wrap.append(chip);
  });
  return wrap;
}

const opt = (label: string, control: HTMLElement) => el('div', { class: 'ew-opt' }, el('span', { class: 'ew-field-label', text: label }), control);

export interface CharacterOptions {
  firstTime?: boolean;
  onDone?: (profile: PlayerProfile) => void;
}

/**
 * Criação/edição do personagem: setor (função) + aparência + apelido, com prévia real animada.
 * Trocar de setor NÃO apaga progresso; o servidor preserva XP, moedas e conquistas.
 */
export function openCharacterModal(root: HTMLElement, opts: CharacterOptions = {}): Modal {
  ensureCharacterStyles();
  const profile = shellState.profile;
  let sector: SectorId | null = profile?.sector ?? 'ELETRICISTA';
  let appearance: CharacterAppearance = sanitizeAppearance(profile?.appearance ?? session.appearance ?? DEFAULT_APPEARANCE);
  let nickname = profile?.nickname ?? session.nickname ?? '';

  const stage = createCharacterStage(appearance);
  const modal = new Modal(root, {
    title: opts.firstTime ? 'Crie seu personagem' : 'Meu personagem',
    eyebrow: opts.firstTime ? 'Passo 2 de 2' : 'Identidade no mundo',
    wide: true,
    className: 'ew-modal--character',
    onClose: () => stage.destroy(),
  });

  const layout = el('div', { class: 'ew-create' });

  // ── Coluna esquerda: palco + EPIs ──────────────────────────────────────────
  const epi = el('section', { class: 'ew-epi', ariaLabel: 'Equipamentos de proteção' });
  const epiList = el('ul', { class: 'ew-epi-list' });
  const lockedItem = (icon: PixelIconName, label: string) => {
    const li = el('li', { class: 'ew-epi-item ew-epi-item--locked', title: `${label}: obrigatório, não pode ser removido` });
    li.append(pixelIcon(icon, 16), el('span', { text: label }), pixelIcon('lock', 16));
    return li;
  };
  epiList.append(lockedItem('helmet', 'Capacete'), lockedItem('boots', 'Calçado de segurança'));
  const optionalItem = (icon: PixelIconName, label: string, key: 'gloves' | 'glasses') => {
    const b = el('button', { class: 'ew-chip', type: 'button' });
    b.append(pixelIcon(icon, 16), document.createTextNode(` ${label}`));
    b.setAttribute('aria-pressed', String(appearance.ppe[key]));
    b.addEventListener('click', () => {
      appearance = { ...appearance, ppe: { ...appearance.ppe, [key]: !appearance.ppe[key] } };
      b.setAttribute('aria-pressed', String(appearance.ppe[key]));
      stage.setAppearance(appearance);
    });
    return el('li', {}, b);
  };
  epiList.append(optionalItem('gloves', 'Luvas', 'gloves'), optionalItem('glasses', 'Óculos', 'glasses'));
  epi.append(
    el('h4', { text: 'EPIs do cenário' }),
    epiList,
    el('p', { text: 'Capacete e calçado de segurança são obrigatórios e ficam travados. A personalização muda só cores e estilo: não substitui os requisitos de segurança do trabalho.' }),
  );
  const left = el('div', { class: 'ew-create-left' }, stage.element, epi);

  // ── Coluna principal ───────────────────────────────────────────────────────
  const main = el('div', { class: 'ew-create-main' });
  const sectorGrid = el('div', { class: 'ew-sector-grid', role: 'group', ariaLabel: 'Setor ou função' });
  const detail = el('p', { class: 'ew-sector-detail' });
  detail.setAttribute('aria-live', 'polite');
  const sectorButtons = new Map<SectorId, HTMLButtonElement>();

  const syncDetail = () => {
    if (!sector) {
      detail.textContent = 'Escolha um setor: ele define seu uniforme e a missão inicial sugerida.';
      return;
    }
    const info = sectorInfo(sector);
    detail.replaceChildren(el('strong', { text: info.label }), document.createTextNode(` — ${info.description} Missão inicial sugerida: ${info.startMission}.`));
  };

  let uniformGroup: HTMLElement;
  const buildUniform = () => {
    const fresh = swatchGroup(PALETTES.uniform, appearance.uniform, (i) => {
      appearance = { ...appearance, uniform: i };
      stage.setAppearance(appearance);
    }, PALETTES.uniformNames);
    uniformGroup?.replaceWith(fresh);
    uniformGroup = fresh;
  };

  for (const info of SECTORS) {
    const b = el('button', { class: 'ew-sector ew-select-card', type: 'button' });
    b.dataset.sector = info.id;
    b.setAttribute('aria-pressed', String(info.id === sector));
    const icon = el('span', { class: 'ew-sector-icon', ariaHidden: 'true' }, pixelIcon(SECTOR_ICON[info.id], 32));
    const body = el('span', { class: 'ew-sector-body' }, el('span', { class: 'ew-sector-name', text: info.label }), el('span', { class: 'ew-sector-desc', text: info.short }));
    const check = el('span', { class: 'ew-sector-check', ariaHidden: 'true' }, pixelIcon('check', 20));
    b.append(icon, body, check);
    b.addEventListener('click', () => {
      sector = info.id;
      appearance = { ...appearance, uniform: info.uniform };
      for (const [id, other] of sectorButtons) other.setAttribute('aria-pressed', String(id === info.id));
      stage.setAppearance(appearance);
      buildUniform();
      syncDetail();
    });
    sectorButtons.set(info.id, b);
    sectorGrid.append(b);
  }

  const appearanceGrid = el('div', { class: 'ew-appearance' });
  uniformGroup = el('div');
  const upd = (patch: Partial<CharacterAppearance>) => {
    appearance = { ...appearance, ...patch };
    stage.setAppearance(appearance);
  };
  const genderWrap = el('div', { class: 'ew-chips', role: 'group', ariaLabel: 'Gênero do personagem' });
  const genderBtns = new Map<'masculino' | 'feminino', HTMLButtonElement>();
  for (const g of PALETTES.genders) {
    const gb = el('button', {
      class: 'ew-chip',
      type: 'button',
      text: g.label,
      dataset: { gender: g.id },
    });
    gb.setAttribute('aria-pressed', String((appearance.gender ?? 'masculino') === g.id));
    gb.addEventListener('click', () => {
      for (const [id, b] of genderBtns) b.setAttribute('aria-pressed', String(id === g.id));
      upd({ gender: g.id });
    });
    genderBtns.set(g.id, gb);
    genderWrap.append(gb);
  }
  appearanceGrid.append(
    opt('Gênero', genderWrap),
    opt('Tom de pele', swatchGroup(PALETTES.skin, appearance.skin, (i) => upd({ skin: i }))),
    opt('Cabelo', chipGroup(PALETTES.hair, appearance.hair, (i) => upd({ hair: i }))),
    opt('Cor do cabelo', swatchGroup(PALETTES.hairColor, appearance.hairColor, (i) => upd({ hairColor: i }))),
    opt('Capacete', swatchGroup(PALETTES.helmet, appearance.helmet, (i) => upd({ helmet: i }), PALETTES.helmetNames)),
  );
  const uniformRow = opt('Uniforme', uniformGroup);
  buildUniform();
  const nickInput = textInput({ value: nickname, placeholder: 'Seu nome no mundo', maxLength: 60, autocomplete: 'nickname' });
  nickInput.addEventListener('input', () => {
    nickname = nickInput.value;
  });
  const nickLabel = el('label', { class: 'ew-field-label', text: 'Apelido no mundo' });
  nickInput.id = 'ew-nick-input';
  nickLabel.htmlFor = 'ew-nick-input';
  nickInput.title = 'É o nome exibido acima da cabeça do personagem.';
  const nickRow = el('div', { class: 'ew-opt ew-opt--wide' }, nickLabel, nickInput);

  appearanceGrid.append(
    uniformRow,
    opt('Calçado', chipGroup(PALETTES.bootsNames, appearance.boots, (i) => upd({ boots: i }))),
    opt('Ferramenta', chipGroup(PALETTES.tools.map((t) => t.charAt(0).toUpperCase() + t.slice(1)), Math.max(0, PALETTES.tools.indexOf(appearance.tool)), (i) => upd({ tool: PALETTES.tools[i]! }))),
    opt('Cor da equipe', swatchGroup(PALETTES.badges, Math.max(0, PALETTES.badges.findIndex((c) => c.toLowerCase() === appearance.teamBadge.toLowerCase())), (i) => upd({ teamBadge: PALETTES.badges[i]! }))),
    nickRow,
  );

  const err = el('p', { class: 'ew-form-error', hidden: true });

  main.append(
    el('h3', { class: 'ew-section-title', text: 'Setor / função' }), sectorGrid, detail,
    el('h3', { class: 'ew-section-title', text: 'Aparência' }), appearanceGrid, err,
  );
  layout.append(left, main);

  const save = button(opts.firstTime ? 'Começar no mundo' : 'Salvar personagem', () => undefined, { class: 'ew-btn--primary' });
  const later = button('Agora não', () => modal.close(), { class: 'ew-btn--ghost' });

  save.addEventListener('click', async () => {
    err.hidden = true;
    if (!sector) {
      err.textContent = 'Escolha um setor para começar.';
      err.hidden = false;
      sectorGrid.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const chosenSector = sector;
    const nickTrim = nickname.trim();
    const problem = validateNickname(nickTrim || 'jogador');
    if (nickTrim && problem) {
      err.textContent = problem;
      err.hidden = false;
      nickInput.focus();
      return;
    }
    save.disabled = true;
    save.textContent = 'Salvando…';
    const sanitized = sanitizeAppearance(appearance);
    if (!shellState.authenticated) {
      session.appearance = sanitized;
      if (nickTrim) session.nickname = nickTrim;
      gameApi.getWorld()?.applyAppearance(sanitized);
      multiplayer.sendAppearance(sanitized);
      modal.close();
      toast('Visual e gênero aplicados ao seu personagem!', 'success');
      opts.onDone?.({
        id: 'sandbox',
        name: session.nickname,
        nickname: session.nickname,
        track: shellState.profile?.track ?? null,
        sector: chosenSector,
        characterCreatedAt: new Date().toISOString(),
        appearance: sanitized,
      });
      save.disabled = false;
      save.textContent = opts.firstTime ? 'Começar no mundo' : 'Salvar personagem';
      return;
    }
    try {
      const updated = await api.updateProfile({ sector: chosenSector, appearance: sanitized, nickname: nickTrim || undefined });
      session.appearance = updated.appearance;
      if (updated.nickname) session.nickname = updated.nickname;
      shellState.setProfile(updated);
      modal.close();
      toast(`${sectorInfo(chosenSector).label}: personagem salvo!`, 'success');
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
  syncDetail();
  return modal;
}
