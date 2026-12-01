import type { CharacterAppearance, RegionId } from '@energia/shared';
import type { NpcDef } from '@energia/game-core';

/** Cor do distintivo por região do NPC (identidade visual do ambiente em que atua). */
const BADGE_BY_REGION: Record<RegionId, string> = {
  vila: '#F2B705',
  rede: '#2B7BD6',
  campo: '#E8772E',
  subestacao: '#9b59b6',
  cidade: '#2BB673',
};

const TOOL_BY_ROLE: Record<string, string> = {
  instrutor: 'prancheta',
  almoxarife: 'prancheta',
  tst: 'prancheta',
  supervisor: 'radio',
  motorista: 'radio',
  eletricista_exp: 'lanterna',
  encarregado: 'radio',
  aprendiz: 'lanterna',
  engenheiro: 'prancheta',
  bel: 'prancheta',
};

/** Aparência completa de um NPC (as definições do game-core trazem apenas pele/cabelo/cores). */
export function npcAppearance(n: NpcDef): CharacterAppearance {
  return {
    ...n.appearance,
    teamBadge: n.id === 'bel' ? '#2BB673' : BADGE_BY_REGION[n.region],
    ppe: { helmet: true, boots: true, gloves: true, glasses: n.id === 'tst' || n.id === 'engenheiro' || n.id === 'bel' },
    tool: TOOL_BY_ROLE[n.id] ?? 'prancheta',
  };
}
