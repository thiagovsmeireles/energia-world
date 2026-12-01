import type { DirKeys } from '../../core/input';

/**
 * Controles de toque no visual Stardew Valley (madeira chanfrada e latão quente)
 * para andar, correr e interagir sem depender de teclado no celular.
 */
export class TouchControls {
  readonly element: HTMLElement;
  private held = new Set<'up' | 'down' | 'left' | 'right'>();
  private run = false;
  private joyPointer: number | null = null;
  private joy = { x: 0, y: 0 };
  private thumb: HTMLElement;
  private disabled = false;
  private actionButton!: HTMLButtonElement;

  constructor(root: HTMLElement, private readonly interact: () => void) {
    const styleId = 'ew-touch-controls-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
.ew-touch-controls{position:fixed;inset:auto 0 0;z-index:30;display:none;justify-content:space-between;align-items:end;padding:10px max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none}
.ew-touch-left,.ew-touch-right{display:flex;align-items:end;gap:10px;pointer-events:auto}
.ew-touch-pad{position:relative;width:118px;height:118px;border:3px solid #2b180a;border-radius:50%;background:rgba(62,32,12,.68);box-shadow:inset 0 0 0 2px #b56d33,0 4px 14px rgba(0,0,0,.55);touch-action:none}
.ew-touch-thumb{position:absolute;left:50%;top:50%;width:42px;height:42px;margin:-21px;border-radius:50%;background:linear-gradient(180deg,#f5c74e,#d8961c);border:2px solid #2b180a;box-shadow:0 3px 10px #0008;pointer-events:none}
.ew-touch-arrow{position:absolute;width:34px;height:34px;border:2px solid #2b180a;border-radius:5px;background:linear-gradient(180deg,#f6e6c5,#dfc189);color:#2b180a;font:900 15px system-ui;box-shadow:0 2px 0 #4d260b;touch-action:none}
.ew-touch-arrow[data-dir=up]{top:-4px;left:39px}.ew-touch-arrow[data-dir=down]{bottom:-4px;left:39px}.ew-touch-arrow[data-dir=left]{left:-4px;top:39px}.ew-touch-arrow[data-dir=right]{right:-4px;top:39px}
.ew-touch-action{min-width:70px;min-height:70px;padding:8px 10px;border:3px solid #2b180a;border-radius:50%;background:linear-gradient(180deg,#f5c74e,#d8961c);color:#2b180a;font:900 12px system-ui,'Segoe UI',sans-serif;box-shadow:inset 0 1px 0 #ffe9a1,0 4px 0 #4d260b,0 6px 14px #0008;touch-action:none}
.ew-touch-run{min-width:54px;min-height:54px;border-color:#2b180a;background:linear-gradient(180deg,#8f4f22,#693613);color:#f6e6c5;font-size:11px;box-shadow:inset 0 1px 0 #c98643,0 3px 0 #2b180a}
.ew-touch-controls button:active,.ew-touch-controls button.is-pressed{background:#ffe580;color:#2b180a;transform:scale(.95)}
.ew-touch-controls.is-disabled{opacity:.35;pointer-events:none}
html.ew-touch .ew-touch-controls.is-enabled{display:flex}
@media (pointer:coarse),(max-width:820px){.ew-touch-controls.is-enabled{display:flex}}
@media (max-width:520px){.ew-touch-pad{width:104px;height:104px}.ew-touch-arrow{width:30px;height:30px;font-size:14px}.ew-touch-arrow[data-dir=up]{left:34px}.ew-touch-arrow[data-dir=down]{left:34px}.ew-touch-arrow[data-dir=left]{top:34px}.ew-touch-arrow[data-dir=right]{top:34px}.ew-touch-action{min-width:62px;min-height:62px;font-size:11px}.ew-touch-run{min-width:48px;min-height:48px;font-size:10px}}
`;
      document.head.append(style);
    }

    this.element = document.createElement('div');
    this.element.className = 'ew-touch-controls is-enabled';
    this.element.setAttribute('aria-label', 'Controles de toque do jogo');
    const left = document.createElement('div');
    left.className = 'ew-touch-left';
    const pad = document.createElement('div');
    pad.className = 'ew-touch-pad';
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Direcional de movimento');
    this.thumb = document.createElement('div');
    this.thumb.className = 'ew-touch-thumb';
    pad.append(this.thumb);

    const arrows: [keyof DirKeys, string][] = [['up', '▲'], ['left', '◀'], ['right', '▶'], ['down', '▼']];
    for (const [dir, icon] of arrows) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ew-touch-arrow';
      button.dataset.dir = dir;
      button.textContent = icon;
      button.setAttribute('aria-label', `Mover ${this.directionName(dir)}`);
      this.bindHold(button, () => this.held.add(dir), () => this.held.delete(dir));
      pad.append(button);
    }

    pad.addEventListener('pointerdown', this.onJoyDown);
    pad.addEventListener('pointermove', this.onJoyMove);
    pad.addEventListener('pointerup', this.onJoyEnd);
    pad.addEventListener('pointercancel', this.onJoyEnd);
    pad.addEventListener('touchstart', this.onTouchJoy, { passive: false });
    pad.addEventListener('touchmove', this.onTouchJoy, { passive: false });
    pad.addEventListener('touchend', this.onTouchJoyEnd, { passive: false });
    pad.addEventListener('touchcancel', this.onTouchJoyEnd, { passive: false });
    left.append(pad);

    const right = document.createElement('div');
    right.className = 'ew-touch-right';
    const run = document.createElement('button');
    run.type = 'button';
    run.className = 'ew-touch-action ew-touch-run';
    run.textContent = 'Correr';
    run.setAttribute('aria-label', 'Correr enquanto pressionado');
    this.bindHold(run, () => { this.run = true; }, () => { this.run = false; });
    this.actionButton = document.createElement('button');
    this.actionButton.type = 'button';
    this.actionButton.className = 'ew-touch-action';
    this.setActionLabel('Ação', 'Interagir com objeto ou pessoa próxima');
    this.actionButton.addEventListener('click', this.interact);
    right.append(run, this.actionButton);

    this.element.append(left, right);
    root.append(this.element);
  }

  read(): DirKeys & { run: boolean } {
    return {
      up: this.held.has('up') || this.joy.y < -0.35,
      down: this.held.has('down') || this.joy.y > 0.35,
      left: this.held.has('left') || this.joy.x < -0.35,
      right: this.held.has('right') || this.joy.x > 0.35,
      run: this.run,
    };
  }

  setEnabled(enabled: boolean) {
    this.disabled = !enabled;
    this.element.classList.toggle('is-disabled', !enabled);
    if (!enabled) this.reset();
  }

  setActionLabel(label: string, ariaLabel = label) {
    this.actionButton.textContent = label;
    this.actionButton.setAttribute('aria-label', ariaLabel);
  }

  destroy() {
    this.reset();
    this.element.remove();
  }

  private bindHold(button: HTMLButtonElement, down: () => void, up: () => void) {
    button.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      button.setPointerCapture(ev.pointerId);
      button.classList.add('is-pressed');
      down();
    });
    const release = () => { button.classList.remove('is-pressed'); up(); };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }

  private onJoyDown = (ev: PointerEvent) => {
    if ((ev.target as HTMLElement).closest('.ew-touch-arrow') || this.disabled) return;
    ev.preventDefault();
    this.joyPointer = ev.pointerId;
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    this.updateJoy(ev);
  };

  private onJoyMove = (ev: PointerEvent) => {
    if (ev.pointerId === this.joyPointer) this.updateJoy(ev);
  };

  private onJoyEnd = (ev: PointerEvent) => {
    if (ev.pointerId !== this.joyPointer) return;
    this.joyPointer = null;
    this.joy = { x: 0, y: 0 };
    this.thumb.style.transform = 'translate(0,0)';
  };

  private onTouchJoy = (ev: TouchEvent) => {
    if (this.disabled || (ev.target as HTMLElement).closest('.ew-touch-arrow')) return;
    const touch = ev.changedTouches[0];
    if (!touch) return;
    ev.preventDefault();
    this.updateJoyAt(touch.clientX, touch.clientY, ev.currentTarget as HTMLElement);
  };

  private onTouchJoyEnd = (ev: TouchEvent) => {
    ev.preventDefault();
    this.joy = { x: 0, y: 0 };
    this.thumb.style.transform = 'translate(0,0)';
  };

  private updateJoy(ev: PointerEvent) {
    this.updateJoyAt(ev.clientX, ev.clientY, ev.currentTarget as HTMLElement);
  }

  private updateJoyAt(clientX: number, clientY: number, pad: HTMLElement) {
    const rect = pad.getBoundingClientRect();
    const radius = Math.min(rect.width, rect.height) * 0.34;
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale;
    const y = dy * scale;
    this.joy = { x: x / radius, y: y / radius };
    this.thumb.style.transform = `translate(${x}px,${y}px)`;
  }

  private reset() {
    this.held.clear();
    this.run = false;
    this.joy = { x: 0, y: 0 };
    this.joyPointer = null;
    this.thumb.style.transform = 'translate(0,0)';
    this.element.querySelectorAll('.is-pressed').forEach((x) => x.classList.remove('is-pressed'));
  }

  private directionName(dir: keyof DirKeys): string {
    return ({ up: 'para cima', down: 'para baixo', left: 'para a esquerda', right: 'para a direita' })[dir];
  }
}
