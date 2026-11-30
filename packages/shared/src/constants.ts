export const PRODUCT_NAME = 'ENERGIA WORLD';
export const COMPANY_NAME = 'Construtora Energia';
export const PRODUCT_VERSION = '1.0.0';

export const CREDITS = {
  idealizacao: 'Thiago Meireles',
  desenvolvimento: 'Thiago Meireles',
  empresa: COMPANY_NAME,
  ano: 2026,
} as const;

/** Selo obrigatório em todo conteúdo técnico ainda não homologado pela empresa. */
export const DEMO_CONTENT_SEAL = '[CONTEÚDO DEMONSTRATIVO FICTÍCIO — AGUARDANDO DOCUMENTO OFICIAL APROVADO]';

export const SAFETY_DISCLAIMER =
  'O ENERGIA WORLD é uma ferramenta complementar de aprendizagem. Não substitui normas, procedimentos oficiais, ' +
  'treinamentos formais, avaliação prática, qualificação ou autorização profissional. Pontuação, níveis e trilhas ' +
  'representam desempenho educacional dentro do jogo, nunca autorização operacional.';

export const BRAND = {
  primary: '#F2B705', // amarelo energia
  primaryDark: '#C98E00',
  secondary: '#0B3C5D', // azul petróleo
  secondaryDark: '#06243A',
  accent: '#2BB673', // verde segurança
  danger: '#E5484D',
  ink: '#0E1A24',
  paper: '#F4EFE6',
} as const;

export const LIMITS = {
  roomMaxClients: 24,
  privateRoomMaxClients: 12,
  chatMaxLength: 240,
  chatMessagesPerWindow: 5,
  chatWindowMs: 10_000,
  maxSpeedPxPerSec: 260,
  nicknameMax: 20,
} as const;
