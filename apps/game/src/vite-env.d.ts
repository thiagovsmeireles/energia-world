/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base da API (Fastify). Padrão: DEFAULT_URLS.api */
  readonly VITE_API_URL?: string;
  /** URL WebSocket do servidor multiplayer (Colyseus). Padrão: DEFAULT_URLS.multiplayer */
  readonly VITE_MP_URL?: string;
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
