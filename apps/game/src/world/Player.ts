import Phaser from 'phaser';
import type { CharacterAppearance, Direction } from '@energia/shared';
import { DEFAULT_APPEARANCE, sanitizeAppearance } from '@energia/game-core';
import { registerCharacter } from '../art/phaserTextures';
import { RUN_SPEED, WALK_SPEED, resolveMovement, type DirKeys } from '../core/input';
import { CharacterActor, type OneShot } from './CharacterActor';

export interface PlayerKeys {
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  run: Phaser.Input.Keyboard.Key;
}

export function readKeys(k: PlayerKeys): DirKeys & { run: boolean } {
  const any = (ks: Phaser.Input.Keyboard.Key[]) => ks.some((key) => key.isDown);
  return { up: any(k.up), down: any(k.down), left: any(k.left), right: any(k.right), run: k.run.isDown };
}

/** Jogador a pé: movimento em 4 direções (diagonal normalizada), animações e aparência. */
export class Player {
  readonly actor: CharacterActor;
  private appearanceKey = '';

  constructor(scene: Phaser.Scene, x: number, y: number, appearance: CharacterAppearance) {
    this.actor = new CharacterActor(scene, x, y, 'char_player', true);
    this.applyAppearance(appearance, scene);
  }

  get sprite() { return this.actor.sprite; }
  get body() { return this.actor.sprite.body as Phaser.Physics.Arcade.Body; }
  get x() { return this.actor.x; }
  get y() { return this.actor.y; }
  get dir(): Direction { return this.actor.dir; }
  get moving() { return this.actor.moving; }

  /** Gera (ou reutiliza) a spritesheet da aparência e passa a usá-la. EPI continua visível (sanitizado no chamador). */
  applyAppearance(appearance: CharacterAppearance, scene: Phaser.Scene) {
    const clean = JSON.stringify(sanitizeAppearance(appearance));
    // aparência padrão usa a textura do manifesto (que pode ser substituída por assets/characters/player.png)
    const key = clean === JSON.stringify(sanitizeAppearance(DEFAULT_APPEARANCE)) ? "char_player" : `char_player:${clean}`;
    if (key !== this.appearanceKey) {
      if (!scene.textures.exists(key)) registerCharacter(scene, key, appearance);
      this.appearanceKey = key;
      this.actor.setTexture(key);
    }
  }

  /** Aplica a velocidade conforme as teclas. `locked` ignora a entrada (painéis abertos, diálogo, animação). */
  drive(keys: DirKeys & { run: boolean }, locked: boolean) {
    if (locked || this.actor.isBusy()) {
      this.body.setVelocity(0, 0);
      this.actor.setMotion(false, this.actor.dir);
      return;
    }
    const m = resolveMovement(keys, keys.run ? RUN_SPEED : WALK_SPEED, this.actor.dir);
    this.body.setVelocity(m.vx, m.vy);
    this.actor.setMotion(m.moving, m.dir);
  }

  stop() {
    this.body.setVelocity(0, 0);
    this.actor.setMotion(false, this.actor.dir);
  }

  playOneShot(anim: OneShot, ms = 0) {
    this.stop();
    this.actor.playOneShot(anim, ms);
  }

  update() {
    this.actor.update();
  }

  setPosition(x: number, y: number) {
    this.body.reset(x, y);
  }

  destroy() {
    this.actor.destroy();
  }
}
