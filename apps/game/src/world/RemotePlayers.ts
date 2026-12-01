import Phaser from 'phaser';
import type { CharacterAppearance, Direction } from '@energia/shared';
import { sanitizeAppearance } from '@energia/game-core';
import { registerCharacter } from '../art/phaserTextures';
import { CharacterActor, type OneShot } from './CharacterActor';
import { Bubble, NameTag } from './Overlays';

export interface RemotePlayerInit {
  id: string;
  nickname: string;
  appearance: CharacterAppearance;
  x: number;
  y: number;
  dir?: Direction;
}

interface Remote {
  actor: CharacterActor;
  tag: NameTag;
  bubble: Bubble;
  tx: number;
  ty: number;
  moving: boolean;
  nickname: string;
  appearanceKey: string;
}

/**
 * Jogadores remotos (API para o cliente multiplayer da etapa 2): criar, mover (com interpolação),
 * falar, animar, trocar aparência e remover. Não há física: a posição vem do servidor.
 */
export class RemotePlayers {
  private map = new Map<string, Remote>();

  constructor(private scene: Phaser.Scene) {}

  private textureFor(id: string, appearance: CharacterAppearance): string {
    const key = `char_remote:${id}:${JSON.stringify(sanitizeAppearance(appearance))}`;
    if (!this.scene.textures.exists(key)) registerCharacter(this.scene, key, sanitizeAppearance(appearance));
    return key;
  }

  add(init: RemotePlayerInit) {
    this.remove(init.id);
    const key = this.textureFor(init.id, init.appearance);
    const actor = new CharacterActor(this.scene, init.x, init.y, key, false);
    actor.face(init.dir ?? 'down');
    this.map.set(init.id, { actor, tag: new NameTag(this.scene, init.nickname, 0xffffff, 0x2bb673), bubble: new Bubble(this.scene), tx: init.x, ty: init.y, moving: false, nickname: init.nickname, appearanceKey: key });
  }

  /** Alvo de movimento recebido do servidor; o sprite interpola até ele. */
  move(id: string, x: number, y: number, dir: Direction, moving: boolean) {
    const r = this.map.get(id);
    if (!r) return;
    r.tx = x; r.ty = y; r.moving = moving;
    r.actor.face(dir);
  }

  setAppearance(id: string, appearance: CharacterAppearance) {
    const r = this.map.get(id);
    if (!r) return;
    const key = this.textureFor(id, appearance);
    if (key !== r.appearanceKey) { r.actor.setTexture(key); r.appearanceKey = key; }
  }

  say(id: string, text: string, ms = 4000) {
    const r = this.map.get(id);
    if (r) r.bubble.show(text, r.actor.x, r.actor.y - 58, ms);
  }

  play(id: string, anim: OneShot, ms = 0) {
    this.map.get(id)?.actor.playOneShot(anim, ms);
  }

  remove(id: string) {
    const r = this.map.get(id);
    if (!r) return;
    r.actor.destroy(); r.tag.destroy(); r.bubble.hide();
    this.map.delete(id);
  }

  clear() {
    for (const id of [...this.map.keys()]) this.remove(id);
  }

  list() {
    return [...this.map.entries()].map(([id, r]) => ({ id, nickname: r.nickname, x: r.actor.x, y: r.actor.y }));
  }

  update(delta: number) {
    const k = 1 - Math.exp(-delta / 90);
    for (const r of this.map.values()) {
      const sp = r.actor.sprite;
      const dx = r.tx - sp.x, dy = r.ty - sp.y;
      if (Math.hypot(dx, dy) > 160) sp.setPosition(r.tx, r.ty); // teleporte/correção
      else sp.setPosition(sp.x + dx * k, sp.y + dy * k);
      const moving = r.moving || Math.hypot(dx, dy) > 1.5;
      r.actor.setMotion(moving, r.actor.dir);
      r.actor.update();
      r.tag.setPosition(sp.x, sp.y - 47);
      r.bubble.move(sp.x, sp.y - 58);
    }
  }

  destroy() {
    this.clear();
  }
}
