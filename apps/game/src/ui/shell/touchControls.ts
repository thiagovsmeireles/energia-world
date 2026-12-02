import type { DirKeys } from '../../core/input';

export type TouchDriveMode = 'stick' | 'pedals';

export interface TouchReadState extends DirKeys {
  run: boolean;
  analog: { x: number; y: number };
  driveMode: TouchDriveMode;
  gas: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
}

const STORAGE_DRIVE_MODE = 'energia.touchDriveMode';
const DEADZONE = 0.18;

function loadDriveMode(): TouchDriveMode {
  try {
    return window.localStorage?.getItem(STORAGE_DRIVE_MODE) === 'pedals' ? 'pedals' : 'stick';
  } catch {
    return 'stick';
  }
}

function saveDriveMode(mode: TouchDriveMode) {
  try {
    window.localStorage?.setItem(STORAGE_DRIVE_MODE, mode);
  } catch {
    /* ignore */
  }
}

/**
 * Controles de toque no visual pixel próprio (madeira chanfrada e latão quente),
 * com multi-touch real via Pointer Events, joystick analógico 360° contínuo e
 * dois modos de direção no celular (Joystick Direto ou Pedais Clássicos).
 */
export class TouchControls {
  readonly element: HTMLElement;
  private joyPointer: number | null = null;
  private joy = { x: 0, y: 0 };
  private thumb: HTMLElement;
  private pad: HTMLElement;
  private padArrows: Record<'up' | 'down' | 'left' | 'right', HTMLElement>;
  private disabled = false;
  private driving = false;
  private driveMode: TouchDriveMode = loadDriveMode();

  private running = false;
  private runButton: HTMLButtonElement;
  private actionButton: HTMLButtonElement;

  private steerLeftHeld = new Set<number>();
  private steerRightHeld = new Set<number>();
  private gasHeld = new Set<number>();
  private brakeHeld = new Set<number>();

  private steerLeftBtn: HTMLButtonElement;
  private steerRightBtn: HTMLButtonElement;
  private gasBtn: HTMLButtonElement;
  private brakeBtn: HTMLButtonElement;
  private resetHandlers: (() => void)[] = [];
  private lastPointerActionAt = 0;

  constructor(root: HTMLElement, private readonly interact: () => void) {
    const styleId = 'ew-touch-controls-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
.ew-touch-controls{position:fixed;inset:auto 0 0;z-index:30;display:none;justify-content:space-between;align-items:end;padding:10px max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.ew-touch-left,.ew-touch-right{display:flex;align-items:end;gap:10px;pointer-events:auto;touch-action:none}
.ew-touch-right{flex-direction:column;align-items:end;gap:8px}
.ew-touch-walk-btns,.ew-touch-drive-pedals,.ew-touch-drive-steer{display:flex;align-items:end;gap:8px;touch-action:none}
.ew-touch-controls[data-mode="walk"] .ew-touch-drive-pedals,
.ew-touch-controls[data-mode="walk"] .ew-touch-drive-steer,
.ew-touch-controls[data-mode="drive"] .ew-touch-run{display:none!important}
.ew-touch-controls[data-mode="drive"][data-drive-style="stick"] .ew-touch-drive-steer{display:none!important}
.ew-touch-controls[data-mode="drive"][data-drive-style="pedals"] .ew-touch-pad{display:none!important}
.ew-touch-pad{position:relative;width:132px;height:132px;border:3px solid #2b180a;border-radius:50%;background:radial-gradient(circle at 50% 45%,rgba(92,50,18,.78),rgba(48,24,8,.84));box-shadow:inset 0 0 0 2px #b56d33,0 4px 14px rgba(0,0,0,.55);touch-action:none}
.ew-touch-pad::before{content:'';position:absolute;inset:14px;border-radius:50%;border:1px dashed rgba(246,230,197,.26);pointer-events:none}
.ew-touch-thumb{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:linear-gradient(180deg,#f7cb4d,#d8961c);border:2px solid #2b180a;box-shadow:inset 0 2px 0 #ffebb0,0 3px 10px #0008;pointer-events:none;transition:transform .04s linear}
.ew-touch-arrow-ind{position:absolute;width:24px;height:24px;display:grid;place-items:center;color:rgba(246,230,197,.62);font:900 13px system-ui;pointer-events:none;transition:color .08s ease,transform .08s ease}
.ew-touch-arrow-ind.is-lit{color:#ffe580;transform:scale(1.18)}
.ew-touch-arrow-ind[data-dir=up]{top:4px;left:50%;margin-left:-12px}
.ew-touch-arrow-ind[data-dir=down]{bottom:4px;left:50%;margin-left:-12px}
.ew-touch-arrow-ind[data-dir=left]{left:4px;top:50%;margin-top:-12px}
.ew-touch-arrow-ind[data-dir=right]{right:4px;top:50%;margin-top:-12px}
.ew-touch-action{min-width:72px;min-height:72px;padding:8px 12px;border:3px solid #2b180a;border-radius:50%;background:linear-gradient(180deg,#f7cb4d,#d8961c);color:#2b180a;font:900 12px system-ui,'Segoe UI',sans-serif;box-shadow:inset 0 1px 0 #ffe9a1,0 4px 0 #4d260b,0 6px 14px #0008;touch-action:none;cursor:pointer}
.ew-touch-controls[data-mode="drive"] .ew-touch-action{min-width:0;min-height:34px;border-radius:6px;padding:5px 12px;font-size:11px;box-shadow:inset 0 1px 0 #ffe9a1,0 3px 0 #4d260b}
.ew-touch-run{min-width:58px;min-height:58px;border-radius:50%;border:3px solid #2b180a;background:linear-gradient(180deg,#8f4f22,#693613);color:#f6e6c5;font:900 11px system-ui,'Segoe UI',sans-serif;box-shadow:inset 0 1px 0 #c98643,0 3px 0 #2b180a;touch-action:none;cursor:pointer}
.ew-touch-run.is-active{background:linear-gradient(180deg,#43c478,#268f52);color:#fff8ea;border-color:#133d23;box-shadow:inset 0 1px 0 #8ef2b5,0 3px 0 #133d23}
.ew-touch-steer-btn{width:62px;height:66px;border:3px solid #2b180a;border-radius:8px;background:linear-gradient(180deg,#f6e6c5,#dfc189);color:#2b180a;font:900 22px system-ui,'Segoe UI',sans-serif;box-shadow:inset 0 1px 0 #fff7e2,0 4px 0 #4d260b,0 6px 12px rgba(0,0,0,.45);touch-action:none;cursor:pointer}
.ew-touch-pedal{border:3px solid #2b180a;border-radius:8px;font:900 11px system-ui,'Segoe UI',sans-serif;letter-spacing:.03em;text-transform:uppercase;box-shadow:0 4px 0 #231105,0 6px 14px rgba(0,0,0,.5);touch-action:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.ew-touch-brake{width:66px;height:56px;background:linear-gradient(180deg,#e4605e,#a72b29);color:#fff7f0;box-shadow:inset 0 1px 0 #ffa7a6,0 4px 0 #3a0e0d,0 6px 14px rgba(0,0,0,.5)}
.ew-touch-gas{width:78px;height:68px;background:linear-gradient(180deg,#43c478,#268f52);color:#fff8ea;border-color:#133d23;box-shadow:inset 0 1px 0 #8ef2b5,0 4px 0 #133d23,0 6px 14px rgba(0,0,0,.5)}
.ew-touch-pedal small{font-size:9px;font-weight:800;opacity:.92;letter-spacing:0}
.ew-touch-controls button:active,.ew-touch-controls button.is-pressed{filter:brightness(1.12);transform:translateY(2px) scale(.97)}
.ew-touch-controls.is-disabled{opacity:.35;pointer-events:none}
html.ew-touch .ew-touch-controls.is-enabled{display:flex}
@media (pointer:coarse),(max-width:820px){.ew-touch-controls.is-enabled{display:flex}}
@media (max-width:480px),(max-height:460px){
  .ew-touch-pad{width:116px;height:116px}
  .ew-touch-thumb{width:42px;height:42px;margin:-21px}
  .ew-touch-action{min-width:64px;min-height:64px;font-size:11px}
  .ew-touch-run{min-width:52px;min-height:52px;font-size:10px}
  .ew-touch-steer-btn{width:56px;height:58px;font-size:20px}
  .ew-touch-brake{width:60px;height:50px;font-size:10px}
  .ew-touch-gas{width:70px;height:60px;font-size:10px}
}
`;
      document.head.append(style);
    }

    this.element = document.createElement('div');
    this.element.className = 'ew-touch-controls is-enabled';
    this.element.dataset.mode = 'walk';
    this.element.dataset.driveStyle = this.driveMode;
    this.element.setAttribute('aria-label', 'Controles de toque do jogo');

    // Esquerda: joystick analógico contínuo 360° + volante em pedais (modo Pedais)
    const left = document.createElement('div');
    left.className = 'ew-touch-left';

    this.pad = document.createElement('div');
    this.pad.className = 'ew-touch-pad';
    this.pad.setAttribute('role', 'group');
    this.pad.setAttribute('aria-label', 'Direcional analógico 360 graus');
    this.thumb = document.createElement('div');
    this.thumb.className = 'ew-touch-thumb';
    this.pad.append(this.thumb);

    const dirs: ['up' | 'down' | 'left' | 'right', string][] = [
      ['up', '▲'],
      ['down', '▼'],
      ['left', '◀'],
      ['right', '▶'],
    ];
    this.padArrows = {} as Record<'up' | 'down' | 'left' | 'right', HTMLElement>;
    for (const [dir, icon] of dirs) {
      const ind = document.createElement('span');
      ind.className = 'ew-touch-arrow-ind';
      ind.dataset.dir = dir;
      ind.textContent = icon;
      ind.setAttribute('aria-hidden', 'true');
      this.pad.append(ind);
      this.padArrows[dir] = ind;
    }

    this.pad.addEventListener('pointerdown', this.onJoyDown);
    this.pad.addEventListener('pointermove', this.onJoyMove);
    this.pad.addEventListener('pointerup', this.onJoyEnd);
    this.pad.addEventListener('pointercancel', this.onJoyEnd);
    this.pad.addEventListener('lostpointercapture', this.onJoyEnd);

    const steerGroup = document.createElement('div');
    steerGroup.className = 'ew-touch-drive-steer';
    steerGroup.setAttribute('role', 'group');
    steerGroup.setAttribute('aria-label', 'Volante esquerda e direita');

    this.steerLeftBtn = document.createElement('button');
    this.steerLeftBtn.type = 'button';
    this.steerLeftBtn.className = 'ew-touch-steer-btn';
    this.steerLeftBtn.dataset.steer = 'left';
    this.steerLeftBtn.textContent = '◀';
    this.steerLeftBtn.setAttribute('aria-label', 'Virar à esquerda');
    this.bindHoldSet(this.steerLeftBtn, this.steerLeftHeld);

    this.steerRightBtn = document.createElement('button');
    this.steerRightBtn.type = 'button';
    this.steerRightBtn.className = 'ew-touch-steer-btn';
    this.steerRightBtn.dataset.steer = 'right';
    this.steerRightBtn.textContent = '▶';
    this.steerRightBtn.setAttribute('aria-label', 'Virar à direita');
    this.bindHoldSet(this.steerRightBtn, this.steerRightHeld);

    steerGroup.append(this.steerLeftBtn, this.steerRightBtn);
    left.append(this.pad, steerGroup);

    // Direita: topo = botão contextual (Ação), base = Correr (a pé) OU Ré/Freio + Acelerar (dirigindo)
    const right = document.createElement('div');
    right.className = 'ew-touch-right';

    const walkRow = document.createElement('div');
    walkRow.className = 'ew-touch-walk-btns';

    this.runButton = document.createElement('button');
    this.runButton.type = 'button';
    this.runButton.className = 'ew-touch-run';
    this.runButton.textContent = 'Correr';
    this.runButton.setAttribute('aria-label', 'Alternar corrida');
    this.runButton.setAttribute('aria-pressed', 'false');
    this.runButton.addEventListener('pointerdown', (ev) => {
      if (this.disabled) return;
      ev.preventDefault();
      this.running = !this.running;
      this.runButton.classList.toggle('is-active', this.running);
      this.runButton.textContent = this.running ? 'Correndo' : 'Correr';
      this.runButton.setAttribute('aria-pressed', String(this.running));
    });

    this.actionButton = document.createElement('button');
    this.actionButton.type = 'button';
    this.actionButton.className = 'ew-touch-action';
    this.setActionLabel('Ação', 'Interagir com objeto ou pessoa próxima');
    this.actionButton.addEventListener('pointerdown', (ev) => {
      if (this.disabled) return;
      ev.preventDefault();
      this.lastPointerActionAt = performance.now();
      this.actionButton.classList.add('is-pressed');
      this.interact();
    });
    const clearActionPressed = () => this.actionButton.classList.remove('is-pressed');
    this.actionButton.addEventListener('pointerup', clearActionPressed);
    this.actionButton.addEventListener('pointercancel', clearActionPressed);
    this.actionButton.addEventListener('click', () => {
      if (this.disabled || performance.now() - this.lastPointerActionAt < 400) return;
      this.interact();
    });

    walkRow.append(this.runButton, this.actionButton);

    const drivePedals = document.createElement('div');
    drivePedals.className = 'ew-touch-drive-pedals';
    drivePedals.setAttribute('role', 'group');
    drivePedals.setAttribute('aria-label', 'Pedais do veículo');

    this.brakeBtn = document.createElement('button');
    this.brakeBtn.type = 'button';
    this.brakeBtn.className = 'ew-touch-pedal ew-touch-brake';
    this.brakeBtn.dataset.pedal = 'brake';
    this.brakeBtn.innerHTML = '<span>FREIO</span><small>ou Ré</small>';
    this.brakeBtn.setAttribute('aria-label', 'Freiar ou engatar ré');
    this.bindHoldSet(this.brakeBtn, this.brakeHeld);

    this.gasBtn = document.createElement('button');
    this.gasBtn.type = 'button';
    this.gasBtn.className = 'ew-touch-pedal ew-touch-gas';
    this.gasBtn.dataset.pedal = 'gas';
    this.gasBtn.innerHTML = '<span>ACELERAR</span><small>Segurar</small>';
    this.gasBtn.setAttribute('aria-label', 'Acelerar veículo');
    this.bindHoldSet(this.gasBtn, this.gasHeld);

    drivePedals.append(this.brakeBtn, this.gasBtn);
    right.append(walkRow, drivePedals);

    this.element.append(left, right);
    root.append(this.element);
  }

  getDriveMode(): TouchDriveMode {
    return this.driveMode;
  }

  setDriveMode(mode: TouchDriveMode) {
    this.driveMode = mode;
    this.element.dataset.driveStyle = mode;
    saveDriveMode(mode);
    this.clearDriveHolds();
  }

  toggleDriveMode(): TouchDriveMode {
    const next: TouchDriveMode = this.driveMode === 'stick' ? 'pedals' : 'stick';
    this.setDriveMode(next);
    return next;
  }

  setDrivingMode(driving: boolean) {
    if (this.driving === driving) return;
    this.driving = driving;
    this.element.dataset.mode = driving ? 'drive' : 'walk';
    this.clearDriveHolds();
    if (!driving) {
      this.joyPointer = null;
      this.joy = { x: 0, y: 0 };
      this.updatePadVisual();
    }
  }

  read(): TouchReadState {
    const steerLeft = this.steerLeftHeld.size > 0;
    const steerRight = this.steerRightHeld.size > 0;
    const gas = this.gasHeld.size > 0;
    const brake = this.brakeHeld.size > 0;
    const stickLeft = this.joy.x < -DEADZONE;
    const stickRight = this.joy.x > DEADZONE;
    const stickUp = this.joy.y < -DEADZONE;
    const stickDown = this.joy.y > DEADZONE;

    return {
      up: this.driving ? gas : stickUp,
      down: this.driving ? brake : stickDown,
      left: this.driving && this.driveMode === 'pedals' ? steerLeft : stickLeft,
      right: this.driving && this.driveMode === 'pedals' ? steerRight : stickRight,
      run: !this.driving && this.running,
      analog: { x: this.joy.x, y: this.joy.y },
      driveMode: this.driveMode,
      gas,
      brake,
      steerLeft,
      steerRight,
      handbrake: false,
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

  private bindHoldSet(button: HTMLButtonElement, set: Set<number>) {
    button.addEventListener('pointerdown', (ev) => {
      if (this.disabled) return;
      ev.preventDefault();
      set.add(ev.pointerId);
      button.classList.add('is-pressed');
      try {
        button.setPointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
    });
    const release = (ev: PointerEvent) => {
      set.delete(ev.pointerId);
      if (set.size === 0) button.classList.remove('is-pressed');
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    this.resetHandlers.push(() => {
      set.clear();
      button.classList.remove('is-pressed');
    });
  }

  private onJoyDown = (ev: PointerEvent) => {
    if (this.disabled || this.joyPointer !== null) return;
    ev.preventDefault();
    this.joyPointer = ev.pointerId;
    try {
      this.pad.setPointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
    this.updateJoyAt(ev.clientX, ev.clientY);
  };

  private onJoyMove = (ev: PointerEvent) => {
    if (ev.pointerId === this.joyPointer) this.updateJoyAt(ev.clientX, ev.clientY);
  };

  private onJoyEnd = (ev: PointerEvent) => {
    if (ev.pointerId !== this.joyPointer) return;
    this.joyPointer = null;
    this.joy = { x: 0, y: 0 };
    this.updatePadVisual();
  };

  private updateJoyAt(clientX: number, clientY: number) {
    const rect = this.pad.getBoundingClientRect();
    const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.36);
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale;
    const y = dy * scale;
    this.joy = { x: x / radius, y: y / radius };
    this.updatePadVisual(x, y);
  }

  private updatePadVisual(px = 0, py = 0) {
    this.thumb.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    this.padArrows.up.classList.toggle('is-lit', this.joy.y < -DEADZONE);
    this.padArrows.down.classList.toggle('is-lit', this.joy.y > DEADZONE);
    this.padArrows.left.classList.toggle('is-lit', this.joy.x < -DEADZONE);
    this.padArrows.right.classList.toggle('is-lit', this.joy.x > DEADZONE);
  }

  private clearDriveHolds() {
    for (const fn of this.resetHandlers) fn();
  }

  private reset() {
    this.clearDriveHolds();
    this.running = false;
    this.runButton.classList.remove('is-active');
    this.runButton.textContent = 'Correr';
    this.runButton.setAttribute('aria-pressed', 'false');
    this.joy = { x: 0, y: 0 };
    this.joyPointer = null;
    this.updatePadVisual();
    this.element.querySelectorAll('.is-pressed').forEach((x) => x.classList.remove('is-pressed'));
  }
}
