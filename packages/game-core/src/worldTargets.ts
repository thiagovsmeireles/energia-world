import type { WorldActionKind } from '@energia/missions';
import { SEED_DOCS, STRUCTURES } from '@energia/knowledge';
import { buildAllMaps } from './regions';
import { NPCS } from './npcs';

/**
 * Alvos que EXISTEM no mundo e na biblioteca, por tipo de ação de missão. Usado pelos testes
 * (nenhuma missão pode apontar para um alvo inexistente) e pelo editor/validação com avisos.
 */
export function getWorldTargets(): Record<WorldActionKind, Set<string>> {
  const out: Record<WorldActionKind, Set<string>> = {
    talk: new Set(NPCS.map((n) => n.id)),
    visit: new Set(),
    inspect: new Set(),
    interact: new Set(),
    read: new Set(SEED_DOCS.filter((d) => d.status === 'PUBLICADO').map((d) => d.id)),
  };
  for (const map of Object.values(buildAllMaps())) {
    for (const layer of map.layers) {
      if (layer.type !== 'objectgroup') continue;
      for (const o of layer.objects) {
        const action = o.properties.find((p) => p.name === 'action')?.value;
        if (o.type === 'poi' || o.type === 'building') out.visit.add(o.name);
        if (o.type === 'interact') {
          out.interact.add(o.name);
          if (action === 'info' || action === 'projeto' || action === 'diagrama' || action === 'painel') out.inspect.add(o.name);
        }
        if (o.type === 'structure') out.inspect.add(o.name);
      }
    }
  }
  for (const s of STRUCTURES) {
    out.inspect.add(s.id);
    for (const c of s.components) out.inspect.add(c.id);
  }
  return out;
}
