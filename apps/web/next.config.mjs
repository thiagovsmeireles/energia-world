// Configuração do Next.js — portal e painel administrativo ENERGIA WORLD.
// Os pacotes do monorepo exportam TypeScript fonte e precisam ser transpilados.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_API_URL = 'http://127.0.0.1:3333';
const apiUrl = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;

/**
 * CSP aplicada somente em produção (next start). Em desenvolvimento o Next usa
 * eval/HMR via WebSocket, incompatíveis com esta política.
 * Nenhum CDN, fonte externa ou analytics de terceiros é permitido (LGPD).
 */
function contentSecurityPolicy() {
  let apiOrigin = DEFAULT_API_URL;
  try {
    apiOrigin = new URL(apiUrl).origin;
  } catch {
    // URL inválida: mantém o padrão local
  }
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${apiOrigin}`,
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Raiz do monorepo (evita inferência incorreta quando há outros lockfiles acima).
  outputFileTracingRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  poweredByHeader: false,
  transpilePackages: ['@energia/shared', '@energia/contracts', '@energia/missions', '@energia/knowledge', '@energia/ui'],
  async headers() {
    const base = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ];
    if (process.env.NODE_ENV === 'production') {
      base.push({ key: 'Content-Security-Policy', value: contentSecurityPolicy() });
    }
    return [{ source: '/:path*', headers: base }];
  },
};

export default nextConfig;
