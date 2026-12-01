import Phaser from 'phaser';
import { DEPTH } from './depths';

/** Chuva com partículas (Campo Operacional): gotas inclinadas cobrindo a área visível + respingos. */
export class Rain {
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private splashTimer: Phaser.Time.TimerEvent | null = null;
  private nextLightning: number;

  constructor(private scene: Phaser.Scene, private onLightning: () => void) {
    this.nextLightning = scene.time.now + 12000 + Math.random() * 20000;
    if (!scene.textures.exists('fx_rain')) return;
    const view = scene.cameras.main.worldView;
    this.emitter = scene.add.particles(view.x, view.y - 30, 'fx_rain', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, view.width + 160, view.height + 20), quantity: 1 } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      lifespan: { min: 380, max: 520 },
      speedY: { min: 520, max: 640 },
      speedX: { min: -110, max: -80 },
      rotate: 10,
      scale: { min: 0.8, max: 1.2 },
      alpha: { min: 0.35, max: 0.7 },
      frequency: 8,
      quantity: 2,
    }).setDepth(DEPTH.rain);
    this.splashTimer = scene.time.addEvent({ delay: 70, loop: true, callback: () => this.splash() });
  }

  private splash() {
    if (!this.scene.textures.exists('fx_splash')) return;
    const v = this.scene.cameras.main.worldView;
    const x = v.x + Math.random() * v.width, y = v.y + Math.random() * v.height;
    const s = this.scene.add.image(x, y, 'fx_splash').setDepth(DEPTH.rain).setAlpha(0.8).setScale(0.6);
    this.scene.tweens.add({ targets: s, scale: 1.2, alpha: 0, duration: 260, onComplete: () => s.destroy() });
  }

  update() {
    const v = this.scene.cameras.main.worldView;
    if (this.emitter) {
      this.emitter.setPosition(v.x - 40, v.y - 30);
      const zone = (this.emitter.emitZones[0] as Phaser.GameObjects.Particles.Zones.RandomZone | undefined);
      const src = zone?.source as Phaser.Geom.Rectangle | undefined;
      if (src) { src.width = v.width + 160; src.height = v.height + 20; }
    }
    if (this.scene.time.now > this.nextLightning) {
      this.onLightning();
      this.nextLightning = this.scene.time.now + 15000 + Math.random() * 25000;
    }
  }

  destroy() {
    this.splashTimer?.remove(false);
    this.emitter?.destroy();
  }
}
