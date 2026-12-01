import Phaser from 'phaser';
import { NPCS } from '@energia/game-core';
import { buildManifest } from '../art/manifest';
import { ensureCharacterAnims, hasAsset, assetUrl, queueOverrides, registerFont, registerSpec, FONT_KEY } from '../art/phaserTextures';
import { REGION_IDS } from '../core/region';
import { gameEvents } from '../core/events';
import { gameApi } from '../core/gameApi';
import { sandboxOptions, testHooksEnabled } from '../core/config';
import { installBootHooks } from '../core/testHooks';
import { session } from '../core/session';

/**
 * Carrega substituições de assets/** (PNG/JSON), gera as texturas procedurais restantes (em fatias,
 * para a barra de progresso animar) e segue para o título — ou direto ao mundo no sandbox de DEV.
 */
export class BootScene extends Phaser.Scene {
  private bar!: Phaser.GameObjects.Graphics;
  private label!: Phaser.GameObjects.BitmapText;
  private progress = 0;

  constructor() {
    super('boot');
  }

  init() {
    registerFont(this);
    this.cameras.main.setBackgroundColor(0x0a141c);
    if (testHooksEnabled()) installBootHooks();
    gameEvents.emit('scene:changed', { scene: 'boot' });
  }

  preload() {
    this.drawFrame();
    queueOverrides(this);
    for (const id of REGION_IDS) {
      const file = `maps/${id}.json`;
      if (hasAsset(file)) this.load.json(`mapfile:${id}`, assetUrl(file));
    }
    this.load.on('progress', (p: number) => this.setProgress(p * 0.25));
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn(`Falha ao carregar a substituição "${f.key}"; usando a arte procedural.`));
  }

  async create() {
    const specs = buildManifest().filter((s) => !this.textures.exists(s.key));
    let last = performance.now();
    for (let i = 0; i < specs.length; i++) {
      registerSpec(this, specs[i]!);
      if (performance.now() - last > 14) {
        this.setProgress(0.25 + 0.7 * ((i + 1) / specs.length));
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        last = performance.now();
      }
    }
    for (const key of ['char_player', ...NPCS.map((n) => `char_npc_${n.id}`)]) ensureCharacterAnims(this, key);
    this.setProgress(1);
    await new Promise<void>((r) => this.time.delayedCall(120, () => r()));
    this.next();
  }

  private next() {
    gameApi.attach(this.game);
    const dev = sandboxOptions();
    if (dev) {
      session.region = dev.region;
      session.spawn = dev.spawn;
      if (dev.time !== null) { session.time = dev.time; session.timeFrozen = true; }
      session.rainOverride = dev.rain;
      this.scene.start('world', { region: dev.region, spawn: dev.spawn });
    } else {
      this.scene.start('title');
    }
  }

  private drawFrame() {
    const { width, height } = this.scale;
    const cx = width / 2, cy = height / 2;
    this.add.bitmapText(cx, cy - 56, FONT_KEY, 'ENERGIA WORLD').setOrigin(0.5).setScale(4).setTint(0xf2b705);
    this.add.rectangle(cx, cy + 4, 304, 14, 0x0b3c5d).setStrokeStyle(2, 0xf2b705);
    this.bar = this.add.graphics();
    this.label = this.add.bitmapText(cx, cy + 32, FONT_KEY, 'Carregando o mundo…').setOrigin(0.5).setScale(1.5).setTint(0xcfd8de);
  }

  private setProgress(p: number) {
    this.progress = Math.max(this.progress, Math.min(1, p));
    const { width, height } = this.scale;
    this.bar.clear().fillStyle(0x2bb673, 1).fillRect(width / 2 - 150, height / 2 - 2, 300 * this.progress, 10);
    this.label.setText(this.progress >= 1 ? 'Pronto!' : 'Gerando texturas…');
  }
}
