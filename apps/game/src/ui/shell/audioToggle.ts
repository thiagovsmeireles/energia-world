import { audio } from '../../audio/AudioService';
import { el } from './dom';
import { pixelIcon } from './pixelIcons';

/**
 * Botão de áudio sempre visível no topo (título, mundo e interiores).
 *
 * - Chama `audio.toggleMuted()`; a preferência já persiste em localStorage dentro do AudioService.
 * - Reflete mudanças vindas de qualquer outro lugar via `audio.onChange` (ex.: painel de ajuda).
 * - Funciona antes do desbloqueio do contexto de áudio: apenas grava a preferência; o primeiro gesto do
 *   usuário (inclusive este clique) é o que desbloqueia o WebAudio.
 * - Acessibilidade: `aria-label` e tooltip descrevem a AÇÃO ("Ativar áudio" / "Desativar áudio");
 *   `aria-pressed` é "true" enquanto o áudio está ligado.
 * - Atalho de teclado: N (não conflita com W A S D, setas, Shift, E, H, Espaço, M, L, B, P, K, ?, /, Esc).
 */
export const AUDIO_SHORTCUT = 'N';
export const AUDIO_LABEL_ON = 'Desativar áudio';
export const AUDIO_LABEL_OFF = 'Ativar áudio';

export interface AudioToggleHandle {
  element: HTMLButtonElement;
  destroy(): void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function mountAudioToggle(root: HTMLElement): AudioToggleHandle {
  const existing = root.querySelector<HTMLButtonElement>('.ew-audio-toggle');
  if (existing) return { element: existing, destroy: () => existing.remove() };

  const btn = el('button', { class: 'ew-audio-toggle ew-ui', type: 'button' });
  btn.dataset.testid = 'audio-toggle';
  btn.dataset.tipAlign = 'end';
  const iconSlot = el('span', { class: 'ew-audio-icon', ariaHidden: 'true' });
  btn.append(iconSlot);

  const render = (muted: boolean) => {
    const label = muted ? AUDIO_LABEL_OFF : AUDIO_LABEL_ON;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-pressed', String(!muted));
    btn.dataset.muted = String(muted);
    btn.dataset.tip = `${label} (${AUDIO_SHORTCUT})`;
    btn.title = label;
    iconSlot.replaceChildren(pixelIcon(muted ? 'speaker-off' : 'speaker', 32));
  };

  const toggle = () => {
    audio.toggleMuted();
    if (!audio.getSettings().muted) audio.play('ui');
  };
  btn.addEventListener('click', toggle);

  const onKey = (ev: KeyboardEvent) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
    if (ev.key.toLowerCase() !== AUDIO_SHORTCUT.toLowerCase()) return;
    if (isTypingTarget(ev.target)) return;
    ev.preventDefault();
    toggle();
  };
  document.addEventListener('keydown', onKey);

  const off = audio.onChange((s) => render(s.muted));
  render(audio.getSettings().muted);
  root.append(btn);

  return {
    element: btn,
    destroy() {
      off();
      document.removeEventListener('keydown', onKey);
      btn.remove();
    },
  };
}
