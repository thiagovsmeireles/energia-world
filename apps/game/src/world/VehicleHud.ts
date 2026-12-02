import type { VehicleSpec } from '@energia/game-core';
import type { VehiclePhysicsState } from '../core/vehiclePhysics';

export interface VehicleHudActions {
  onHorn?: () => void;
  onExit?: () => void;
  onPassenger?: () => void;
  onToggleDriveMode?: () => void;
}

export class VehicleHud {
  private readonly rootEl: HTMLDivElement;
  private readonly nameEl: HTMLElement;
  private readonly teamEl: HTMLElement;
  private readonly occEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly gearEl: HTMLElement;
  private readonly rpmFill: HTMLElement;
  private readonly surfaceEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly passBtn: HTMLButtonElement;
  private readonly touchPassBtn: HTMLButtonElement;
  private readonly touchHornBtn: HTMLButtonElement;
  private readonly touchModeBtn: HTMLButtonElement;
  private isRemotePassenger = false;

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
    this.occEl = document.createElement('span');
    this.occEl.className = 'ew-vehicle-hud__occ';
    this.occEl.textContent = '0/2 pass.';
    this.passBtn = document.createElement('button');
    this.passBtn.type = 'button';
    this.passBtn.className = 'ew-vehicle-hud__pbtn ew-pc-only';
    this.passBtn.textContent = '+ Passageiro (G)';
    this.passBtn.addEventListener('click', () => actions.onPassenger?.());
    info.append(this.nameEl, this.teamEl, this.occEl, this.passBtn);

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

    this.hintEl = document.createElement('div');
    this.hintEl.className = 'ew-vehicle-hud__hint ew-pc-only';
    this.hintEl.textContent =
      'W/↑ Acelerar · S/↓ Ré · A/D Volante · Shift Freio de mão · G Passageiros · H Buzina · E Sair';

    const touchBar = document.createElement('div');
    touchBar.className = 'ew-vehicle-hud__touch ew-touch-only';
    this.touchHornBtn = document.createElement('button');
    this.touchHornBtn.type = 'button';
    this.touchHornBtn.className = 'ew-vehicle-hud__tbtn';
    this.touchHornBtn.textContent = 'Buzina';
    this.touchHornBtn.addEventListener('click', () => actions.onHorn?.());

    this.touchPassBtn = document.createElement('button');
    this.touchPassBtn.type = 'button';
    this.touchPassBtn.className = 'ew-vehicle-hud__tbtn';
    this.touchPassBtn.textContent = '+ Pass.';
    this.touchPassBtn.addEventListener('click', () => actions.onPassenger?.());

    this.touchModeBtn = document.createElement('button');
    this.touchModeBtn.type = 'button';
    this.touchModeBtn.className = 'ew-vehicle-hud__tbtn ew-vehicle-hud__tbtn--mode';
    this.touchModeBtn.dataset.driveToggle = '1';
    this.touchModeBtn.textContent = 'Modo: Direto';
    this.touchModeBtn.setAttribute('aria-label', 'Alternar estilo de direção entre Joystick Direto e Pedais');
    this.touchModeBtn.addEventListener('click', () => actions.onToggleDriveMode?.());

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'ew-vehicle-hud__tbtn ew-vehicle-hud__tbtn--exit';
    exitBtn.textContent = 'Sair';
    exitBtn.setAttribute('aria-label', 'Sair do veículo');
    exitBtn.addEventListener('click', () => actions.onExit?.());
    touchBar.append(this.touchHornBtn, this.touchPassBtn, this.touchModeBtn, exitBtn);

    this.rootEl.append(top, rpmTrack, this.hintEl, touchBar);
    parent.appendChild(this.rootEl);
  }

  setDriveMode(mode: 'stick' | 'pedals') {
    this.touchModeBtn.textContent = mode === 'stick' ? 'Modo: Direto' : 'Modo: Pedais';
  }

  show(spec: VehicleSpec, passengerNames: string[] = []) {
    this.isRemotePassenger = false;
    this.nameEl.textContent = spec.name;
    this.teamEl.textContent = spec.team === 'LINHA_VIVA' ? 'Linha Viva' : spec.team === 'LINHA_MORTA' ? 'Linha Morta' : 'Apoio';
    this.touchHornBtn.hidden = false;
    this.touchModeBtn.hidden = false;
    this.hintEl.textContent =
      'W/↑ Acelerar · S/↓ Ré · A/D Volante · Shift Freio de mão · G Passageiros · H Buzina · E Sair';
    this.setPassengers(passengerNames, spec.maxPassengers);
    this.rootEl.hidden = false;
  }

  showRide(specName: string, driverName: string, seat: number, maxPassengers: number) {
    this.isRemotePassenger = true;
    this.nameEl.textContent = `Carona · ${specName}`;
    this.teamEl.textContent = `Assento ${seat}/${Math.max(1, maxPassengers)}`;
    this.occEl.textContent = `Motorista: ${driverName}`;
    this.passBtn.hidden = true;
    this.touchPassBtn.hidden = true;
    this.touchHornBtn.hidden = true;
    this.touchModeBtn.hidden = true;
    this.gearEl.textContent = 'P';
    this.speedEl.textContent = 'Carona';
    this.surfaceEl.textContent = 'Online';
    this.rpmFill.style.width = '25%';
    this.hintEl.textContent = `De carona com ${driverName} · Pressione E para desembarcar do veículo`;
    this.rootEl.hidden = false;
  }

  setPassengers(names: string[], maxPassengers: number) {
    if (this.isRemotePassenger) return;
    if (maxPassengers <= 0) {
      this.occEl.textContent = '1 operador';
      this.passBtn.hidden = true;
      this.touchPassBtn.hidden = true;
      return;
    }
    const list = names.length ? ` (${names.join(', ')})` : '';
    this.occEl.textContent = `Passageiros: ${names.length}/${maxPassengers}${list}`;
    this.passBtn.hidden = false;
    this.touchPassBtn.hidden = false;
    if (names.length >= maxPassengers) {
      this.passBtn.textContent = 'Desembarcar equipe (G)';
      this.touchPassBtn.textContent = 'Desemb.';
    } else {
      this.passBtn.textContent = '+ Passageiro (G)';
      this.touchPassBtn.textContent = '+ Pass.';
    }
  }

  update(phys: VehiclePhysicsState) {
    if (this.isRemotePassenger) return;
    this.speedEl.textContent = `${phys.kmh} km/h`;
    this.gearEl.textContent = phys.gear;
    this.gearEl.dataset.gear = phys.gear;
    this.rpmFill.style.width = `${Math.round(phys.rpm * 100)}%`;
    this.surfaceEl.textContent = phys.surface.wet ? `${phys.surface.label} · Molhado` : phys.surface.label;
  }

  hide() {
    this.isRemotePassenger = false;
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
.ew-vehicle-hud{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:26;width:min(620px,94vw);padding:9px 14px;background:linear-gradient(180deg,#593014,#3e200c);border:3px solid #2b180a;border-radius:5px;box-shadow:inset 0 0 0 2px #b56d33,0 5px 0 #1f1106,0 10px 24px rgba(0,0,0,.6);color:#f6e6c5;font-family:system-ui,'Segoe UI',sans-serif;pointer-events:none}
.ew-vehicle-hud[hidden]{display:none}
.ew-vehicle-hud__top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.ew-vehicle-hud__info{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.ew-vehicle-hud__info strong{font-size:14px;color:#fff4dc}
.ew-vehicle-hud__badge{font-size:10px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;padding:2px 6px;border-radius:3px;background:#2b180a;border:1px solid #f2b705;color:#f2b705}
.ew-vehicle-hud__occ{font-size:11px;font-weight:800;padding:2px 7px;border-radius:3px;background:rgba(43,182,115,.22);border:1px solid #2bb673;color:#c7f7db}
.ew-vehicle-hud__pbtn{pointer-events:auto;padding:3px 8px;border:2px solid #2b180a;border-radius:4px;background:linear-gradient(180deg,#f6e6c5,#dfc189);color:#2b180a;font:800 11px system-ui,'Segoe UI',sans-serif;cursor:pointer}
.ew-vehicle-hud__pbtn:hover{filter:brightness(1.06)}
.ew-vehicle-hud__metrics{display:flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums}
.ew-vehicle-hud__gear{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:3px;background:#2b180a;border:2px solid #f2b705;font-size:12px;font-weight:900;color:#f2b705}
.ew-vehicle-hud__gear[data-gear="R"]{background:#7b221a;border-color:#ff9e9e;color:#fff}
.ew-vehicle-hud__speed{font-size:15px;font-weight:900;min-width:68px;text-align:right;color:#fff}
.ew-vehicle-hud__surface{font-size:11px;padding:2px 7px;border-radius:3px;background:rgba(43,24,10,.65);border:1px solid #8f4f22;color:#f6e6c5}
.ew-vehicle-hud__rpm{height:5px;margin:7px 0 6px;background:#231307;border:1px solid #8f4f22;border-radius:2px;overflow:hidden}
.ew-vehicle-hud__rpm i{display:block;height:100%;width:15%;background:linear-gradient(90deg,#2bb673,#f2b705 75%,#e5484d);transition:width .06s linear}
.ew-vehicle-hud__hint{font-size:11px;color:#ead09e;text-align:center}
.ew-vehicle-hud__touch{display:flex;gap:6px;justify-content:flex-start;pointer-events:auto;margin-top:4px;flex-wrap:wrap}
.ew-vehicle-hud__tbtn{padding:5px 9px;border:2px solid #2b180a;border-radius:4px;background:linear-gradient(180deg,#f6e6c5,#dfc189);color:#2b180a;font:900 11px system-ui,'Segoe UI',sans-serif;cursor:pointer}
.ew-vehicle-hud__tbtn--mode{background:linear-gradient(180deg,#d7ebfb,#a5d1f3);color:#113d69}
.ew-vehicle-hud__tbtn--exit{background:linear-gradient(180deg,#f5c74e,#d8961c)}
@media (pointer:coarse),(max-width:820px){
  .ew-vehicle-hud{top:132px;left:8px;right:auto;bottom:auto;transform:none;width:min(252px,calc(100vw - 130px));padding:6px 8px}
  .ew-vehicle-hud__top{gap:4px 8px}
  .ew-vehicle-hud__info{gap:4px}
  .ew-vehicle-hud__info strong{font-size:12px}
  .ew-vehicle-hud__occ{max-width:165px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}
  .ew-vehicle-hud__metrics{gap:5px}
  .ew-vehicle-hud__speed{font-size:13px;min-width:54px}
  .ew-vehicle-hud__surface{font-size:10px;padding:1px 5px}
  .ew-vehicle-hud__rpm{margin:4px 0}
}
@media (max-height:460px) and (pointer:coarse),(max-height:460px) and (max-width:920px){
  .ew-vehicle-hud{top:6px;left:50%;right:auto;bottom:auto;transform:translateX(-50%);width:min(360px,45vw);padding:5px 8px}
  .ew-vehicle-hud__touch{justify-content:center}
  .ew-vehicle-hud__occ{max-width:140px}
}
`;
  document.head.appendChild(s);
}
