import { DEFAULT_URLS } from '@energia/contracts';
import type { RegionId } from '@energia/shared';

/** URLs dos serviços (sobrescrevíveis por VITE_API_URL / VITE_MP_URL). */
export const API_URL: string = import.meta.env.VITE_API_URL || DEFAULT_URLS.api;
export const MP_URL: string = import.meta.env.VITE_MP_URL || DEFAULT_URLS.multiplayer;

/**
 * O acesso "sandbox" (entra direto na Vila, sem login) existe SOMENTE em desenvolvimento.
 * `import.meta.env.DEV` é substituído por `false` no build de produção, e o bundler elimina o código morto.
 */
export const SANDBOX_AVAILABLE: boolean = import.meta.env.DEV;

function params(): URLSearchParams {
  try { return new URLSearchParams(globalThis.location?.search ?? ''); } catch { return new URLSearchParams(); }
}

const REGION_IDS: RegionId[] = ['vila', 'rede', 'campo', 'subestacao', 'cidade'];

export interface DevOptions {
  region: RegionId;
  spawn: string;
  /** hora do dia fixa (0..1) para capturas de tela; null = ciclo normal */
  time: number | null;
  /** chuva forçada (somente DEV) */
  rain: boolean | null;
}

/** Opções de DEV vindas da URL (?sandbox=1&region=rede&spawn=oeste&time=0.8). Em produção: null. */
export function sandboxOptions(): DevOptions | null {
  if (!SANDBOX_AVAILABLE) return null;
  const p = params();
  if (p.get('sandbox') !== '1') return null;
  const region = (p.get('region') ?? 'vila') as RegionId;
  const t = Number(p.get('time'));
  return {
    region: REGION_IDS.includes(region) ? region : 'vila',
    spawn: p.get('spawn') ?? 'default',
    time: p.has('time') && Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : null,
    rain: p.has('rain') ? p.get('rain') === '1' : null,
  };
}

/** Ganchos de teste (window.__ENERGIA__): sempre em DEV; em produção só com ?test=1. */
export function testHooksEnabled(): boolean {
  return import.meta.env.DEV || params().get('test') === '1';
}
