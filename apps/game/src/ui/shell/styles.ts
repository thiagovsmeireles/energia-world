import { ensureTheme } from '../theme/theme';

let installed = false;

/** Estilos da interface do ENERGIA WORLD no padrão jogo de fazenda cozy (madeira chanfrada + pergaminho). */
export function ensureShellStyles() {
  if (installed) return;
  installed = true;
  const style = document.createElement('style');
  style.id = 'ew-shell-styles';
  style.textContent = `
:root{
  --ew-ink:#2b180a;--ew-wood-dark:#3a1d0a;--ew-wood:#6b3b18;--ew-wood-mid:#8f4f22;--ew-wood-edge:#c98643;
  --ew-parchment:#f6e6c5;--ew-parchment-2:#ead09e;--ew-parchment-3:#dcbb7f;
  --ew-muted:#6a4324;--ew-muted-light:#e8d3ab;
  --ew-yellow:#f2b705;--ew-yellow-hi:#ffe580;--ew-green:#2bb673;--ew-red:#d93c3c;
  --ew-blue:#246eb9;--ew-orange:#d96b1f;--ew-line:#b6884c;
  --ew-radius:5px;--ew-shadow:0 6px 0 #231105,0 18px 46px rgba(0,0,0,.62);
}
.ew-ui{font-family:system-ui,'Segoe UI',Roboto,sans-serif;color:var(--ew-ink);font-size:14px;line-height:1.45}
.ew-ui *,.ew-backdrop,.ew-backdrop *{box-sizing:border-box}
.ew-ui button,.ew-ui input,.ew-ui select,.ew-ui textarea{font:inherit;color:inherit}
.ew-ui h1,.ew-ui h2,.ew-ui h3,.ew-ui h4,.ew-ui p{margin:0}
.ew-ui :focus-visible{outline:3px solid var(--ew-yellow);outline-offset:2px}
.ew-pixel-icon{display:inline-block;flex:none;image-rendering:pixelated;vertical-align:middle}
.ew-eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ffd978;font-weight:900}
.ew-muted{color:var(--ew-muted)}
.ew-small{font-size:12px}

/* Teclas de atalho e blocos PC/Mobile */
.ew-key-hint{
  font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:900;line-height:1;
  background:rgba(43,24,10,.22);border:1px solid rgba(43,24,10,.35);border-radius:3px;
  padding:2px 5px;color:inherit;margin-left:2px;
}
.ew-hud-actions .ew-key-hint{background:#231105;border-color:#a5652f;color:#ffd978}
.ew-touch-only{display:none!important}
html.ew-touch .ew-key-hint,html.ew-touch .ew-pc-only{display:none!important}
html.ew-touch .ew-touch-only{display:flex!important}
html.ew-touch.ew-driving .ew-hud-mission,html.ew-touch.ew-driving .ew-hud-context{display:none!important}
.ew-modal-body,.ew-codex-shelf,.ew-codex-reader,.ew-mission-list,.ew-chat-log{touch-action:pan-y;-webkit-overflow-scrolling:touch}
@media (pointer:coarse),(max-width:820px){
  .ew-key-hint,.ew-pc-only{display:none!important}
  .ew-touch-only{display:flex!important}
  .ew-hud-context{bottom:calc(152px + env(safe-area-inset-bottom))}
  .ew-driving .ew-hud-mission,.ew-driving .ew-hud-context{display:none!important}
}

/* Menu da tela de título */
.ew-shell-menu{display:flex;flex-direction:column;align-items:center;gap:10px;width:min(92vw,380px)}
.ew-shell-menu .ew-btn{width:100%;justify-content:center}
.ew-shell-status{font-size:12px;color:#f6e6c5;min-height:18px;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,.7)}
.ew-shell-account{display:flex;gap:8px;width:100%}
.ew-shell-account .ew-btn{flex:1}

/* Botões estilo placa de madeira / latão pixel */
.ew-btn{
  display:inline-flex;align-items:center;gap:6px;justify-content:center;
  border:2px solid #2b180a;background:linear-gradient(180deg,#f6e6c5,#dfc18a);color:#2b180a;
  border-radius:4px;padding:8px 13px;font-weight:800;cursor:pointer;white-space:nowrap;
  box-shadow:inset 0 1px 0 #fff7e2,0 3px 0 #4d260b;
  transition:transform .08s ease,filter .12s ease,background .12s ease;
}
.ew-btn:hover:not(:disabled){filter:brightness(1.06)}
.ew-btn:active:not(:disabled){transform:translateY(2px);box-shadow:inset 0 1px 0 #fff7e2,0 1px 0 #4d260b}
.ew-btn:disabled{opacity:.48;cursor:not-allowed}
.ew-btn--primary{background:linear-gradient(180deg,#f7cb4d,#db961a);border-color:#2b180a;color:#2b180a;box-shadow:inset 0 1px 0 #ffebb0,0 3px 0 #5b3405}
.ew-btn--primary:hover:not(:disabled){background:linear-gradient(180deg,#ffda6d,#eaab26)}
.ew-btn--green{background:linear-gradient(180deg,#43c478,#268f52);border-color:#133d23;color:#fff8ea;box-shadow:inset 0 1px 0 #8ef2b5,0 3px 0 #133d23;text-shadow:0 1px 0 rgba(0,0,0,.3)}
.ew-btn--danger{background:linear-gradient(180deg,#e4605e,#b83331);border-color:#3a0e0d;color:#fff7f0;box-shadow:inset 0 1px 0 #ffa7a6,0 3px 0 #3a0e0d}
.ew-btn--ghost{background:linear-gradient(180deg,#7c421b,#592d10);border-color:#2b180a;color:#f6e6c5;box-shadow:inset 0 1px 0 #b56d33,0 3px 0 #231105}
.ew-btn--small{padding:5px 10px;font-size:12px}
.ew-btn--block{width:100%}
.ew-btn-icon{display:inline-flex;align-items:center;font-size:15px;line-height:1}

/* Scrollbar personalizada pixel */
.ew-modal ::-webkit-scrollbar{width:10px;height:10px}
.ew-modal ::-webkit-scrollbar-track{background:#dec089;border-left:1px solid #b6884c}
.ew-modal ::-webkit-scrollbar-thumb{background:#8f4f22;border:2px solid #dec089;border-radius:4px}
.ew-modal ::-webkit-scrollbar-thumb:hover{background:#6b3b18}

/* Backdrop & Moldura Madeira + Pergaminho dos Modais */
.ew-backdrop{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:16px;
  background:rgba(16,9,4,.68);backdrop-filter:blur(2px)}
.ew-modal{
  width:min(920px,96vw);max-height:90vh;display:flex;flex-direction:column;
  background:linear-gradient(180deg,#f6e6c5,#ecd2a0);
  border:4px solid #2b180a;border-radius:6px;
  box-shadow:inset 0 0 0 3px #a8642d,0 8px 0 #231105,0 24px 52px rgba(0,0,0,.68);
  overflow:hidden;color:var(--ew-ink);
}
.ew-modal--wide{width:min(1140px,97vw)}
.ew-modal--chat{width:min(560px,96vw)}
.ew-modal-head{
  position:relative;padding:13px 54px 12px 16px;
  border-bottom:3px solid #2b180a;
  background:linear-gradient(180deg,#7c421b,#572c0f);
  color:#fff5dc;
  box-shadow:inset 0 2px 0 #c98643;
}
.ew-modal-head .ew-eyebrow{margin-bottom:2px;color:#ffd978}
.ew-modal-title{font-size:clamp(18px,2.3vw,23px);font-weight:900;color:#fff6df;text-shadow:0 2px 0 #2b180a}
.ew-modal-sub{font-size:12px;color:#f1d7ab;margin-top:2px}
.ew-modal-close{
  position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:4px;
  border:2px solid #2b180a;background:linear-gradient(180deg,#f5c74e,#d8961c);
  color:#2b180a;cursor:pointer;font-size:15px;font-weight:900;
  box-shadow:inset 0 1px 0 #ffebb0,0 2px 0 #4d260b;
}
.ew-modal-close:hover{background:linear-gradient(180deg,#e4605e,#b83331);color:#fff}
.ew-modal-body{padding:16px 18px;overflow-y:auto;overflow-x:hidden;min-height:0}
.ew-modal-foot{
  padding:10px 16px;border-top:3px solid #2b180a;display:flex;gap:8px;justify-content:flex-end;
  flex-wrap:wrap;background:linear-gradient(180deg,#6e3b18,#542a0f);color:#f6e6c5;
}
.ew-modal-foot:empty{display:none}

/* Formulários e campos */
.ew-form{display:flex;flex-direction:column;gap:12px}
.ew-field{display:flex;flex-direction:column;gap:5px}
.ew-field-label{font-size:12px;font-weight:800;letter-spacing:.02em;color:#41230c}
.ew-field-hint{font-size:11px;color:var(--ew-muted)}
.ew-input{width:100%;background:#fff7e4;border:2px solid #8f4f22;border-radius:4px;padding:9px 11px;color:#2b180a}
.ew-input:focus{border-color:#2b180a;background:#fffdf6}
.ew-input::placeholder{color:#9a714a}
.ew-form-error{background:#fde1dc;border:2px solid #b83331;border-left-width:5px;padding:8px 10px;border-radius:4px;color:#631210;font-size:12px;font-weight:700}
.ew-form-ok{background:#daf3e2;border:2px solid #268f52;border-left-width:5px;padding:8px 10px;border-radius:4px;color:#114626;font-size:12px;font-weight:700}

/* HUD principal no mundo (estilo placa pixel) */
.ew-hud{position:fixed;inset:0;z-index:20;pointer-events:none;font-family:system-ui,'Segoe UI',Roboto,sans-serif}
.ew-hud>*{pointer-events:auto}
.ew-hud-card{
  position:absolute;top:12px;left:12px;display:flex;align-items:flex-start;gap:10px;
  max-width:min(380px,72vw);
  background:linear-gradient(180deg,#f6e6c5,#e7cd9a);
  border:3px solid #2b180a;border-radius:5px;padding:8px 10px;
  box-shadow:inset 0 0 0 2px #c98643,0 4px 0 #231105,0 10px 22px rgba(0,0,0,.5);
  color:#2b180a;
}
.ew-hud-avatar{
  width:40px;height:40px;border-radius:4px;display:grid;place-items:center;font-size:20px;
  background:linear-gradient(180deg,#7c421b,#592d10);border:2px solid #2b180a;
  box-shadow:inset 0 1px 0 #c98643;flex:0 0 auto;margin-top:2px;color:#fff;
}
.ew-hud-id{min-width:0;flex:1}
.ew-hud-headrow{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.ew-hud-name{font-weight:900;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;color:#2b180a}
.ew-hud-role{font-size:10px;color:#7c421b;font-weight:900;letter-spacing:.04em;text-transform:uppercase}
.ew-hud-stats{display:flex;align-items:center;gap:8px;margin-top:3px;font-size:11px;color:#573419;font-weight:700}
.ew-hud-coins{color:#8a4f00;font-weight:900;white-space:nowrap}
.ew-xp{width:76px;height:7px;border-radius:3px;background:#3e200c;border:1px solid #2b180a;overflow:hidden}
.ew-xp>i{display:block;height:100%;background:linear-gradient(90deg,#2bb673,#7be495)}

/* Barras de Vida & Alimentação no HUD */
.ew-vitals-row{display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap}
.ew-vital{display:flex;align-items:center;gap:4px;background:rgba(143,79,34,.14);border:1px solid #b6884c;border-radius:4px;padding:2px 5px}
.ew-vital-track{width:54px;height:8px;background:#2b180a;border:1px solid #592d10;border-radius:2px;overflow:hidden}
.ew-vital-track>i{display:block;height:100%;transition:width .18s ease}
.ew-vital--hp .ew-vital-track>i{background:linear-gradient(90deg,#d93c3c,#ff6f6f)}
.ew-vital--hunger .ew-vital-track>i{background:linear-gradient(90deg,#d9821f,#f5c74e)}
.ew-vital--warn{border-color:#d93c3c;background:rgba(217,60,60,.18);animation:ew-pulse .85s infinite alternate}
.ew-vital-val{font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:900;color:#2b180a;min-width:22px;text-align:right}
.ew-vital-snack-btn{
  display:inline-flex;align-items:center;gap:3px;border:2px solid #2b180a;border-radius:4px;
  background:linear-gradient(180deg,#f7cb4d,#db961a);color:#2b180a;padding:2px 6px;
  font-size:10px;font-weight:900;cursor:pointer;box-shadow:inset 0 1px 0 #ffebb0,0 2px 0 #4d260b;
}
.ew-vital-snack-btn:hover{filter:brightness(1.06)}

.ew-hud-actions{position:absolute;top:12px;right:78px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:min(540px,60vw)}
.ew-hud-actions .ew-btn{
  padding:6px 10px;font-size:12px;
  background:linear-gradient(180deg,#7c421b,#592d10);color:#fff5dc;border-color:#2b180a;
  box-shadow:inset 0 1px 0 #c98643,0 3px 0 #231105;
}
.ew-hud-actions .ew-btn:hover{background:linear-gradient(180deg,#955123,#6b3b18)}
.ew-hud-context{
  position:absolute;left:50%;bottom:44px;transform:translateX(-50%);
  display:flex;align-items:center;gap:8px;padding:5px 10px;
  background:linear-gradient(180deg,#f6e6c5,#e6cb97);border:2px solid #2b180a;border-radius:4px;
  box-shadow:0 3px 0 #231105;color:#2b180a;
}
.ew-hud-context[hidden],.ew-hud-mission[hidden]{display:none!important}
.ew-hud-mission{
  position:absolute;right:12px;bottom:48px;width:min(330px,80vw);
  background:linear-gradient(180deg,#f6e6c5,#e7cd9a);border:3px solid #2b180a;border-left:6px solid #c97d3b;
  border-radius:5px;padding:10px 12px;box-shadow:inset 0 0 0 2px #c98643,0 4px 0 #231105;color:#2b180a;
}
.ew-hud-mission h3{font-size:13px;font-weight:900;line-height:1.25;margin-bottom:3px;color:#2b180a}
.ew-hud-mission p{font-size:11px;color:#5a371c;margin-bottom:8px}
.ew-hud-mission .ew-btn{width:100%;justify-content:center}
.ew-hud-hint{
  position:absolute;left:50%;bottom:10px;transform:translateX(-50%);font-size:11px;color:#f6e6c5;
  background:rgba(43,24,10,.9);border:2px solid #8f4f22;border-radius:4px;padding:4px 12px;white-space:nowrap;
  box-shadow:0 3px 0 #1c0e05;
}
.ew-hud-hint kbd{font:inherit;font-weight:900;color:#ffd978;padding:0 2px}

/* Toasts */
.ew-toasts{position:fixed;right:14px;top:92px;z-index:90;display:flex;flex-direction:column;gap:8px;max-width:min(360px,86vw);pointer-events:none}
.ew-toast{
  display:flex;align-items:flex-start;gap:8px;background:#f6e6c5;border:2px solid #2b180a;
  border-left:5px solid var(--ew-blue);border-radius:4px;padding:9px 11px;font-size:12px;font-weight:700;color:#2b180a;
  box-shadow:0 4px 0 #231105,0 8px 20px rgba(0,0,0,.45);animation:ew-toast-in .22s ease both;pointer-events:auto;
}
.ew-toast--success{border-left-color:var(--ew-green)}
.ew-toast--warn{border-left-color:var(--ew-orange)}
.ew-toast--error{border-left-color:var(--ew-red)}
.ew-toast-dot{width:8px;height:8px;border-radius:2px;background:currentColor;margin-top:4px;flex:0 0 auto;color:var(--ew-blue)}
.ew-toast--success .ew-toast-dot{color:var(--ew-green)}
.ew-toast--warn .ew-toast-dot{color:var(--ew-orange)}
.ew-toast--error .ew-toast-dot{color:var(--ew-red)}
.ew-toast--out{animation:ew-toast-out .24s ease both}
@keyframes ew-toast-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
@keyframes ew-toast-out{to{opacity:0;transform:translateY(-4px)}}

/* Criação de personagem */
.ew-create{display:grid;grid-template-columns:minmax(220px,300px) 1fr;gap:18px}
.ew-avatar-preview{position:sticky;top:0;align-self:start;display:flex;flex-direction:column;gap:10px;
  background:#ebd19e;border:2px solid #8f4f22;border-radius:5px;padding:14px;text-align:center}
.ew-avatar-figure{width:120px;height:150px;margin:0 auto;position:relative;filter:drop-shadow(0 6px 8px rgba(43,24,10,.35))}
.ew-avatar-head{position:absolute;left:34px;top:18px;width:52px;height:52px;border-radius:50%;background:var(--skin,#e8b48f);border:3px solid #2b180a}
.ew-avatar-helmet{position:absolute;left:28px;top:6px;width:64px;height:30px;border-radius:34px 34px 6px 6px;background:var(--helmet,#f2b705);border:3px solid #2b180a}
.ew-avatar-body{position:absolute;left:18px;top:70px;width:84px;height:70px;border-radius:14px 14px 6px 6px;background:var(--uniform,#0b3c5d);border:3px solid #2b180a}
.ew-avatar-badge{position:absolute;left:52px;top:86px;width:16px;height:16px;border-radius:50%;background:var(--badge,#f2b705);border:2px solid #2b180a}
.ew-avatar-legs{position:absolute;left:30px;top:138px;width:18px;height:22px;background:#2b3640;border:2px solid #2b180a;border-radius:0 0 4px 4px;box-shadow:32px 0 0 #2b3640,32px 0 0 2px #2b180a}
.ew-sector-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
.ew-sector{display:flex;gap:9px;text-align:left;align-items:flex-start;background:#fff5dd;border:2px solid #8f4f22;
  border-radius:5px;padding:10px;cursor:pointer;transition:border-color .12s,background .12s}
.ew-sector:hover{border-color:#2b180a;background:#fff9ea}
.ew-sector[aria-pressed="true"]{border-color:#2b180a;background:#ffeaa7;box-shadow:inset 0 0 0 2px #d9821f}
.ew-sector-icon{font-size:22px;line-height:1}
.ew-sector-name{font-size:13px;font-weight:900;color:#2b180a}
.ew-sector-desc{font-size:11px;color:var(--ew-muted);margin-top:2px}
.ew-swatches{display:flex;flex-wrap:wrap;gap:6px}
.ew-swatch{width:28px;height:28px;border-radius:50%;border:2px solid #592d10;cursor:pointer}
.ew-swatch[aria-pressed="true"]{border-color:#2b180a;box-shadow:0 0 0 3px var(--ew-yellow)}
.ew-create-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}

.ew-demo-seal{display:inline-block;font-size:10px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;
  background:#fce2c4;border:2px solid #d96b1f;color:#783307;border-radius:4px;padding:3px 7px;margin-bottom:8px}
.ew-empty{padding:20px;text-align:center;color:var(--ew-muted);font-size:12px;border:2px dashed #b6884c;border-radius:5px;background:rgba(255,247,228,.55)}

/* Codex / Manual Técnico (jogo de fazenda cozy Livro de Campo) */
.ew-modal--codex{
  width:min(1260px,98vw);height:min(92vh,860px);border-radius:6px;
  border:4px solid #2b180a;
  background:linear-gradient(180deg,#f6e6c5,#ebd19e);
  box-shadow:inset 0 0 0 3px #8f4f22,0 8px 0 #231105,0 24px 54px rgba(0,0,0,.72);
}
.ew-modal--codex .ew-modal-head{
  padding:8px 54px 8px 14px;
  background:linear-gradient(180deg,#7c421b,#542a0f);
  border-bottom:3px solid #2b180a;
}
.ew-modal--codex .ew-modal-sub{display:none}
.ew-codex-head-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ew-codex-meter{
  display:flex;align-items:center;gap:10px;padding:4px 9px;border-radius:4px;
  background:#3a1d0a;border:2px solid #2b180a;box-shadow:inset 0 1px 0 #a8642d;min-width:185px;
}
.ew-codex-meter-label{font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:900;color:#ffd978;white-space:nowrap}
.ew-codex-meter-bar{flex:1;height:8px;background:#1f1005;border:1px solid #8f4f22;border-radius:2px;overflow:hidden}
.ew-codex-meter-bar>i{display:block;height:100%;background:linear-gradient(90deg,#f2b705,#43c478);transition:width .2s ease}
.ew-modal--codex .ew-modal-body{
  padding:0;overflow:hidden;display:flex;flex-direction:column;flex:1;min-height:0;
}
.ew-modal--codex .ew-modal-foot{
  padding:7px 14px;border-top:3px solid #2b180a;background:linear-gradient(180deg,#6e3b18,#542a0f);
  justify-content:space-between;align-items:center;
}
.ew-codex-foot-note{font-size:11px;color:#f3dbad}
.ew-codex-bar{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding:7px 12px;background:#e3c388;border-bottom:3px solid #8f4f22;
}
.ew-codex-collections{display:flex;gap:6px;flex-wrap:wrap}
.ew-codex-col-btn{
  border:2px solid #5c2e14;background:#f7ead0;color:#41230c;
  border-radius:4px;padding:5px 10px;font-size:12px;font-weight:800;cursor:pointer;
  display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 0 #7a411a;
  transition:filter .1s,background .12s;
}
.ew-codex-col-btn:hover{filter:brightness(1.04)}
.ew-codex-col-btn[aria-pressed="true"]{
  border-color:#2b180a;background:linear-gradient(180deg,#f7cb4d,#db961a);color:#2b180a;
  box-shadow:inset 0 1px 0 #ffebb0,0 2px 0 #4d260b;
}
.ew-codex-col-count{
  font-family:ui-monospace,Consolas,monospace;font-size:11px;padding:1px 5px;border-radius:3px;
  background:rgba(43,24,10,.14);color:#2b180a;font-weight:900;
}
.ew-codex-search-wrap{
  display:flex;align-items:center;gap:6px;flex:1 1 260px;max-width:440px;min-width:200px;
  background:#fff7e4;border:2px solid #5c2e14;border-radius:4px;padding:0 8px;
}
.ew-codex-search-wrap:focus-within{border-color:#2b180a;box-shadow:0 0 0 2px rgba(242,183,5,.45)}
.ew-codex-search-icon{display:inline-flex;align-items:center;user-select:none}
.ew-codex-search{
  flex:1;min-width:0;border:0;background:transparent;padding:6px 2px;font-size:13px;color:#2b180a;outline:none;
}
.ew-codex-search::placeholder{color:#8f6944}
.ew-codex-clear{
  border:1px solid #8f4f22;background:#ebd19e;color:#2b180a;width:22px;height:22px;
  border-radius:3px;cursor:pointer;font-size:12px;font-weight:900;line-height:1;display:grid;place-items:center;
}
.ew-codex-clear:hover{background:#f2b705}
.ew-codex-result-count{font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:900;color:#41230c;white-space:nowrap}

.ew-codex-grid{
  display:grid;grid-template-columns:310px minmax(0,1fr);flex:1;min-height:0;overflow:hidden;
}
.ew-codex-grid.is-shelf-collapsed{grid-template-columns:0 minmax(0,1fr)}
.ew-codex-grid.is-shelf-collapsed .ew-codex-shelf{display:none}
.ew-codex-toggle-btn,.ew-codex-back-btn{
  border:2px solid #5c2e14;background:#f7ead0;color:#2b180a;border-radius:4px;
  padding:4px 9px;font-size:11px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:5px;
}
.ew-codex-toggle-btn:hover,.ew-codex-back-btn:hover{background:#ffeaa7}
.ew-codex-back-btn{display:none}
.ew-codex-zoomable{position:relative;cursor:zoom-in}
.ew-codex-zoom-btn{
  position:absolute;top:12px;right:12px;z-index:2;border:2px solid #2b180a;background:rgba(247,203,77,.94);
  color:#2b180a;border-radius:4px;padding:3px 8px;font-size:11px;font-weight:900;cursor:pointer;
  box-shadow:0 2px 0 #4d260b;
}
.ew-codex-zoom-btn:hover{background:#ffe580}
.ew-codex-lightbox{
  position:fixed;inset:0;z-index:95;background:rgba(10,16,24,.88);backdrop-filter:blur(3px);
  display:grid;place-items:center;padding:18px;
}
.ew-codex-lightbox-card{
  width:min(1020px,96vw);max-height:94vh;background:#0d2236;border:3px solid #f7cb4d;
  border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;
  box-shadow:0 18px 48px rgba(0,0,0,.78);
}
.ew-codex-lightbox-head{display:flex;align-items:center;justify-content:space-between;gap:12px;color:#fff6df}
.ew-codex-lightbox-head strong{font-size:15px}
.ew-codex-lightbox-stage{display:flex;justify-content:center;align-items:center;min-height:0;overflow:auto}
.ew-codex-zoom-svg{width:100%;max-height:74vh;height:auto;display:block}
.ew-codex-lightbox-cap{font-size:12px;color:#cde5fa;margin:0}
.ew-codex-shelf{
  display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;
  border-right:3px solid #8f4f22;background:#e8ca92;
}
.ew-codex-cats{
  display:flex;flex-wrap:wrap;gap:5px;padding:9px 10px 8px;border-bottom:2px solid #b6884c;
  background:#dfbc7e;
}
.ew-codex-chip{
  border:1px solid #8f4f22;background:#f7ead0;color:#4e2c14;
  border-radius:3px;padding:3px 7px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;
}
.ew-codex-chip:hover{background:#fff6e2;color:#2b180a}
.ew-codex-chip[aria-pressed="true"]{background:#6b3b18;border-color:#2b180a;color:#ffe580}
.ew-codex-list{
  flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:8px;display:flex;flex-direction:column;gap:6px;
}
.ew-codex-item{
  width:100%;text-align:left;background:#fff7e4;border:2px solid #b6884c;
  border-left:5px solid #8f4f22;border-radius:4px;padding:8px 10px;cursor:pointer;
  display:flex;flex-direction:column;gap:4px;box-shadow:0 2px 0 rgba(92,46,20,.18);
  transition:background .1s,border-color .1s;
}
.ew-codex-item:hover{background:#fffdf6;border-color:#6b3b18}
.ew-codex-item[aria-pressed="true"]{
  background:#ffeaa7;border-color:#2b180a;border-left:5px solid #2b180a;
}
.ew-codex-item-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
.ew-codex-badge{
  font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:900;letter-spacing:.04em;
  padding:2px 6px;border-radius:3px;text-transform:uppercase;
}
.ew-codex-badge--nt{background:#f7cb4d;border:1px solid #5c2e14;color:#2b180a}
.ew-codex-badge--et{background:#d7ebfb;border:1px solid #246eb9;color:#113d69}
.ew-codex-badge--game{background:#ebd19e;border:1px solid #8f4f22;color:#41230c}
.ew-codex-done-pill{
  font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:900;
  color:#114626;background:#bfeccf;border:1px solid #268f52;border-radius:3px;padding:1px 5px;
}
.ew-codex-item-title{
  font-size:13px;font-weight:800;line-height:1.3;color:#2b180a;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
}
.ew-codex-item-scope{
  font-size:11px;color:var(--ew-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}

.ew-codex-reader{
  display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;background:#f7ead0;
}
.ew-codex-doc-head{
  padding:11px 18px 10px;border-bottom:2px solid #b6884c;
  background:linear-gradient(180deg,#f1dab0,#f7ead0);
  display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;
}
.ew-codex-doc-meta{min-width:0;flex:1 1 320px}
.ew-codex-doc-tags{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px}
.ew-codex-code{
  font-family:ui-monospace,Consolas,monospace;font-size:12px;font-weight:900;letter-spacing:.04em;
  color:#fff6df;background:#6b3b18;border:1px solid #2b180a;padding:2px 8px;border-radius:3px;
}
.ew-codex-region-chip{
  font-size:11px;font-weight:800;color:#113d69;background:#d7ebfb;
  border:1px solid #246eb9;border-radius:3px;padding:2px 7px;
}
.ew-codex-doc-title{font-size:clamp(16px,1.9vw,20px);font-weight:900;line-height:1.25;color:#2b180a}
.ew-codex-doc-scope{font-size:12px;color:var(--ew-muted);margin-top:3px;font-weight:600}
.ew-codex-study-btn{flex:0 0 auto;border-radius:4px}

.ew-codex-tabs{
  display:flex;gap:4px;padding:8px 18px 0;background:#e7cb95;
  border-bottom:2px solid #8f4f22;overflow-x:auto;
}
.ew-codex-tab{
  border:2px solid transparent;border-bottom:0;background:rgba(107,59,24,.08);color:#4e2c14;
  padding:6px 12px;border-radius:4px 4px 0 0;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;
}
.ew-codex-tab:hover{color:#2b180a;background:rgba(255,255,255,.35)}
.ew-codex-tab[aria-selected="true"]{
  background:#f7ead0;border-color:#8f4f22;color:#2b180a;
  box-shadow:0 2px 0 #f7ead0;margin-bottom:-2px;
}

.ew-codex-stage{
  flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:13px 18px;display:flex;flex-direction:column;gap:11px;
}
.ew-codex-hero{
  background:#fff7e4;border:2px solid #b6884c;border-left:5px solid #d9821f;
  border-radius:4px;padding:11px 14px;
}
.ew-codex-hero-label{
  font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:900;text-transform:uppercase;
  letter-spacing:.1em;color:#8f4f22;margin-bottom:4px;
}
.ew-codex-hero p{font-size:14px;line-height:1.55;color:#2b180a}
.ew-codex-specs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ew-codex-spec{
  background:#fff7e4;border:1px solid #b6884c;border-radius:4px;padding:8px 11px;min-width:0;
}
.ew-codex-spec span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--ew-muted);font-weight:800}
.ew-codex-spec strong{display:block;font-size:12px;color:#2b180a;margin-top:2px;word-break:break-word}

.ew-codex-highlights{display:flex;flex-direction:column;gap:7px}
.ew-codex-highlight{
  display:flex;align-items:flex-start;gap:10px;background:#fff7e4;border:1px solid #b6884c;
  border-radius:4px;padding:9px 11px;
}
.ew-codex-num{
  font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:900;
  color:#fff6df;background:#6b3b18;border-radius:3px;padding:2px 6px;flex:0 0 auto;margin-top:1px;
}
.ew-codex-highlight p{font-size:13px;line-height:1.5;color:#2b180a}

.ew-codex-checklist-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--ew-muted);font-weight:700}
.ew-codex-checklist-bar strong{color:#6b3b18;font-family:ui-monospace,Consolas,monospace}
.ew-codex-field-grid{display:flex;flex-direction:column;gap:8px}
.ew-codex-field-card{
  width:100%;text-align:left;display:flex;align-items:flex-start;gap:11px;
  background:#fff7e4;border:2px solid #b6884c;border-radius:4px;padding:10px 12px;cursor:pointer;
}
.ew-codex-field-card:hover{border-color:#6b3b18;background:#fffdf6}
.ew-codex-field-card[aria-pressed="true"]{border-color:#268f52;background:#dcf5e4}
.ew-codex-checkbox{
  width:20px;height:20px;border-radius:3px;border:2px solid #5c2e14;background:#f7ead0;
  display:grid;place-items:center;font-size:12px;font-weight:900;color:#fff;flex:0 0 auto;margin-top:1px;
}
.ew-codex-field-card[aria-pressed="true"] .ew-codex-checkbox{background:#268f52;border-color:#133d23}
.ew-codex-field-card h4{font-size:13px;font-weight:900;color:#2b180a;margin-bottom:3px}
.ew-codex-field-card p{font-size:12px;line-height:1.48;color:#4a2b12}

.ew-codex-links{display:flex;flex-wrap:wrap;gap:6px}
.ew-codex-link-btn{
  border:2px solid #8f4f22;background:#f7cb4d;color:#2b180a;
  border-radius:4px;padding:5px 9px;font-size:12px;font-weight:800;cursor:pointer;
}
.ew-codex-link-btn:hover{filter:brightness(1.06)}
.ew-codex-quiz-box{
  background:#fff7e4;border:2px solid #b6884c;border-radius:4px;padding:11px 13px;display:flex;flex-direction:column;gap:8px;
}
.ew-codex-quiz-box .ew-choice-list{gap:5px}
.ew-codex-quiz-box .ew-choice{padding:8px 10px;font-size:12px}
.ew-codex-quiz-q{font-size:13px;font-weight:900;line-height:1.4;color:#2b180a}
.ew-codex-source{
  margin-top:auto;padding:9px 11px;background:#ead09e;border:1px solid #b6884c;
  border-radius:4px;font-size:11px;line-height:1.45;color:#4a2b12;
}
.ew-codex-source strong{color:#2b180a}

/* Pranchas técnicas, materiais e diagramas de tensão da Biblioteca */
.ew-codex-item--with-thumb{flex-direction:row;align-items:center;gap:9px}
.ew-codex-item-text{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.ew-codex-svg-mat-thumb{width:46px;height:46px;flex:0 0 auto;border-radius:4px}
.ew-codex-chip-note{font-size:11px;font-weight:700;color:#6b3b18;padding:3px 4px}
.ew-codex-visual-grid{
  display:grid;grid-template-columns:minmax(0,1.55fr) minmax(240px,.95fr);gap:12px;align-items:stretch;
}
.ew-codex-blueprint,.ew-codex-game-preview{
  background:#fffaf0;border:2px solid #8f4f22;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:7px;min-width:0;
  box-shadow:0 2px 6px rgba(43,24,10,.1);
}
.ew-codex-svg-blueprint,.ew-codex-svg-game,.ew-codex-svg-voltage,.ew-codex-svg-mat-large{
  width:100%;height:auto;display:block;border-radius:4px;
}
.ew-codex-visual-cap{font-size:11px;color:#5c3416;font-weight:700;line-height:1.35}
.ew-codex-game-caption strong{display:block;font-size:11px;color:#6b3b18;text-transform:uppercase;letter-spacing:.05em;margin-bottom:2px}
.ew-codex-game-caption p{font-size:11px;color:#2b180a;line-height:1.4}

.ew-codex-mat-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:9px}
.ew-codex-mat-card{
  display:flex;gap:10px;align-items:flex-start;background:#fff7e4;border:2px solid #b6884c;
  border-radius:5px;padding:9px;min-width:0;
}
.ew-codex-mat-thumb{flex:0 0 auto}
.ew-codex-mat-info{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}
.ew-codex-mat-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#2b180a}
.ew-codex-mat-info p{font-size:11px;line-height:1.42;color:#4a2b12}
.ew-codex-qty-pill{
  margin-left:auto;font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:900;
  background:#ead09e;border:1px solid #8f4f22;border-radius:3px;padding:1px 5px;color:#2b180a;
}
.ew-codex-mat-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:auto}
.ew-codex-mat-stage{display:grid;grid-template-columns:minmax(180px,240px) 1fr;gap:11px;align-items:center}
.ew-codex-mat-drawing-box{background:#fff7e4;border:2px solid #8f4f22;border-radius:5px;padding:7px}

.ew-codex-assembly-step{
  display:flex;align-items:flex-start;gap:10px;background:#fff7e4;border:2px solid #b6884c;
  border-radius:5px;padding:10px 12px;
}
.ew-codex-step-body{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
.ew-codex-step-body h4{font-size:13px;font-weight:900;color:#2b180a}
.ew-codex-step-body p{font-size:12px;line-height:1.5;color:#4a2b12}
.ew-codex-safety-pill{
  margin-top:2px;background:#fde1dc;border:1px solid #b83331;border-left:4px solid #b83331;
  border-radius:4px;padding:5px 8px;font-size:11px;font-weight:700;color:#631210;
}
.ew-codex-checklist-wrap{display:flex;flex-direction:column;gap:8px}
.ew-codex-concept-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ew-codex-formula{
  font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:900;
  background:#0d2236;color:#ffe580;border:1px solid #2b180a;border-radius:3px;padding:2px 7px;
}
.ew-codex-voltage-diagram{
  background:#fff7e4;border:2px solid #8f4f22;border-radius:5px;padding:7px;
}

/* Painel de Inspeção & Manutenção nos Postes */
.ew-pole-stage{display:flex;flex-direction:column;gap:11px;padding-top:10px}
.ew-pole-status-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ew-pole-mat-strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
.ew-pole-mat-pill{
  display:flex;align-items:center;gap:8px;background:#fff7e4;border:1px solid #b6884c;border-radius:4px;padding:6px 8px;
}
.ew-pole-mat-pill strong{display:block;font-size:12px;color:#2b180a}
.ew-pole-mat-pill span{display:block;font-size:10px;color:var(--ew-muted)}
.ew-pole-defect-banner{
  background:#fde1dc;border:2px solid #b83331;border-left-width:6px;border-radius:5px;padding:10px 13px;
}
.ew-pole-defect-banner h4{font-size:14px;font-weight:900;color:#631210;margin-bottom:3px}
.ew-pole-defect-banner p{font-size:12px;color:#4f1614;line-height:1.45}
.ew-pole-step{
  display:flex;flex-direction:column;gap:8px;background:#fff7e4;border:2px solid #b6884c;border-radius:5px;padding:10px 12px;
}
.ew-pole-step--done{border-color:#268f52;background:#eefaf2}
.ew-pole-step-head{display:flex;align-items:flex-start;gap:8px;font-size:13px;color:#2b180a}
.ew-pole-material-picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px}
.ew-pole-pick-btn{
  display:flex;align-items:center;gap:9px;text-align:left;background:#fffdf6;border:2px solid #8f4f22;
  border-radius:5px;padding:8px;cursor:pointer;color:#2b180a;
}
.ew-pole-pick-btn:hover:not(:disabled){border-color:#2b180a;background:#ffeaa7}
.ew-pole-pick-btn[aria-pressed="true"]{border-color:#268f52;background:#dcf5e4}
.ew-pole-pick-btn:disabled{opacity:.65;cursor:default}
.ew-pole-pick-btn strong{display:block;font-size:12px;font-weight:900}
.ew-pole-pick-btn span{display:block;font-size:10px;color:var(--ew-muted)}
.ew-pole-finish-row{display:flex;justify-content:flex-end;padding-top:4px}

/* Consultório Dra. Bel & Mochila de Alimentação */
.ew-clinic-hero{
  display:grid;grid-template-columns:112px 1fr;gap:14px;align-items:center;
  background:#fff7e4;border:2px solid #8f4f22;border-radius:5px;padding:12px;
}
.ew-clinic-portrait{
  width:104px;height:128px;border:3px solid #2b180a;border-radius:5px;
  background:linear-gradient(180deg,#cfeae2,#9dc9bd);display:grid;place-items:center;
  box-shadow:inset 0 0 0 2px #fff7e4;
}
.ew-clinic-portrait canvas{width:84px;height:120px;image-rendering:pixelated}
.ew-clinic-quote{
  background:#f1dab0;border-left:4px solid #268f52;border-radius:4px;padding:10px 12px;font-size:13px;line-height:1.5;color:#2b180a;font-weight:600;
}
.ew-clinic-bars{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ew-clinic-stat{
  background:#fff7e4;border:2px solid #b6884c;border-radius:5px;padding:9px 11px;
}
.ew-clinic-stat-head{display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:900;margin-bottom:5px}
.ew-clinic-bar{height:12px;background:#2b180a;border:2px solid #592d10;border-radius:3px;overflow:hidden}
.ew-clinic-bar>i{display:block;height:100%;transition:width .2s ease}
.ew-clinic-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px}

.ew-snack-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.ew-snack-card{
  display:flex;flex-direction:column;gap:7px;background:#fff7e4;border:2px solid #8f4f22;
  border-radius:5px;padding:11px;box-shadow:0 3px 0 rgba(92,46,20,.2);
}
.ew-snack-head{display:flex;align-items:center;gap:9px}
.ew-snack-qty{
  margin-left:auto;font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:900;
  padding:2px 6px;border-radius:3px;background:#ead09e;border:1px solid #8f4f22;color:#2b180a;
}

/* Estruturas */
.ew-tabs{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:12px;border-bottom:2px solid #8f4f22;padding-bottom:8px}
.ew-tab{border:2px solid transparent;background:rgba(107,59,24,.1);color:#4e2c14;padding:6px 10px;border-radius:4px;cursor:pointer;font-size:12px;font-weight:800}
.ew-tab[aria-selected="true"]{background:#f7cb4d;border-color:#2b180a;color:#2b180a}
.ew-structure-hero{display:grid;grid-template-columns:minmax(200px,320px) 1fr;gap:14px;margin-bottom:12px}
.ew-diagram{position:relative;aspect-ratio:1/1;background:linear-gradient(180deg,#0b2232,#08141d);border:3px solid #2b180a;border-radius:5px;overflow:hidden}
.ew-diagram .pole{position:absolute;left:50%;bottom:8%;width:8%;height:76%;transform:translateX(-50%);background:linear-gradient(90deg,#6a7680,#b8c2c9,#5f6b74);border-radius:3px}
.ew-diagram .crossarm{position:absolute;left:20%;top:22%;width:60%;height:5%;background:#8e9ba4;border-radius:2px}
.ew-diagram .wire{position:absolute;left:10%;top:18%;width:80%;height:2px;background:#f2b705;box-shadow:0 12px 0 #f2b705,0 24px 0 #f2b705;opacity:.75}
.ew-diagram .dot{position:absolute;width:12px;height:12px;border-radius:50%;background:var(--ew-yellow);border:2px solid #2b180a;box-shadow:0 0 0 2px rgba(242,183,5,.28)}
.ew-component-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.ew-component{background:#fff7e4;border:2px solid #b6884c;border-radius:5px;padding:9px}
.ew-component h4{font-size:13px;font-weight:900;margin-bottom:2px}
.ew-component p{font-size:11px;color:var(--ew-muted);margin-bottom:5px}
.ew-code{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:#8f4f22;font-weight:900}
.ew-drawing{background:#fff7e4;color:#2b180a;border-radius:5px;padding:14px;font-family:ui-monospace,Consolas,monospace;font-size:12px;line-height:1.6;border:5px solid #8f4f22}
.ew-drawing .title-block{border-top:2px solid #2b180a;margin-top:10px;padding-top:6px;font-size:10px;display:grid;grid-template-columns:1fr auto;gap:4px}

/* Loja, perfil, missões */
.ew-coins-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#ffeaa7;
  border:2px solid #8f4f22;border-radius:5px;padding:8px 11px;margin-bottom:12px;font-size:12px;font-weight:700}
.ew-coins-bar strong{color:#6b3b18;font-size:16px}
.ew-shop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:9px}
.ew-shop-card{display:flex;flex-direction:column;gap:7px;background:#fff7e4;border:2px solid #b6884c;border-radius:5px;padding:11px}
.ew-shop-card--owned{border-color:#268f52;background:#e4f7ea}
.ew-shop-head{display:flex;align-items:center;gap:8px}
.ew-shop-icon{font-size:24px}
.ew-shop-name{font-size:13px;font-weight:900}
.ew-shop-desc{font-size:11px;color:var(--ew-muted);flex:1}
.ew-shop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ew-price{font-weight:900;color:#7a411a;font-size:12px}
.ew-profile-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.ew-card{background:#fff7e4;border:2px solid #b6884c;border-radius:5px;padding:12px}
.ew-card h3{font-size:14px;font-weight:900;margin-bottom:8px;color:#2b180a}
.ew-level-line{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12px;font-weight:700}
.ew-level-line .ew-xp{flex:1;width:auto;height:8px}
.ew-achievements{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:7px}
.ew-achievement{display:flex;gap:8px;align-items:flex-start;border:1px solid #b6884c;background:#f7ead0;border-radius:4px;padding:8px;opacity:.6}
.ew-achievement--on{opacity:1;border-color:#8f4f22;background:#ffeaa7}
.ew-achievement-icon{font-size:19px}
.ew-achievement h4{font-size:12px;font-weight:900}
.ew-achievement p{font-size:10px;color:var(--ew-muted)}
.ew-mission-list{display:flex;flex-direction:column;gap:7px;max-height:44vh;overflow:auto}
.ew-mission-item{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#fff7e4;
  border:2px solid #b6884c;border-radius:5px;padding:9px 10px;text-align:left}
.ew-mission-item h4{font-size:13px;font-weight:900}
.ew-mission-item p{font-size:11px;color:var(--ew-muted)}
.ew-mission-item .ew-btn{flex:0 0 auto}
.ew-mission-stage{display:flex;flex-direction:column;gap:12px;min-height:260px}
.ew-dialogue{background:#fff7e4;border:2px solid #b6884c;border-left:5px solid #d9821f;border-radius:5px;padding:12px 14px;font-size:14px;line-height:1.6}
.ew-dialogue .who{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#8f4f22;font-weight:900;margin-bottom:4px}
.ew-choice-list{display:flex;flex-direction:column;gap:7px}
.ew-choice{text-align:left;border:2px solid #8f4f22;background:#fff9ec;border-radius:4px;padding:9px 12px;cursor:pointer;font-size:13px;font-weight:700;color:#2b180a}
.ew-choice:hover:not(:disabled){border-color:#2b180a;background:#ffeaa7}
.ew-feedback{border-radius:4px;padding:10px 12px;font-size:12px;line-height:1.5;border:2px solid #268f52;border-left-width:5px;background:#daf3e2;color:#114626}
.ew-feedback--bad{border-color:#b83331;background:#fde1dc;color:#631210}
.ew-feedback--neutral{border-color:#246eb9;background:#dcecfb;color:#113d69}
.ew-objective{background:#dcecfb;border:2px solid #246eb9;border-radius:5px;padding:11px 13px}
.ew-objective h4{font-size:13px;font-weight:900;margin-bottom:3px;color:#113d69}
.ew-objective p{font-size:12px;color:#25496d}
.ew-checklist{display:flex;flex-direction:column;gap:7px;margin:9px 0}
.ew-checklist-item{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap;padding:8px;background:#ffffff80;border:1px solid #246eb94d;border-radius:5px;color:#113d69;font-size:12px}
.ew-kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:12px;margin:8px 0}
.ew-kv dt{color:var(--ew-muted)}
.ew-kv dd{margin:0;font-weight:800}
.ew-pill{display:inline-block;font-size:10px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;
  border-radius:3px;padding:2px 7px;background:#d7ebfb;border:1px solid #246eb9;color:#113d69}
.ew-pill--ok{background:#bfeccf;border-color:#268f52;color:#114626}
.ew-pill--warn{background:#ffeaa7;border-color:#8f4f22;color:#4e2c14}
.ew-pill--off{background:#ebd19e;border-color:#b6884c;color:#6a4324}
.ew-doc-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
.ew-tag{font-size:10px;background:#ebd19e;border:1px solid #8f4f22;border-radius:3px;padding:2px 6px;color:#2b180a;font-weight:800}

/* Chat */
.ew-chat-status{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--ew-muted);margin-bottom:8px;font-weight:700}
.ew-dot{width:8px;height:8px;border-radius:50%;background:var(--ew-muted)}
.ew-dot--online{background:var(--ew-green);box-shadow:0 0 6px var(--ew-green)}
.ew-dot--connecting{background:var(--ew-yellow);animation:ew-pulse 1s infinite alternate}
.ew-dot--offline{background:var(--ew-red)}
@keyframes ew-pulse{to{opacity:.4}}
.ew-chat-log{height:min(42vh,320px);overflow:auto;display:flex;flex-direction:column;gap:6px;padding:8px;background:#fff7e4;border:2px solid #8f4f22;border-radius:5px}
.ew-chat-msg{font-size:12px;line-height:1.45;padding:5px 8px;border-radius:4px;background:#f7ead0;color:#2b180a}
.ew-chat-msg--system{color:#6b3b18;background:transparent;font-style:italic;font-size:11px}
.ew-chat-msg--mine{border-left:4px solid #d9821f;background:#ffeaa7}
.ew-chat-msg b{color:#6b3b18;font-size:11px;margin-right:5px}
.ew-chat-form{display:flex;gap:6px;margin-top:8px}
.ew-chat-form .ew-input{flex:1}
.ew-chat-channels{display:flex;gap:4px;margin-bottom:8px}
.ew-p2p-bar{background:#fff7e4;border:2px solid #8f4f22;border-radius:5px;padding:8px 10px;margin-bottom:8px;display:flex;flex-direction:column;gap:7px}
.ew-p2p-bar[hidden]{display:none!important}
.ew-p2p-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ew-p2p-form{display:flex;gap:6px;align-items:center}
.ew-p2p-input{flex:1;min-width:0;padding:5px 9px!important;font-size:12px!important}

/* Ajuda/config */
.ew-keys{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:7px}
.ew-key{display:flex;align-items:center;gap:8px;font-size:12px;background:#fff7e4;border:1px solid #b6884c;border-radius:4px;padding:7px 9px}
.ew-key kbd{font-family:ui-monospace,Consolas,monospace;font-weight:900;background:#6b3b18;border:1px solid #2b180a;border-bottom-width:3px;
  border-radius:4px;padding:2px 6px;color:#ffe580;min-width:26px;text-align:center;font-size:11px}

/* Responsivo */
@media (max-width:860px){
  .ew-modal--codex{height:95vh;width:98vw}
  .ew-codex-bar{padding:6px 10px;gap:6px}
  .ew-codex-collections{flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px;max-width:100%}
  .ew-codex-col-btn{flex:0 0 auto;padding:5px 8px;font-size:11px}
  .ew-codex-cats{flex-wrap:nowrap;overflow-x:auto;padding:7px 10px}
  .ew-codex-chip{flex:0 0 auto}
  .ew-codex-grid{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr)}
  .ew-codex-grid[data-mobile-pane="reader"] .ew-codex-shelf{display:none}
  .ew-codex-grid[data-mobile-pane="catalog"] .ew-codex-reader{display:none}
  .ew-codex-shelf{border-right:0;border-bottom:0}
  .ew-codex-toggle-btn{display:none}
  .ew-codex-back-btn{display:inline-flex}
  .ew-codex-specs{grid-template-columns:1fr}
  .ew-codex-visual-grid{grid-template-columns:1fr}
  .ew-codex-mat-stage{grid-template-columns:1fr}
  .ew-codex-mat-grid{grid-template-columns:1fr}
  .ew-clinic-hero{grid-template-columns:1fr}
  .ew-clinic-bars{grid-template-columns:1fr}
}
@media (max-width:820px){
  .ew-create{grid-template-columns:1fr}
  .ew-avatar-preview{position:static}
  .ew-structure-hero{grid-template-columns:1fr}
  .ew-profile-grid{grid-template-columns:1fr}
  .ew-hud-card{max-width:66vw;padding:6px 8px}
  .ew-hud-actions{max-width:32vw}
  .ew-hud-actions .ew-btn span:not(.ew-btn-icon){display:none}
  .ew-hud-actions .ew-btn{padding:7px}
  .ew-hud-mission{right:8px;bottom:86px;width:min(280px,72vw)}
}
@media (max-width:560px){
  .ew-modal-body{padding:12px}
  .ew-hud-name{max-width:110px}
  .ew-xp{width:56px}
}
@media (pointer:coarse),(max-width:820px){
  .ew-hud-card{top:6px;left:6px;max-width:min(54vw,224px);padding:4px 6px;gap:5px}
  .ew-hud-avatar{width:28px;height:28px}
  .ew-hud-name{font-size:12px;line-height:1.15;max-width:120px}
  .ew-hud-role{font-size:9px;line-height:1.15;max-width:136px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ew-hud-stats{gap:4px;margin-top:2px;font-size:9px;line-height:1.15}
  .ew-xp{width:42px}
  .ew-vitals-row{flex-wrap:nowrap;gap:3px;margin-top:3px}
  .ew-vital{padding:1px 3px;gap:2px}
  .ew-vital-track{width:18px;height:6px}
  .ew-vital-val{font-size:9px;min-width:16px}
  .ew-vital-snack-btn{padding:2px 4px;font-size:9px}
  .ew-vital-snack-btn span{display:none}
  .ew-hud-actions{top:8px;right:68px!important;display:grid;grid-template-columns:repeat(4,30px);gap:3px;max-width:none}
  .ew-hud-actions .ew-btn{width:30px;height:30px;min-width:30px;padding:0;justify-content:center;border-radius:4px}
  .ew-hud-actions .ew-btn span:not(.ew-btn-icon){display:none}
  .ew-hud-actions .ew-fullscreen-button{display:inline-flex!important}
  .ew-hud-mission{right:8px;bottom:calc(126px + env(safe-area-inset-bottom));width:min(260px,54vw)}
}
@media (max-height:460px) and (pointer:coarse),(max-height:460px) and (max-width:920px){
  .ew-hud-card{top:6px;left:6px;padding:4px 6px}
  .ew-hud-mission{display:none!important}
}
/* Arena de Mini-Torneios Multiplayer + Badge Ao Vivo + Rally HUD */
.ew-hud-tournament-btn{position:relative}
.ew-hud-tournament-btn.is-tournament-live{border-color:#f7cb4d!important;box-shadow:inset 0 1px 0 #ffebb0,0 0 10px rgba(242,183,5,.7),0 3px 0 #231105!important}
.ew-live-badge{
  position:absolute;top:-5px;right:-4px;background:#d93c3c;color:#fff;font-size:8px;font-weight:900;
  padding:1px 4px;border-radius:3px;border:1px solid #2b180a;letter-spacing:.04em;
  animation:ew-pulse .9s infinite alternate;
}
.ew-tour-banner{
  display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
  padding:11px 14px;border-radius:6px;border:2px solid #8f4f22;background:#fff7e4;margin-bottom:10px;
}
.ew-tour-banner.is-live{border-color:#268f52;background:linear-gradient(90deg,#dff7e7,#fff9e6)}
.ew-tour-banner-main{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.ew-tour-banner-main strong{font-size:14px;color:#2b180a}
.ew-tour-schedule{font-size:11px;color:#5c3416;font-weight:700}
.ew-tour-pill{
  display:inline-block;align-self:flex-start;font-size:10px;font-weight:900;letter-spacing:.05em;
  padding:2px 8px;border-radius:3px;border:1px solid #2b180a;
}
.ew-tour-pill--live{background:#268f52;color:#fff}
.ew-tour-pill--practice{background:#f7cb4d;color:#2b180a}
.ew-tour-clock{
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  padding:6px 12px;border-radius:5px;background:#3a1d0a;border:2px solid #2b180a;color:#ffe580;min-width:118px;
}
.ew-tour-clock small{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#e8c78a}
.ew-tour-clock strong{font-family:ui-monospace,Consolas,monospace;font-size:15px;font-weight:900}
.ew-tour-stage{margin-top:10px;display:flex;flex-direction:column;gap:12px}
.ew-tour-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.ew-tour-card{
  background:#fff8ea;border:2px solid #8f4f22;border-radius:6px;padding:12px;
  display:flex;flex-direction:column;gap:8px;box-shadow:0 3px 0 rgba(43,24,10,.15);
}
.ew-tour-card-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ew-tour-icon{font-size:24px;line-height:1}
.ew-tour-card h3{font-size:15px;font-weight:900;color:#2b180a}
.ew-tour-card p{font-size:12px;color:#5c3416;flex:1;line-height:1.45}
.ew-tour-play{display:flex;flex-direction:column;gap:10px}
.ew-tour-hudrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between;
  background:#3a1d0a;border:2px solid #2b180a;border-radius:5px;padding:8px 12px;color:#fff6df}
.ew-tour-stat{font-family:ui-monospace,Consolas,monospace;font-size:13px;font-weight:900;color:#ffe580}
.ew-tour-feedback{font-size:12px;font-weight:800;padding:7px 10px;border-radius:4px;background:#fff7e4;border:2px solid #b6884c;color:#2b180a}
.ew-tour-stage-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(240px,1fr);gap:12px;align-items:start}
.ew-tour-choices{display:flex;flex-direction:column;gap:7px}
.ew-tour-choices h4{font-size:13px;font-weight:900;color:#2b180a}
.ew-tour-choice{display:flex;flex-direction:column;gap:2px}
.ew-tour-choice strong{font-family:ui-monospace,Consolas,monospace;font-size:14px;color:#6b3b18}
.ew-tour-choice span{font-size:11px;color:#5c3416;font-weight:600}
.ew-tour-mat-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:9px}
.ew-tour-filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.ew-tour-board{display:flex;flex-direction:column;gap:6px}
.ew-tour-row{
  display:grid;grid-template-columns:38px minmax(90px,1fr) minmax(110px,1.1fr) auto auto;gap:8px;align-items:center;
  padding:8px 10px;background:#fff8ea;border:2px solid #b6884c;border-radius:5px;font-size:12px;
}
.ew-tour-row.is-podium{border-color:#d9821f;background:#fff1cc}
.ew-tour-pos{font-size:15px;font-weight:900;text-align:center}
.ew-tour-gname{font-size:11px;color:#5c3416;font-weight:700}
.ew-tour-pts{font-family:ui-monospace,Consolas,monospace;font-weight:900;color:#2b180a}
.ew-rally-hud{
  position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:28;
  display:flex;align-items:center;gap:10px;padding:7px 12px;
  background:linear-gradient(180deg,#593014,#3e200c);border:3px solid #f7cb4d;border-radius:6px;
  color:#fff6df;font:900 12px system-ui,'Segoe UI',sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.6);
}
.ew-rally-hud button{border:2px solid #2b180a;border-radius:4px;background:#f7cb4d;color:#2b180a;font:900 11px system-ui;padding:3px 8px;cursor:pointer}
@media(max-width:760px){
  .ew-tour-stage-grid{grid-template-columns:1fr}
  .ew-tour-row{grid-template-columns:32px 1fr auto;gap:5px}
  .ew-tour-gname{grid-column:2 / 4}
}
@media (prefers-reduced-motion:reduce){
  .ew-ui *,.ew-toast{animation:none!important;transition:none!important}
}
`;
  document.head.appendChild(style);
  ensureTheme(); // o tema entra depois e sobrescreve molduras, botões e tipografia
}
