/**
 * Detecção centralizada de modo toque / celular para ocultar dicas de teclado
 * (como "(E)", "(M)", "WASD", "Esc") e ativar controles táteis no layout do jogo.
 */

let synced = false;
let pointerTouchOverride: boolean | null = null;

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (pointerTouchOverride !== null) return pointerTouchOverride;
  if (document.documentElement.classList.contains('ew-touch')) return true;
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const touchPoints = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
  return coarse || touchPoints;
}

export function syncPlatformClass(): boolean {
  if (typeof document === 'undefined') return false;
  const touch = isTouchDevice();
  document.documentElement.classList.toggle('ew-touch', touch);
  return touch;
}

export function installPlatformSync(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  syncPlatformClass();
  if (synced) return;
  synced = true;

  const update = () => {
    pointerTouchOverride = null;
    syncPlatformClass();
  };

  window.addEventListener('resize', update, { passive: true });
  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(pointer: coarse)');
    mq.addEventListener?.('change', update);
  }
  window.addEventListener(
    'pointerdown',
    (ev) => {
      if (ev.pointerType === 'touch') {
        pointerTouchOverride = true;
        syncPlatformClass();
      } else if (ev.pointerType === 'mouse' && !(typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)) {
        pointerTouchOverride = false;
        syncPlatformClass();
      }
    },
    { passive: true },
  );
}
