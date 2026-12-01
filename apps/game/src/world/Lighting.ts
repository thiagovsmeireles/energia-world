import Phaser from 'phaser';
import type { RegionMeta } from '@energia/game-core';
import { DAY_LENGTH_MS, ambientFor, ambientToHex, wrapTime } from '../core/daycycle';
import { DEPTH } from './depths';
import type { LampSpot } from './RegionView';

/**
 * Iluminação: sobreposição multiplicativa com a cor ambiente (ciclo dia/entardecer/noite + clima da
 * região), vinheta e brilhos aditivos nas lâmpadas/refletores. Os objetos usam scrollFactor 0 e são
 * dimensionados para a tela considerando o zoom da câmera.
 */
export class Lighting {
  private overlay: Phaser.GameObjects.Rectangle;
  private vignette: Phaser.GameObjects.Image | null = null;
  private glows: { img: Phaser.GameObjects.Image; spot: LampSpot; phase: number }[] = [];
  private flash = 0;

  constructor(private scene: Phaser.Scene, private kind: RegionMeta['ambient'], lamps: LampSpot[], private state: { time: number; timeFrozen: boolean }) {
    this.overlay = scene.add.rectangle(0, 0, 10, 10, 0xffffff, 1).setScrollFactor(0).setDepth(DEPTH.lightOverlay).setBlendMode(Phaser.BlendModes.MULTIPLY);
    if (scene.textures.exists('fx_vignette')) {
      this.vignette = scene.add.image(0, 0, 'fx_vignette').setScrollFactor(0).setDepth(DEPTH.vignette);
    }
    if (scene.textures.exists('fx_glow')) {
      for (const spot of lamps) {
        const img = scene.add.image(spot.x, spot.y, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.glow).setAlpha(0);
        img.setScale((spot.radius * 2) / 96);
        this.glows.push({ img, spot, phase: Math.random() * 6 });
      }
    }
    this.layout(scene.scale.width, scene.scale.height, scene.cameras.main.zoom);
    this.update(0);
  }

  /** Reposiciona os elementos de tela cheia (chamar ao redimensionar / mudar o zoom). */
  layout(width: number, height: number, zoom: number) {
    const w = width / zoom + 8, h = height / zoom + 8;
    this.overlay.setPosition(width / 2, height / 2).setSize(w, h);
    this.vignette?.setPosition(width / 2, height / 2).setDisplaySize(w, h);
  }

  /** Clarão de relâmpago (chuva). */
  lightning() {
    this.flash = 1;
  }

  update(delta: number) {
    if (!this.state.timeFrozen) this.state.time = wrapTime(this.state.time + delta / DAY_LENGTH_MS);
    const a = ambientFor(this.kind, this.state.time);
    this.flash = Math.max(0, this.flash - delta / 260);
    const lift = this.flash * 0.55;
    const hex = ambientToHex({ r: Math.min(1, a.r + lift), g: Math.min(1, a.g + lift), b: Math.min(1, a.b + lift), lamps: a.lamps });
    this.overlay.setFillStyle(hex, 1);
    const t = this.scene.time.now / 1000;
    for (const g of this.glows) {
      const flicker = g.spot.kind === 'refletor' ? 0.92 + Math.sin(t * 7 + g.phase) * 0.04 + (Math.random() < 0.01 ? -0.3 : 0) : 1;
      g.img.setAlpha(Math.max(0, Math.min(1, a.lamps * 0.85 * flicker)));
      g.img.setVisible(a.lamps > 0.02);
    }
  }
}
