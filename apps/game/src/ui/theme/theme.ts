import type { Raster } from '../../art/raster';
import {
  BUTTON_PALETTES, buttonFrame, cardFrame, inputFrame, panelFrame, parchmentTile, plaqueFrame, portraitFrame,
  ropeTile, woodPlankTile, type ButtonState, type ButtonVariant, type NineSlice,
} from './frames';
import { PIXEL_FONT_STACK, installPixelFont } from './pixelFont';

/**
 * Tema visual único da interface: moldura de madeira com cantoneiras de latão, pergaminho, botões com
 * degrau de profundidade, campos afundados e tipografia pixel própria. Tudo gerado por código e entregue
 * como `border-image` (9-slice) com imagens data: — nada externo, nada de CDN.
 *
 * O tema é instalado uma vez (`ensureTheme`) e vale para o menu inicial, o HUD, os painéis, os interiores
 * e os diálogos. Escala: 1 pixel de arte = 2 pixels de tela (`--ew-px`).
 */

export const PX = 2;

export function rasterToDataUrl(r: Raster): string {
  const canvas = document.createElement('canvas');
  canvas.width = r.width;
  canvas.height = r.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(r.width, r.height);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
    const c = r.getPixel(x, y);
    const i = (y * r.width + x) * 4;
    img.data[i] = (c >>> 24) & 255; img.data[i + 1] = (c >>> 16) & 255; img.data[i + 2] = (c >>> 8) & 255; img.data[i + 3] = c & 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

const url = (r: Raster) => `url("${rasterToDataUrl(r)}")`;

function borderImage(n: NineSlice, fill = true): { src: string; slice: string; width: string; widths: string } {
  const s = n.slice;
  return {
    src: url(n.raster),
    slice: `${s.top} ${s.right} ${s.bottom} ${s.left}${fill ? ' fill' : ''}`,
    width: `${s.top * PX}px ${s.right * PX}px ${s.bottom * PX}px ${s.left * PX}px`,
    widths: `${s.top * PX}px ${s.right * PX}px ${s.bottom * PX}px ${s.left * PX}px`,
  };
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  parchment: '.ew-btn',
  gold: '.ew-btn--primary',
  green: '.ew-btn--green',
  danger: '.ew-btn--danger',
  wood: '.ew-btn--ghost',
};

const VARIANT_TEXT: Record<ButtonVariant, { color: string; shadow: string }> = {
  parchment: { color: '#2a160b', shadow: 'none' },
  gold: { color: '#2a160b', shadow: '0 1px 0 rgba(255,240,170,.55)' },
  green: { color: '#fffaf0', shadow: '0 2px 0 rgba(10,40,20,.6)' },
  danger: { color: '#fffaf0', shadow: '0 2px 0 rgba(60,10,10,.6)' },
  wood: { color: '#fbecc8', shadow: '0 2px 0 rgba(20,8,2,.7)' },
};

export function buildThemeCss(): string {
  const states: ButtonState[] = ['normal', 'hover', 'pressed'];
  const btnSlice = buttonFrame('parchment', 'normal').slice;
  const btnSliceStr = `${btnSlice.top} ${btnSlice.right} ${btnSlice.bottom} ${btnSlice.left} fill`;
  const btnW = `${btnSlice.top * PX}px ${btnSlice.right * PX}px ${btnSlice.bottom * PX}px ${btnSlice.left * PX}px`;

  let buttons = '';
  for (const v of Object.keys(BUTTON_PALETTES) as ButtonVariant[]) {
    const [n, h, p] = states.map((s) => url(buttonFrame(v, s).raster));
    const t = VARIANT_TEXT[v];
    buttons += `${VARIANT_CLASS[v]}{--bi-n:${n};--bi-h:${h};--bi-p:${p};color:${t.color};text-shadow:${t.shadow}}\n`;
  }

  const panel = borderImage(panelFrame(8), false);
  const panelThin = borderImage(panelFrame(5, true), false);
  const input = borderImage(inputFrame(false));
  const inputFocus = borderImage(inputFrame(true));
  const card = borderImage(cardFrame('normal'));
  const cardHover = borderImage(cardFrame('hover'));
  const cardSel = borderImage(cardFrame('selected'));
  const plaque = borderImage(plaqueFrame());
  const portrait = borderImage(portraitFrame(), false);

  const parch = url(parchmentTile());
  const plankMid = url(woodPlankTile(0));
  const plankDark = url(woodPlankTile(1));
  const rope = url(ropeTile());

  return `
:root{
  --ew-px:${PX}px;
  --ew-font-pixel:${PIXEL_FONT_STACK};
  --ew-font-ui:system-ui,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  --ew-img-parch:${parch};
  --ew-img-plank:${plankMid};
  --ew-img-plank-dark:${plankDark};
  --ew-img-rope:${rope};
  --ew-ink:#2a160b;--ew-text:#2a160b;--ew-text-soft:#5a3a1c;
  --ew-wood-hi:#b8814b;--ew-wood:#7a4a28;--ew-wood-dark:#3a1f0e;
  --ew-gold:#f2b705;--ew-gold-hi:#ffe58a;--ew-brass:#e4b44c;
}

/* ── Botões: 9-slice com degrau de profundidade ─────────────────────── */
.ew-btn,.ew-modal-close,.ew-vital-snack-btn,.ew-codex-link-btn,.ew-audio-toggle,.ew-dlg-skip{
  --bi-n:${url(buttonFrame('parchment', 'normal').raster)};--bi-h:${url(buttonFrame('parchment', 'hover').raster)};--bi-p:${url(buttonFrame('parchment', 'pressed').raster)};
  border:solid transparent;border-width:${btnW};
  border-image:var(--bi-n) ${btnSliceStr} / ${btnW} stretch;
  border-radius:0;background:none;box-shadow:none;image-rendering:pixelated;
  font-family:var(--ew-font-ui);font-weight:800;
}
.ew-btn:hover:not(:disabled),.ew-modal-close:hover,.ew-vital-snack-btn:hover,.ew-codex-link-btn:hover,.ew-audio-toggle:hover,.ew-dlg-skip:hover{border-image-source:var(--bi-h);filter:none}
.ew-btn:active:not(:disabled),.ew-modal-close:active,.ew-vital-snack-btn:active,.ew-codex-link-btn:active,.ew-audio-toggle:active,.ew-dlg-skip:active{border-image-source:var(--bi-p);transform:translateY(2px)}
${buttons}
.ew-modal-close,.ew-vital-snack-btn{--bi-n:${url(buttonFrame('gold', 'normal').raster)};--bi-h:${url(buttonFrame('gold', 'hover').raster)};--bi-p:${url(buttonFrame('gold', 'pressed').raster)}}
.ew-modal-close:hover{--bi-h:${url(buttonFrame('danger', 'hover').raster)};color:#fffaf0}
.ew-codex-link-btn{--bi-n:${url(buttonFrame('gold', 'normal').raster)};--bi-h:${url(buttonFrame('gold', 'hover').raster)};--bi-p:${url(buttonFrame('gold', 'pressed').raster)}}
.ew-btn{padding:0 8px;min-height:28px}
.ew-btn--small{padding:0 4px;min-height:22px;font-size:14px}
.ew-btn:disabled{opacity:.55;filter:grayscale(.45);cursor:not-allowed}
.ew-ui :focus-visible,.ew-audio-toggle:focus-visible{outline:3px solid #fff3b0;outline-offset:2px;box-shadow:0 0 0 6px rgba(42,22,11,.85)}

/* ── Moldura principal (painéis, modais, HUD) ───────────────────────── */
.ew-modal{
  border:${8 * PX}px solid transparent;border-image:${panel.src} ${panel.slice} / ${panel.width} stretch;
  border-radius:0;box-shadow:none;image-rendering:pixelated;
  background:var(--ew-img-parch) 0 0/${16 * PX}px ${16 * PX}px repeat;background-clip:padding-box;
  filter:drop-shadow(0 12px 24px rgba(0,0,0,.55));
}
.ew-modal-head{
  background:var(--ew-img-plank) 0 0/${32 * PX}px ${16 * PX}px repeat;border-bottom:${2 * PX}px solid #2a160b;
  box-shadow:inset 0 ${PX}px 0 rgba(255,222,160,.28),inset 0 -${PX}px 0 rgba(0,0,0,.28);image-rendering:pixelated;
}
.ew-modal-title{font-family:var(--ew-font-pixel);font-weight:400;font-size:20px;letter-spacing:0;line-height:1.15;text-shadow:${PX}px ${PX}px 0 #2a160b;color:#fff1c8}
.ew-modal-sub{font-size:14px;color:#f6dfb4}
.ew-eyebrow{font-size:12px;letter-spacing:.16em;color:#ffd978}
.ew-modal-foot{
  background:var(--ew-img-plank-dark) 0 0/${32 * PX}px ${16 * PX}px repeat;border-top:${2 * PX}px solid #2a160b;
  box-shadow:inset 0 ${PX}px 0 rgba(255,222,160,.16);image-rendering:pixelated;
}
.ew-modal-close{width:36px;height:36px;padding:0;display:grid;place-items:center;font-size:0}
.ew-modal-head .ew-modal-close{top:8px;right:10px}

.ew-section-title{font-family:var(--ew-font-pixel);font-weight:400;font-size:20px;line-height:1.1;letter-spacing:0;color:#5a2f12;text-shadow:${PX}px ${PX}px 0 rgba(255,244,210,.8);display:flex;align-items:center;gap:10px;margin:0 0 8px}
.ew-section-title::after{content:'';flex:1;height:${4 * PX}px;background:var(--ew-img-rope) 0 0/${8 * PX}px ${4 * PX}px repeat-x;image-rendering:pixelated;opacity:.8}

/* ── Campos afundados ───────────────────────────────────────────────── */
.ew-input{
  border:solid transparent;border-width:${input.width};border-image:${input.src} ${input.slice} / ${input.width} stretch;
  border-radius:0;background:none;padding:2px 6px;min-height:32px;image-rendering:pixelated;font-size:15px;color:#2a160b;
}
.ew-input:focus{border-image-source:${inputFocus.src};background:none}
select.ew-input{padding-right:4px}

/* ── Cartões de papel ───────────────────────────────────────────────── */
.ew-card,.ew-shop-card,.ew-snack-card,.ew-mission-item,.ew-component,.ew-clinic-stat,.ew-coins-bar,.ew-objective{
  border:solid transparent;border-width:${card.width};border-image:${card.src} ${card.slice} / ${card.width} stretch;
  border-radius:0;background:none;box-shadow:none;image-rendering:pixelated;
}
.ew-shop-card--owned{filter:hue-rotate(-12deg) saturate(1.1)}
.ew-mission-item:hover,.ew-shop-card:hover,.ew-snack-card:hover{border-image-source:${cardHover.src}}

/* ── Placa de latão, retrato e HUD ──────────────────────────────────── */
.ew-plaque{
  border:solid transparent;border-width:${plaque.width};border-image:${plaque.src} ${plaque.slice} / ${plaque.width} stretch;
  image-rendering:pixelated;font-family:var(--ew-font-pixel);font-size:20px;line-height:1.1;color:#2a160b;text-shadow:0 ${PX}px 0 rgba(255,240,170,.6);padding:0 8px;display:inline-block;letter-spacing:0
}
.ew-portrait{
  display:block;box-sizing:content-box;border:solid transparent;border-width:${portrait.width};border-image:${portrait.src} ${portrait.slice} / ${portrait.width} stretch;
  image-rendering:pixelated;background:linear-gradient(180deg,#6fa0b6,#496f84);
}
.ew-portrait canvas{display:block;width:100%;height:100%;image-rendering:pixelated}

.ew-hud-card{
  border:${5 * PX}px solid transparent;border-image:${panelThin.src} ${panelThin.slice} / ${panelThin.width} stretch;
  border-radius:0;box-shadow:none;image-rendering:pixelated;background:var(--ew-img-parch) 0 0/${16 * PX}px ${16 * PX}px repeat;background-clip:padding-box;
  filter:drop-shadow(0 6px 10px rgba(0,0,0,.5));padding:6px 8px;
}
.ew-hud-avatar{background:none;border:0;box-shadow:none;margin:0;padding:0;width:auto;height:auto;display:block}
.ew-hud-name{font-family:var(--ew-font-pixel);font-weight:400;font-size:20px;letter-spacing:0;line-height:1.05;text-shadow:${PX}px ${PX}px 0 rgba(255,244,210,.8);max-width:170px}
.ew-hud-role{font-size:12px;letter-spacing:.08em}
.ew-hud-stats{font-size:14px}
.ew-hud-stats .ew-hud-lv{font-family:var(--ew-font-pixel);font-size:20px;color:#5a2f12;line-height:1}

.ew-xp{
  width:92px;height:${5 * PX}px;border:${PX}px solid #2a160b;border-radius:0;background:#4a2a14;position:relative;overflow:hidden;image-rendering:pixelated;
  box-shadow:inset 0 ${PX}px 0 rgba(0,0,0,.4)
}
.ew-xp>i{background:linear-gradient(180deg,#a4f0b8 0 ${PX}px,#3ec977 ${PX}px 100%);transition:width .5s steps(8)}
.ew-xp::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 ${5 * PX - 1}px,rgba(42,22,11,.55) ${5 * PX - 1}px ${5 * PX}px)}
.ew-vital{border-radius:0;border:${PX}px solid #8a5a2a;background:rgba(255,246,220,.55)}
.ew-vital-track{border-radius:0;border:${PX}px solid #2a160b;background:#4a2a14;height:${4 * PX}px}
.ew-vital-track>i{transition:width .35s steps(8)}
.ew-vital-val{font-size:14px}
.ew-vital-snack-btn{font-size:14px;padding:0 4px;min-height:22px;display:inline-flex;align-items:center;gap:4px}

.ew-hud-actions .ew-btn{--bi-n:${url(buttonFrame('wood', 'normal').raster)};--bi-h:${url(buttonFrame('wood', 'hover').raster)};--bi-p:${url(buttonFrame('wood', 'pressed').raster)};color:#fbecc8;text-shadow:0 2px 0 rgba(20,8,2,.7);font-size:14px;padding:0 4px;min-height:26px;box-shadow:none}
.ew-hud-actions .ew-key-hint{background:#2a160b;border:0;border-radius:0;color:#ffd978;font-size:12px;padding:2px 4px}
.ew-hud-context,.ew-hud-mission,.ew-hud-hint{
  border:${5 * PX}px solid transparent;border-image:${panelThin.src} ${panelThin.slice} / ${panelThin.width} stretch;border-radius:0;box-shadow:none;image-rendering:pixelated;
  background:var(--ew-img-parch) 0 0/${16 * PX}px ${16 * PX}px repeat;background-clip:padding-box;filter:drop-shadow(0 5px 8px rgba(0,0,0,.45))
}
.ew-hud-hint{background:var(--ew-img-plank-dark) 0 0/${32 * PX}px ${16 * PX}px repeat;background-clip:padding-box;color:#fbecc8;font-size:14px;padding:2px 10px}
.ew-hud-mission{border-left-width:${5 * PX}px}
.ew-hud-mission h3{font-size:15px}
.ew-hud-mission p{font-size:14px}

/* ── Notificações ───────────────────────────────────────────────────── */
.ew-toast{
  border:${5 * PX}px solid transparent;border-image:${panelThin.src} ${panelThin.slice} / ${panelThin.width} stretch;border-radius:0;box-shadow:none;
  background:var(--ew-img-parch) 0 0/${16 * PX}px ${16 * PX}px repeat;background-clip:padding-box;image-rendering:pixelated;
  filter:drop-shadow(0 5px 8px rgba(0,0,0,.45));font-size:14px;padding:4px 6px;align-items:center;gap:8px
}
.ew-toast-dot{display:none}
.ew-toast-icon{flex:none;display:grid;place-items:center;width:28px;height:28px;background:#4a2a14;border:${PX}px solid #2a160b}
.ew-toast--success .ew-toast-icon{background:#1f6b3d}.ew-toast--warn .ew-toast-icon{background:#9a5412}.ew-toast--error .ew-toast-icon{background:#8c2b27}.ew-toast--info .ew-toast-icon{background:#1d4f73}

/* ── Botão de áudio (topo, sempre visível) ──────────────────────────── */
.ew-audio-toggle,.ew-audio-toggle[data-tip]{
  position:fixed;top:12px;right:12px;z-index:55;width:56px;height:56px;padding:0;display:grid;place-items:center;cursor:pointer;pointer-events:auto;
  --bi-n:${url(buttonFrame('gold', 'normal').raster)};--bi-h:${url(buttonFrame('gold', 'hover').raster)};--bi-p:${url(buttonFrame('gold', 'pressed').raster)};
}
.ew-audio-toggle[data-muted="true"]{--bi-n:${url(buttonFrame('wood', 'normal').raster)};--bi-h:${url(buttonFrame('wood', 'hover').raster)};--bi-p:${url(buttonFrame('wood', 'pressed').raster)}}
.ew-audio-icon{display:grid;place-items:center;line-height:0}
.ew-audio-toggle svg{width:32px;height:32px}
@media (pointer:coarse){.ew-audio-toggle{top:8px;right:8px;width:48px;height:48px}.ew-audio-toggle svg{width:32px;height:32px}}

/* ── Painel de dicas (tooltip) ──────────────────────────────────────── */
[data-tip]{position:relative}
[data-tip]::after{
  content:attr(data-tip);position:absolute;z-index:100;left:50%;top:calc(100% + 10px);transform:translate(-50%,-4px);opacity:0;pointer-events:none;white-space:nowrap;
  background:#2a160b;color:#fff1c8;border:${PX}px solid #e4b44c;padding:3px 8px;font:700 14px/1.3 var(--ew-font-ui);
  transition:opacity .12s ease,transform .12s ease
}
[data-tip]:hover::after,[data-tip]:focus-visible::after{opacity:1;transform:translate(-50%,0)}
[data-tip][data-tip-align="end"]::after{left:auto;right:0;transform:translate(0,-4px)}
[data-tip][data-tip-align="end"]:hover::after,[data-tip][data-tip-align="end"]:focus-visible::after{transform:translate(0,0)}

/* ── Seleção em cartões (setor, setor ativo, opções) ────────────────── */
.ew-select-card{
  border:solid transparent;border-width:${card.width};border-image:${card.src} ${card.slice} / ${card.width} stretch;image-rendering:pixelated;border-radius:0;background:none;cursor:pointer;text-align:left;
  transition:transform .1s steps(2),filter .12s
}
.ew-select-card:hover{border-image-source:${cardHover.src};transform:translateY(-2px)}
.ew-select-card[aria-pressed="true"]{border-image-source:${cardSel.src};transform:none}

/* ── Rolagem ─────────────────────────────────────────────────────────── */
.ew-modal ::-webkit-scrollbar{width:14px;height:14px}
.ew-modal ::-webkit-scrollbar-track{background:#d8bc82;border-left:${PX}px solid #8a5a2a}
.ew-modal ::-webkit-scrollbar-thumb{background:#8f5629;border:${PX}px solid #2a160b;box-shadow:inset ${PX}px ${PX}px 0 #c98e55}
.ew-modal ::-webkit-scrollbar-thumb:hover{background:#a86a38}

@media (prefers-reduced-motion:reduce){
  .ew-ui *,.ew-toast,[data-tip]::after{animation:none!important;transition:none!important}
}
`;
}

let installed = false;

/** Instala fonte pixel e CSS do tema (idempotente). Chamar o mais cedo possível. */
export function ensureTheme(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  void installPixelFont();
  const style = document.createElement('style');
  style.id = 'ew-theme';
  style.textContent = buildThemeCss();
  document.head.appendChild(style);
}

export { PIXEL_FONT_STACK };
