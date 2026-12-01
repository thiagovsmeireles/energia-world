/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base da API (Fastify). Padrão: DEFAULT_URLS.api */
  readonly VITE_API_URL?: string;
  /** URL WebSocket do servidor multiplayer (Colyseus). Padrão: DEFAULT_URLS.multiplayer */
  readonly VITE_MP_URL?: string;
  /** URL HTTP/WebSocket do Worker multiplayer em Cloudflare Durable Objects. */
  readonly VITE_CF_MP_URL?: string;
  /** Build estático demonstrativo: API simulada no navegador, dados locais. */
  readonly VITE_OFFLINE_DEMO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'virtual:energia-assets' {
  /** Arquivos existentes em assets/ (caminhos relativos, separador "/"). */
  export const ASSET_FILES: string[];
  /** Prefixo de URL onde assets/ é servido. */
  export const ASSET_BASE: string;
}
