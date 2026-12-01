import { VEHICLES } from '@energia/game-core';
import { DECOR_SPRITES, ITEM_ICONS, generateDecor, generateItemIcon } from './decor';
import { VEH_FRAME, generateVehicleSheet } from './vehicles';
import { generateGlow, generateQuestMarker, generateRainDrop, generateSplash, generateVignette } from './fx';
import type { TextureSpec } from './manifest';

/** Texturas adicionais (efeitos/marcadores; veículos, decoração e ícones são acrescentados na fase P1). */
export function EXTRA_TEXTURES(): TextureSpec[] {
  const vehicles: TextureSpec[] = VEHICLES.map((v) => ({ key: `veh_${v.id}`, file: `vehicles/${v.id}.png`, group: "vehicle" as const, frame: { w: VEH_FRAME, h: VEH_FRAME }, generate: () => generateVehicleSheet(v) }));
  const decor: TextureSpec[] = DECOR_SPRITES.map((n) => ({ key: `dc_${n}`, file: `objects/decor/${n}.png`, group: "decor" as const, generate: () => generateDecor(n) }));
  const items: TextureSpec[] = ITEM_ICONS.map((k) => ({ key: k, file: `objects/items/${k.slice(3)}.png`, group: "item" as const, generate: () => generateItemIcon(k) }));
  return [
    ...vehicles,
    ...decor,
    ...items,
    { key: 'fx_glow', file: 'objects/fx/glow.png', group: 'ui', generate: () => generateGlow() },
    { key: 'fx_rain', file: 'objects/fx/rain.png', group: 'ui', generate: generateRainDrop },
    { key: 'fx_splash', file: 'objects/fx/splash.png', group: 'ui', generate: generateSplash },
    { key: 'fx_vignette', file: 'objects/fx/vignette.png', group: 'ui', generate: () => generateVignette() },
    { key: 'ui_marker_quest', file: 'objects/fx/marker_quest.png', group: 'ui', generate: generateQuestMarker },
  ];
}
