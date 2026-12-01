import type { VehicleSpec } from '@energia/game-core';
import type { VehiclePhysicsState } from '../core/vehiclePhysics';

export interface VehicleHudActions {
  onHorn?: () => void;
  onExit?: () => void;
}

export class VehicleHud {
  private readonly rootEl: HTMLDivElement;
  private readonly nameEl: HTMLElement;
  private readonly teamEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly gearEl: HTMLElement;
  private readonly rpmFill: HTMLElement;
  private readonly surfaceEl: HTMLElement;

  constructor(parent: HTMLElement, actions: VehicleHudActions = {}) {
    injectStyles();

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'ew-vehicle-hud';
    this.rootEl.setAttribute('role', 'region');
    this.rootEl.setAttribute('aria-label', 'Painel do veículo');
    this.rootEl.hidden = true;

    const top = document.createElement('div');
    top.className = 'ew-vehicle-hud__top';

    const info = document.createElement('div');
    info.className = 'ew-vehicle-hud__info';
    this.nameEl = document.createElement('strong');
    this.teamEl = document.createElement('span');
    this.teamEl.className = 'ew-vehicle-hud__badge';
    info.append(this.nameEl, this.teamEl);

    const metrics = document.createElement('div');
    metrics.className = 'ew-vehicle-hud__metrics';

    this.gearEl = document.createElement('span');
    this.gearEl.className = 'ew-vehicle-hud__gear';
    this.gearEl.textContent = 'N';

    this.speedEl = document.createElement('span');
    this.speedEl.className = 'ew-vehicle-hud__speed';
    this.speedEl.textContent = '0 km/h';

    this.surfaceEl = document.createElement('span');
    this.surfaceEl.className = 'ew-vehicle-hud__surface';
    this.surfaceEl.textContent = 'Concreto';

    metrics.append(this.gearEl, this.speedEl, this.surfaceEl);
    top.append(info, metrics);

    const rpmTrack = document.createElement('div');
    rpmTrack.className = 'ew-vehicle-hud__rpm';
    this.rpmFill = document.createElement('i');
    rpmTrack.appendChild(this.rpmFill);

    const controls = document.createElement('div');
    controls.className = 'ew-vehicle-hud__hint ew-pc-only';
    controls.textContent = 'W/↑ Acelerar · S/↓ Frear/Ré · A/D Volante · Shift Freio de mão · H Buzina · E Sair';

    const touchBar = document.createElement('div');
    touchBar.className = 'ew-vehicle-hud__touch ew-touch-only';
    const hornBtn = document.createElement('button');
    hornBtn.type = 'button';
    hornBtn.className = 'ew-vehicle-hud__tbtn';
    hornBtn.textContent = 'Buzina';
    hornBtn.addEventListener('click', () => actions.onHorn?.());
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'ew-vehicle-hud__tbtn ew-vehicle-hud__tbtn--exit';
    exitBtn.textContent = 'Sair do veículo';
    exitBtn.addEventListener('click', () => actions.onExit?.());
    touchBar.append(hornBtn, exitBtn);

    this.rootEl.append(top, rpmTrack, controls, touchBar);
    parent.appendChild(this.rootEl);
  }

  show(spec: VehicleSpec) {
    this.nameEl.textContent = spec.name;
    this.teamEl.textContent = spec.team === 'LINHA_VIVA' ? 'Linha Viva' : spec.team === 'LINHA_MORTA' ? 'Linha Morta' : 'Apoio';
    this.rootEl.hidden = false;
  }

  update(phys: VehiclePhysicsState) {
    this.speedEl.textContent = `${phys.kmh} km/h`;
    this.gearEl.textContent = phys.gear;
    this.gearEl.dataset.gear = phys.gear;
    this.rpmFill.style.width = `${Math.round(phys.rpm * 100)}%`;
    this.surfaceEl.textContent = phys.surface.wet ? `${phys.surface.label} · Molhado` : phys.surface.label;
  }

  hide() {
    this.rootEl.hidden = true;
  }

  destroy() {
    this.rootEl.remove();
  }
}

let stylesAdded = false;
function injectStyles() {
  if (stylesAdded || typeof document === 'undefined') return;
  stylesAdded = true;
  const s = document.createElement('style');
  s.textContent = `
.ew-vehicle-hud{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:26;width:min(540px,92vw);padding:9px 14px;background:linear-gradient(180deg,#593014,#3e200c);border:3px solid #2b180a;border-radius:5px;box-shadow:inset 0 0 0 2px #b56d33,0 5px 0 #1f1106,0 10px 24px rgba(0,0,0,.6);color:#f6e6c5;font-family:system-ui,'Segoe UI',sans-serif;pointer-events:none}
.ew-vehicle-hud[hidden]{display:none}
.ew-vehicle-hud__top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ew-vehicle-hud__info{display:flex;align-items:center;gap:8px}
.ew-vehicle-hud__info strong{font-size:14px;color:#fff4dc}
.ew-vehicle-hud__badge{font-size:10px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;padding:2px 6px;border-radius:3px;background:#2b180a;border:1px solid #f2b705;color:#f2b705}
.ew-vehicle-hud__metrics{display:flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums}
.ew-vehicle-hud__gear{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:3px;background:#2b180a;border:2px solid #f2b705;font-size:12px;font-weight:900;color:#f2b705}
.ew-vehicle-hud__gear[data-gear="R"]{background:#7b221a;border-color:#ff9e9e;color:#fff}
.ew-vehicle-hud__speed{font-size:15px;font-weight:900;min-width:68px;text-align:right;color:#fff}
.ew-vehicle-hud__surface{font-size:11px;padding:2px 7px;border-radius:3px;background:rgba(43,24,10,.65);border:1px solid #8f4f22;color:#f6e6c5}
.ew-vehicle-hud__rpm{height:5px;margin:7px 0 6px;background:#231307;border:1px solid #8f4f22;border-radius:2px;overflow:hidden}
.ew-vehicle-hud__rpm i{display:block;height:100%;width:15%;background:linear-gradient(90deg,#2bb673,#f2b705 75%,#e5484d);transition:width .06s linear}
.ew-vehicle-hud__hint{font-size:11px;color:#ead09e;text-align:center}
.ew-vehicle-hud__touch{display:flex;gap:8px;justify-content:center;pointer-events:auto;margin-top:4px}
.ew-vehicle-hud__tbtn{padding:6px 12px;border:2px solid #2b180a;border-radius:4px;background:linear-gradient(180deg,#f6e6c5,#dfc189);color:#2b180a;font:900 12px system-ui,'Segoe UI',sans-serif;cursor:pointer}
.ew-vehicle-hud__tbtn--exit{background:linear-gradient(180deg,#f5c74e,#d8961c)}
@media(max-width:600px){.ew-vehicle-hud{padding:7px 10px;bottom:8px;top:auto}.ew-vehicle-hud__hint{font-size:10px}}
`;
  document.head.appendChild(s);
}
