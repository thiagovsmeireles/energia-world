import Phaser from 'phaser';
import { gameEvents } from '../core/events';
import { gameApi } from '../core/gameApi';
import { findSpawn } from '../core/region';
import { session } from '../core/session';
import { SANDBOX_AVAILABLE } from '../core/config';
import { mountTitleLayer, type TitleLayer } from '../ui/titleLayer';
import { Lighting } from '../world/Lighting';
import { createRegionView } from '../world/RegionView';
import { loadRegionData, zoomFor } from './WorldScene';

/**
 * Tela inicial: a Vila Energia ao entardecer, em panorâmica lenta, com a identidade da marca em DOM.
 * O menu funcional (login etc.) é da ETAPA 2 e entra no slot da camada (ver ui/titleLayer.ts).
 */
export class TitleScene extends Phaser.Scene {
  private layer: TitleLayer | null = null;
  private lighting!: Lighting;
  private t = 0;
  private path: { x: number; y: number }[] = [];

  constructor() {
    super('title');
  }

  create() {
    const region = loadRegionData(this, 'vila');
    const view = createRegionView(this, region);
    const clock = { time: 0.8, timeFrozen: true };
    this.lighting = new Lighting(this, 'dia', view.lamps, clock);
    const cam = this.cameras.main;
    cam.setZoom(zoomFor(this.scale.height));
    cam.setBounds(0, 0, region.widthPx, region.heightPx);
    const a = findSpawn(region, 'default');
    this.path = [{ x: a.x + 200, y: a.y - 120 }, { x: 700, y: 520 }, { x: 1100, y: 560 }, { x: 1500, y: 360 }];
    cam.centerOn(this.path[0]!.x, this.path[0]!.y);
    this.scale.on('resize', this.onResize, this);

    const root = document.getElementById('ui-root') ?? document.body;
    this.layer = mountTitleLayer(root, SANDBOX_AVAILABLE ? { devSandbox: () => gameApi.startWorld({ region: session.region }) } : {});
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.onResize, this);
      this.layer?.destroy();
      this.layer = null;
    });
    gameEvents.emit('scene:changed', { scene: 'title' });
    gameEvents.emit('game:ready', { mode: 'title' });
  }

  private onResize = (size: Phaser.Structs.Size) => {
    this.cameras.main.setZoom(zoomFor(size.height));
    this.lighting.layout(size.width, size.height, this.cameras.main.zoom);
  };

  update(_t: number, delta: number) {
    this.t += delta / 1000 / 14;
    const n = this.path.length;
    const i = Math.floor(this.t) % n, f = this.t - Math.floor(this.t);
    const p0 = this.path[i]!, p1 = this.path[(i + 1) % n]!;
    const s = f * f * (3 - 2 * f);
    this.cameras.main.centerOn(p0.x + (p1.x - p0.x) * s, p0.y + (p1.y - p0.y) * s);
    this.lighting.update(delta);
  }
}
