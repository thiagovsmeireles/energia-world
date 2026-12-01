export interface InteriorHudMeta {
  label: string;
  subtitle: string;
  regionName: string;
}

/**
 * HUD leve em estilo pixel próprio (madeira chanfrada + pergaminho) exibido no interior 2D.
 * Posiciona a placa e o botão Sair à esquerda para nunca sobrepor os atalhos do HUD à direita.
 */
export class InteriorHud {
  private readonly rootEl: HTMLDivElement;

  constructor(root: HTMLElement, meta: InteriorHudMeta, onExit: () => void) {
    injectStyles();

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'ew-interior-hud';
    this.rootEl.style.pointerEvents = 'none';
    this.rootEl.setAttribute('role', 'region');
    this.rootEl.setAttribute('aria-label', `Interior: ${meta.label}`);

    const topBar = document.createElement('div');
    topBar.className = 'ew-interior-hud__top';

    const badge = document.createElement('div');
    badge.className = 'ew-interior-hud__badge';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'ew-interior-hud__eyebrow';
    eyebrow.textContent = `${meta.regionName} · Interior`;

    const title = document.createElement('h2');
    title.className = 'ew-interior-hud__title';
    title.textContent = meta.label;

    const subtitle = document.createElement('p');
    subtitle.className = 'ew-interior-hud__subtitle';
    subtitle.textContent = meta.subtitle;

    badge.append(eyebrow, title, subtitle);

    const exitBtn = document.createElement('button');
    exitBtn.className = 'ew-interior-hud__exit';
    exitBtn.type = 'button';
    exitBtn.setAttribute('aria-label', 'Sair do interior e voltar ao mapa');
    const exitLabel = document.createElement('span');
    exitLabel.textContent = 'Sair';
    const exitKey = document.createElement('kbd');
    exitKey.className = 'ew-key-hint';
    exitKey.textContent = 'Esc';
    exitBtn.append(exitLabel, exitKey);
    exitBtn.addEventListener('click', onExit, { once: true });

    topBar.append(badge, exitBtn);

    const hint = document.createElement('div');
    hint.className = 'ew-interior-hud__hint ew-pc-only';
    hint.textContent = 'WASD/Setas: andar · Shift: correr · E: interagir · Esc ou tapete da porta: sair';

    this.rootEl.append(topBar, hint);
    root.appendChild(this.rootEl);
  }

  destroy() {
    this.rootEl.remove();
  }
}

let stylesAdded = false;
function injectStyles() {
  if (stylesAdded || typeof document === 'undefined') return;
  stylesAdded = true;
  const style = document.createElement('style');
  style.textContent = `
.ew-interior-hud{position:fixed;inset:0;z-index:19;display:flex;flex-direction:column;justify-content:space-between;padding:126px 12px 12px;pointer-events:none;font-family:system-ui,'Segoe UI',sans-serif;color:#2b180a}
.ew-interior-hud__top{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:8px;max-width:min(460px,76vw);pointer-events:none}
.ew-interior-hud__badge{max-width:min(400px,68vw);padding:8px 12px;background:linear-gradient(180deg,#f6e6c5,#e9cf9c);border:3px solid #6b3b18;border-radius:4px;box-shadow:inset 0 0 0 2px #c98643,0 4px 0 #2b180a,0 8px 18px rgba(0,0,0,.45);pointer-events:none}
.ew-interior-hud__eyebrow{display:block;color:#7a3e13;font-size:10px;font-weight:900;letter-spacing:.12em;text-transform:uppercase}
.ew-interior-hud__title{margin:2px 0 0;font-size:15px;line-height:1.2;color:#2b180a;font-weight:900}
.ew-interior-hud__subtitle{margin:3px 0 0;font-size:12px;line-height:1.3;color:#573419}
.ew-interior-hud__exit{pointer-events:auto;flex:none;display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border:3px solid #592d10;border-radius:4px;background:linear-gradient(180deg,#f5c74e,#d8961c);color:#2b180a;font:900 13px system-ui,'Segoe UI',sans-serif;cursor:pointer;box-shadow:inset 0 1px 0 #ffe9a1,0 3px 0 #3a1c08,0 6px 14px rgba(0,0,0,.42)}
.ew-interior-hud__exit:hover,.ew-interior-hud__exit:focus-visible{background:linear-gradient(180deg,#ffd86e,#e8a62a);outline:2px solid #fff;outline-offset:2px}
.ew-interior-hud__exit:active{transform:translateY(2px)}
.ew-interior-hud__hint{align-self:center;padding:5px 12px;background:rgba(43,24,10,.88);border:2px solid #b56d33;border-radius:4px;font-size:11px;color:#f6e6c5;text-align:center}
@media(max-width:820px){.ew-interior-hud{padding:154px 8px 8px}.ew-interior-hud__subtitle{display:none}.ew-interior-hud__top{max-width:68vw}.ew-interior-hud__exit{padding:6px 10px;font-size:12px}}
`;
  document.head.appendChild(style);
}
