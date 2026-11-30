import { BRAND, type ContentStatus, type Role } from '@energia/shared';

/**
 * Identidade visual ENERGIA WORLD — tokens de design compartilhados entre o
 * cliente do jogo (DOM overlays) e o portal/painel administrativo (Next.js).
 * Estética: industrial-técnica, escura, com o amarelo energia como destaque.
 */
export const tokens = {
  color: {
    brand: BRAND.primary,
    brandDark: BRAND.primaryDark,
    petrol: BRAND.secondary,
    petrolDark: BRAND.secondaryDark,
    safety: BRAND.accent,
    danger: BRAND.danger,
    warning: '#E8772E',
    info: '#2B7BD6',
    ink: BRAND.ink,
    paper: BRAND.paper,
    bg: '#0A141C',
    surface: '#102230',
    surface2: '#16303F',
    border: '#24455A',
    text: '#E9EEF2',
    textMuted: '#9DB0BF',
  },
  radius: { sm: '4px', md: '8px', lg: '14px' },
  space: { xs: '4px', sm: '8px', md: '12px', lg: '20px', xl: '32px' },
  font: {
    ui: "'Segoe UI', 'Inter', system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif",
    mono: "'Cascadia Mono', 'Consolas', 'SFMono-Regular', ui-monospace, monospace",
    /** Fonte "pixel" do jogo: usa monoespaçada do sistema (sem CDNs externas — LGPD). */
    pixel: "'Cascadia Mono', 'Consolas', ui-monospace, monospace",
  },
  shadow: {
    panel: '0 8px 24px rgba(0,0,0,.45)',
    glow: `0 0 0 2px ${BRAND.primary}55`,
  },
  z: { hud: 10, panel: 20, modal: 30, toast: 40 },
} as const;

export const STATUS_COLORS: Record<ContentStatus, string> = {
  RASCUNHO: '#9DB0BF',
  REVISAO_TECNICA: '#E8772E',
  APROVADO: '#2B7BD6',
  PUBLICADO: '#2BB673',
  REVISAO_ARQUIVADO: '#6B7A86',
};

export const ROLE_COLORS: Record<Role, string> = {
  ADMIN: '#E5484D',
  GESTOR: '#9B59B6',
  INSTRUTOR: '#2B7BD6',
  TECNICO_SEGURANCA: '#2BB673',
  SUPERVISOR: '#E8772E',
  COLABORADOR: '#9DB0BF',
};

/** Gera as variáveis CSS (útil para injetar em runtime no cliente do jogo). */
export function cssVariables(): string {
  const c = tokens.color;
  return `:root{--ew-brand:${c.brand};--ew-brand-dark:${c.brandDark};--ew-petrol:${c.petrol};--ew-petrol-dark:${c.petrolDark};--ew-safety:${c.safety};--ew-danger:${c.danger};--ew-warning:${c.warning};--ew-info:${c.info};--ew-bg:${c.bg};--ew-surface:${c.surface};--ew-surface-2:${c.surface2};--ew-border:${c.border};--ew-text:${c.text};--ew-text-muted:${c.textMuted};--ew-radius-sm:${tokens.radius.sm};--ew-radius-md:${tokens.radius.md};--ew-radius-lg:${tokens.radius.lg};--ew-font-ui:${tokens.font.ui};--ew-font-mono:${tokens.font.mono};}`;
}

/** Logotipo ENERGIA WORLD em SVG (original, sem assets de terceiros). */
export function logoSvg(size = 48): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" role="img" aria-label="ENERGIA WORLD"><rect x="2" y="2" width="44" height="44" rx="10" fill="${BRAND.secondary}" stroke="${BRAND.primary}" stroke-width="3"/><path d="M27 6 13 27h9l-3 15 16-22h-9l4-14z" fill="${BRAND.primary}" stroke="${BRAND.secondaryDark}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}
