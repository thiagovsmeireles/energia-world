import Phaser from 'phaser';
import type { Direction } from '@energia/shared';
import { CHAR_FEET_Y, CHAR_H, CHAR_W, charAnimKey, type CharAnim } from '../art/character/layout';
import { FOOT_H, FOOT_W } from '../core/collision';

export type OneShot = Exclude<CharAnim, 'idle' | 'walk'>;

/** Personagem animado (sprite 32x48 com pés em CHAR_FEET_Y). Base de jogador, NPCs e jogadores remotos. */
export class CharacterActor {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  dir: Direction = 'down';
  moving = false;
  private oneShot: OneShot | null = null;
  private oneShotUntil = 0;
  private lastKey = '';

  constructor(readonly scene: Phaser.Scene, x: number, y: number, public textureKey: string, physics: boolean) {
    if (physics) {
      this.sprite = scene.physics.add.sprite(x, y, textureKey, 0);
      const body = this.sprite.body as Phaser.Physics.Arcade.Body;
      body.setSize(FOOT_W, FOOT_H);
      body.setOffset((CHAR_W - FOOT_W) / 2, CHAR_FEET_Y - FOOT_H);
    } else {
      // sprite sem corpo físico (jogadores remotos); mantém o mesmo tipo para simplificar os chamadores
      this.sprite = new Phaser.Physics.Arcade.Sprite(scene, x, y, textureKey, 0);
      scene.add.existing(this.sprite);
    }
    this.sprite.setOrigin(0.5, CHAR_FEET_Y / CHAR_H);
    this.refresh(true);
  }

  get x() { return this.sprite.x; }
  get y() { return this.sprite.y; }

  setTexture(key: string) {
    this.textureKey = key;
    this.lastKey = '';
    this.refresh(true);
  }

  face(dir: Direction) {
    this.dir = dir;
  }

  /** Atualiza movimento (a animação segue a menos que uma animação pontual esteja tocando). */
  setMotion(moving: boolean, dir: Direction) {
    this.moving = moving;
    this.dir = dir;
  }

  /** Toca uma animação pontual (interação, uso, comemoração, alerta). `ms` limita as repetições (uso). */
  playOneShot(anim: OneShot, ms = 0) {
    this.oneShot = anim;
    this.oneShotUntil = ms > 0 ? this.scene.time.now + ms : 0;
    this.lastKey = '';
    this.refresh(true);
    this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (this.oneShot === anim && this.oneShotUntil === 0) { this.oneShot = null; this.refresh(true); }
    });
  }

  stopOneShot() {
    this.oneShot = null;
    this.oneShotUntil = 0;
    this.refresh(true);
  }

  isBusy(): boolean {
    return this.oneShot !== null;
  }

  currentAnim(): CharAnim {
    return this.oneShot ?? (this.moving ? 'walk' : 'idle');
  }

  /** Chame a cada quadro: encerra animações temporizadas e escolhe a animação/direção atuais. */
  update() {
    if (this.oneShot && this.oneShotUntil > 0 && this.scene.time.now >= this.oneShotUntil) this.oneShot = null;
    this.refresh(false);
    this.sprite.setDepth(this.sprite.y);
  }

  private refresh(force: boolean) {
    const anim = this.currentAnim();
    const key = charAnimKey(this.textureKey, anim, this.dir);
    if (!force && key === this.lastKey) return;
    if (!this.scene.anims.exists(key)) return;
    this.lastKey = key;
    this.sprite.anims.play(key, false);
  }

  destroy() {
    this.sprite.destroy();
  }
}
