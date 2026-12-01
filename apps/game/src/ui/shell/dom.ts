import { gameApi } from '../../core/gameApi';
import { pixelIcon, type PixelIconName } from './pixelIcons';

/** Utilidades DOM da interface do jogo (sem framework). */

export type Attrs = {
  class?: string;
  text?: string;
  title?: string;
  type?: string;
  role?: string;
  ariaLabel?: string;
  ariaHidden?: string;
  disabled?: boolean;
  hidden?: boolean;
  dataset?: Record<string, string>;
  onClick?: (ev: MouseEvent) => void;
};

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs.class) node.className = attrs.class;
  if (attrs.text !== undefined) node.textContent = attrs.text;
  if (attrs.title) node.title = attrs.title;
  if (attrs.type) node.setAttribute('type', attrs.type);
  if (attrs.role) node.setAttribute('role', attrs.role);
  if (attrs.ariaLabel) node.setAttribute('aria-label', attrs.ariaLabel);
  if (attrs.ariaHidden) node.setAttribute('aria-hidden', attrs.ariaHidden);
  if (attrs.disabled) (node as HTMLButtonElement).disabled = true;
  if (attrs.hidden) node.hidden = true;
  if (attrs.dataset) Object.assign(node.dataset, attrs.dataset);
  if (attrs.onClick) node.addEventListener('click', attrs.onClick as EventListener);
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function button(label: string, onClick: (ev: MouseEvent) => void, opts: Attrs = {}): HTMLButtonElement {
  return el('button', { ...opts, class: `ew-btn ${opts.class ?? ''}`.trim(), type: 'button', text: label, onClick });
}

export function iconButton(
  label: string,
  icon: string | Node,
  onClick: (ev: MouseEvent) => void,
  opts: Attrs & { shortcut?: string } = {},
): HTMLButtonElement {
  const { shortcut, ...rest } = opts;
  const fullTitle = shortcut ? `${label} (${shortcut})` : label;
  const b = button('', onClick, { ...rest, ariaLabel: rest.ariaLabel ?? label, title: rest.title ?? fullTitle });
  const iconWrap = el('span', { class: 'ew-btn-icon', ariaHidden: 'true' });
  if (typeof icon === 'string') iconWrap.textContent = icon;
  else iconWrap.append(icon);
  b.append(iconWrap, el('span', { text: label }));
  if (shortcut) b.append(el('kbd', { class: 'ew-key-hint', text: shortcut }));
  return b;
}

export function field(label: string, input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, hint?: string): HTMLElement {
  const id = input.id || `ew-field-${Math.random().toString(36).slice(2, 9)}`;
  input.id = id;
  const labelEl = el('label', { class: 'ew-field-label', text: label });
  labelEl.htmlFor = id;
  const wrap = el('div', { class: 'ew-field' }, labelEl, input);
  if (hint) wrap.append(el('p', { class: 'ew-field-hint', text: hint }));
  return wrap;
}

export function textInput(opts: { id?: string; value?: string; placeholder?: string; type?: string; autocomplete?: string; maxLength?: number; required?: boolean } = {}): HTMLInputElement {
  const input = el('input', { class: 'ew-input' });
  input.type = opts.type ?? 'text';
  if (opts.id) input.id = opts.id;
  if (opts.value) input.value = opts.value;
  if (opts.placeholder) input.placeholder = opts.placeholder;
  if (opts.autocomplete) input.setAttribute('autocomplete', opts.autocomplete);
  if (opts.maxLength) input.maxLength = opts.maxLength;
  if (opts.required) input.required = true;
  return input;
}

export function selectInput(options: { value: string; label: string }[], value?: string): HTMLSelectElement {
  const select = el('select', { class: 'ew-input' });
  for (const o of options) {
    const opt = el('option', { text: o.label });
    opt.value = o.value;
    select.append(opt);
  }
  if (value) select.value = value;
  return select;
}

/** Pilha de modais: Esc fecha apenas o topo; foco fica preso no painel. */
interface ModalEntry {
  close(): void;
  element: HTMLElement;
}

const stack: ModalEntry[] = [];

/** true quando algum modal da interface está aberto (o mundo deve ficar pausado). */
export function hasOpenModal(): boolean {
  return stack.length > 0;
}

document.addEventListener(
  'keydown',
  (ev) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      top.close();
      return;
    }
    if (ev.key !== 'Tab') return;
    const focusables = [...top.element.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
    )].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!focusables.length) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    if (ev.shiftKey && document.activeElement === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault();
      first.focus();
    }
  },
  true,
);

export interface ModalOptions {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  wide?: boolean;
  className?: string;
  autoFocus?: 'first' | 'close' | 'none';
  onClose?: () => void;
}

export class Modal {
  readonly element: HTMLElement;
  readonly body: HTMLElement;
  readonly footer: HTMLElement;
  private lockKey: string;
  private previousFocus: Element | null;
  private closed = false;

  constructor(root: HTMLElement, private opts: ModalOptions) {
    this.lockKey = `panel:${opts.title}:${Math.random().toString(36).slice(2, 7)}`;
    this.previousFocus = document.activeElement;
    gameApi.getWorld()?.lockInput(this.lockKey);

    const header = el('header', { class: 'ew-modal-head' });
    if (opts.eyebrow) header.append(el('p', { class: 'ew-eyebrow', text: opts.eyebrow }));
    header.append(el('h2', { class: 'ew-modal-title', text: opts.title }));
    if (opts.subtitle) header.append(el('p', { class: 'ew-modal-sub', text: opts.subtitle }));
    const closeBtn = el('button', { class: 'ew-modal-close', type: 'button', ariaLabel: 'Fechar' });
    closeBtn.append(pixelIcon('close', 16));
    closeBtn.addEventListener('click', () => this.close());
    header.append(closeBtn);

    this.body = el('div', { class: 'ew-modal-body' });
    this.footer = el('footer', { class: 'ew-modal-foot' });
    const card = el('section', {
      class: `ew-modal ${opts.wide ? 'ew-modal--wide' : ''} ${opts.className ?? ''}`.trim(),
      role: 'dialog',
    });
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', `ew-modal-title-${stack.length}`);
    header.querySelector('.ew-modal-title')?.setAttribute('id', `ew-modal-title-${stack.length}`);
    card.append(header, this.body, this.footer);

    const backdrop = el('div', { class: 'ew-backdrop ew-ui' }, card);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) this.close();
    });

    this.element = backdrop;
    root.append(backdrop);
    stack.push(this);
    // Defer focus past the current keydown tick so E/L shortcut keys never type into newly focused inputs.
    setTimeout(() => {
      if (this.closed) return;
      const mode = this.opts.autoFocus ?? 'first';
      if (mode === 'none') {
        card.tabIndex = -1;
        card.focus({ preventScroll: true });
        return;
      }
      if (mode === 'close') {
        closeBtn.focus();
        return;
      }
      const first = card.querySelector<HTMLElement>('input,select,textarea,button:not(.ew-modal-close)');
      (first ?? closeBtn).focus();
    }, 0);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    const idx = stack.indexOf(this);
    if (idx >= 0) stack.splice(idx, 1);
    this.element.remove();
    gameApi.getWorld()?.unlockInput(this.lockKey);
    if (this.previousFocus instanceof HTMLElement) this.previousFocus.focus();
    this.opts.onClose?.();
  }
}

const TOAST_ICON: Record<'info' | 'success' | 'warn' | 'error', PixelIconName> = { info: 'info', success: 'check', warn: 'warn', error: 'error' };

let toastRoot: HTMLElement | null = null;

export function toast(text: string, kind: 'info' | 'success' | 'warn' | 'error' = 'info', ms = 4200) {
  if (!toastRoot) {
    toastRoot = el('div', { class: 'ew-toasts', role: 'status' });
    toastRoot.setAttribute('aria-live', 'polite');
    (document.getElementById('ui-root') ?? document.body).append(toastRoot);
  }
  const item = el('div', { class: `ew-toast ew-toast--${kind}`, role: 'status' }, el('span', { class: 'ew-toast-icon', ariaHidden: 'true' }, pixelIcon(TOAST_ICON[kind], 16)), el('span', { text }));
  toastRoot.append(item);
  setTimeout(() => {
    item.classList.add('ew-toast--out');
    setTimeout(() => item.remove(), 260);
  }, ms);
}

export function formatCoins(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(Math.max(0, Math.floor(n)));
}

export function clearNode(node: HTMLElement) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function section(title: string, ...children: (Node | string)[]): HTMLElement {
  const s = el('section', { class: 'ew-section' }, el('h3', { class: 'ew-section-title', text: title }));
  s.append(...children);
  return s;
}
