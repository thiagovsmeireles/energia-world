import type { CharacterAppearance, CharacterGender } from '@energia/shared';
import { LIMITS } from '@energia/shared';

export const PALETTES = {
  genders: [
    { id: 'masculino' as CharacterGender, label: 'Masculino' },
    { id: 'feminino' as CharacterGender, label: 'Feminino' },
  ],
  skin: ['#f5d0b0', '#e8b48f', '#c98d63', '#9c6544', '#6b4330'],
  hair: ['Curto', 'Raspado', 'Médio', 'Preso', 'Cacheado', 'Longo', 'Coque'],
  hairColor: ['#2b1d14', '#5a3a22', '#a8742f', '#1a1a1a', '#8a8a8a'],
  helmet: ['#ffffff', '#F2B705', '#2B7BD6', '#2BB673', '#E8772E'],
  helmetNames: ['Branco', 'Amarelo', 'Azul', 'Verde', 'Laranja'],
  uniform: ['#0B3C5D', '#3d4a57', '#E8772E', '#2a6f4f', '#eef4f6'],
  uniformNames: ['Azul Energia', 'Cinza Supervisão', 'Laranja Alta Visibilidade', 'Verde Segurança', 'Jaleco Médico'],
  boots: ['#2b2420', '#4a3426'],
  bootsNames: ['Preto', 'Marrom'],
  tools: ['prancheta', 'radio', 'lanterna'],
  badges: ['#F2B705', '#2BB673', '#2B7BD6', '#E5484D', '#9b59b6'],
};

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  gender: 'masculino',
  skin: 1, hair: 0, hairColor: 0, helmet: 1, uniform: 0, boots: 0, teamBadge: '#F2B705',
  ppe: { helmet: true, gloves: true, glasses: false, boots: true },
  tool: 'prancheta',
};

const clampIdx = (v: unknown, len: number, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < len ? (v as number) : d);

/**
 * Normaliza a aparência. Regra de segurança: capacete e calçado de segurança
 * são SEMPRE obrigatórios — a personalização altera apenas cores/estilos.
 */
export function sanitizeAppearance(a: Partial<CharacterAppearance> | undefined): CharacterAppearance {
  const x = a ?? {};
  return {
    gender: x.gender === 'feminino' ? 'feminino' : 'masculino',
    skin: clampIdx(x.skin, PALETTES.skin.length, DEFAULT_APPEARANCE.skin),
    hair: clampIdx(x.hair, PALETTES.hair.length, DEFAULT_APPEARANCE.hair),
    hairColor: clampIdx(x.hairColor, PALETTES.hairColor.length, DEFAULT_APPEARANCE.hairColor),
    helmet: clampIdx(x.helmet, PALETTES.helmet.length, DEFAULT_APPEARANCE.helmet),
    uniform: clampIdx(x.uniform, PALETTES.uniform.length, DEFAULT_APPEARANCE.uniform),
    boots: clampIdx(x.boots, PALETTES.boots.length, DEFAULT_APPEARANCE.boots),
    teamBadge: typeof x.teamBadge === 'string' && /^#[0-9a-fA-F]{6}$/.test(x.teamBadge) ? x.teamBadge : DEFAULT_APPEARANCE.teamBadge,
    ppe: { helmet: true, boots: true, gloves: x.ppe?.gloves ?? true, glasses: x.ppe?.glasses ?? false },
    tool: PALETTES.tools.includes(x.tool as string) ? (x.tool as string) : DEFAULT_APPEARANCE.tool,
  };
}

export function validateNickname(n: string): string | null {
  const t = (n ?? '').trim();
  if (t.length < 2) return 'O apelido precisa ter ao menos 2 caracteres.';
  if (t.length > LIMITS.nicknameMax) return `O apelido pode ter no máximo ${LIMITS.nicknameMax} caracteres.`;
  if (!/^[\p{L}\p{N} _.-]+$/u.test(t)) return 'Use apenas letras, números, espaço, ponto, hífen e sublinhado.';
  return null;
}
