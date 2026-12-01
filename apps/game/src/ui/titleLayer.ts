import { CREDITS, SAFETY_DISCLAIMER } from '@energia/shared';
import { logoSvg } from '@energia/ui';
import { ensureStyle } from '../world/Minimap';

/**
 * Camada DOM da tela de título (identidade ENERGIA WORLD, aviso de segurança e créditos).
 *
 * O menu de autenticação e jogador é montado nesse slot por `ui/shell/app.ts`.
 */
export interface TitleLayer {
  element: HTMLElement;
  slot: HTMLElement;
  destroy(): void;
}

export function mountTitleLayer(root: HTMLElement, opts: { devSandbox?: () => void } = {}): TitleLayer {
  ensureStyle();
  injectTitleStyle();
  const el = document.createElement('div');
  el.className = 'ew-title';

  const logo = document.createElement('div');
  logo.className = 'ew-title-logo';
  logo.innerHTML = logoSvg(88); // SVG estático do pacote @energia/ui (sem dados externos)

  const h1 = document.createElement('h1');
  h1.textContent = 'ENERGIA WORLD';
  const sub = document.createElement('p');
  sub.className = 'ew-title-sub';
  sub.textContent = 'Construtora Energia — aprendizagem técnica em um mundo 2D';

  const slot = document.createElement('div');
  slot.className = 'ew-title-slot';
  slot.dataset.slot = 'menu';
  if (opts.devSandbox) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ew-title-dev';
    b.textContent = 'Entrar no sandbox (somente DEV)';
    b.addEventListener('click', opts.devSandbox);
    slot.appendChild(b);
  }

  const warn = document.createElement('p');
  warn.className = 'ew-title-warn';
  warn.textContent = SAFETY_DISCLAIMER;
  const credits = document.createElement('p');
  credits.className = 'ew-title-credits';
  credits.textContent = `Idealização e desenvolvimento: ${CREDITS.idealizacao} · ${CREDITS.empresa} · ${CREDITS.ano}`;

  el.append(logo, h1, sub, slot, warn, credits);
  root.appendChild(el);
  return { element: el, slot, destroy: () => el.remove() };
}

let styled = false;
function injectTitleStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.ew-title{position:fixed;inset:0;z-index:15;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#F4EFE6;font-family:system-ui,'Segoe UI',sans-serif;text-align:center;padding:24px;pointer-events:none;background:radial-gradient(ellipse at center,rgba(6,20,32,.35) 0%,rgba(6,20,32,.78) 100%)}
.ew-title>*{pointer-events:auto}
.ew-title-logo svg{filter:drop-shadow(0 4px 14px rgba(0,0,0,.6))}
.ew-title h1{margin:4px 0 0;font-size:clamp(34px,6vw,64px);letter-spacing:.16em;color:#F2B705;text-shadow:0 3px 0 #06243A,0 8px 24px rgba(0,0,0,.7)}
.ew-title-sub{margin:0;font-size:clamp(13px,1.6vw,17px);letter-spacing:.06em;color:#D8E2E8}
.ew-title-slot{min-height:44px;margin:14px 0}
.ew-title-dev{font:700 14px system-ui;padding:10px 22px;border-radius:6px;border:2px solid #F2B705;background:#0B3C5D;color:#F2B705;cursor:pointer}
.ew-title-dev:hover{background:#F2B705;color:#06243A}
.ew-title-warn{max-width:760px;margin:0;font-size:12px;line-height:1.5;color:#B9C6CE}
.ew-title-credits{margin:0;font-size:12px;color:#8FA1AC}
`;
  document.head.appendChild(s);
}
