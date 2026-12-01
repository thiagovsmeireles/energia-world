import { DEFAULT_URLS } from '@energia/contracts';

/** Remove barras finais para concatenar caminhos da API com segurança. */
export function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

// As variáveis NEXT_PUBLIC_* precisam ser referenciadas literalmente para o Next embuti-las no bundle.
export const API_URL = trimTrailingSlash(process.env.NEXT_PUBLIC_API_URL || DEFAULT_URLS.api);
export const GAME_URL = process.env.NEXT_PUBLIC_GAME_URL || DEFAULT_URLS.game;
