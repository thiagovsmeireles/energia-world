import Phaser from 'phaser';
import { TILE_SIZE, type NpcDef } from '@energia/game-core';
import type { Direction } from '@energia/shared';
import { directionToward, directionVector } from '../core/input';
import { footRect, type CollisionMap } from '../core/collision';
import { npcFeet } from '../core/region';
import { CharacterActor } from './CharacterActor';
import { DEPTH } from './depths';
import { NameTag } from './Overlays';

export type NpcMarker = 'available' | 'none';

const WANDER_SPEED = 36;
const DIRS: Direction[] = ['up', 'down', 'left', 'right'];

/** NPC da Vila/regiões: andar ocioso (wander) dentro de um raio, nome flutuante e indicador de missão. */
export class NpcActor {
  readonly actor: CharacterActor;
  private nameTag: NameTag;
  private marker: Phaser.GameObjects.Image | null = null;
  private home: { x: number; y: number };
  private nextDecision = 0;
  private walkTarget: { x: number; y: number } | null = null;
  private frozenUntil = 0;
  private lineIndex = 0;
  private markerKind: NpcMarker;

  constructor(scene: Phaser.Scene, readonly def: NpcDef, private collision: CollisionMap) {
    const feet = npcFeet(def.tile);
    this.home = feet;
    this.actor = new CharacterActor(scene, feet.x, feet.y, `char_npc_${def.id}`, true);
    const body = this.actor.sprite.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.pushable = false;
    this.nameTag = new NameTag(scene, def.name);
    this.markerKind = def.missions.length > 0 ? 'available' : 'none';
    if (scene.textures.exists('ui_marker_quest')) {
      this.marker = scene.add.image(feet.x, feet.y - 56, 'ui_marker_quest').setOrigin(0.5, 1).setVisible(this.markerKind === 'available');
    }
    this.nextDecision = scene.time.now + 500 + Math.random() * 2500;
  }

  get x() { return this.actor.x; }
  get y() { return this.actor.y; }

  setMarker(kind: NpcMarker) {
    this.markerKind = kind;
    this.marker?.setVisible(kind === 'available');
  }

  /** Próxima fala de conversa geral (ciclo). */
  nextLine(): string {
    const lines = this.def.lines;
    const line = lines[this.lineIndex % lines.length] ?? '';
    this.lineIndex++;
    return line;
  }

  /** Para o NPC e vira para um ponto (ex.: ao conversar). */
  freeze(ms: number, towardX?: number, towardY?: number) {
    this.frozenUntil = this.actor.scene.time.now + ms;
    this.walkTarget = null;
    this.stopBody();
    if (towardX !== undefined && towardY !== undefined) {
      this.actor.face(directionToward(towardX - this.x, towardY - this.y, this.actor.dir));
    }
    this.actor.setMotion(false, this.actor.dir);
  }

  private stopBody() {
    (this.actor.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  }

  update(time: number, scene: Phaser.Scene) {
    const body = this.actor.sprite.body as Phaser.Physics.Arcade.Body;
    if (time < this.frozenUntil) {
      this.actor.setMotion(false, this.actor.dir);
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.x, dy = this.walkTarget.y - this.y;
      const dist = Math.hypot(dx, dy);
      const blocked = body.blocked.left || body.blocked.right || body.blocked.up || body.blocked.down || body.touching.none === false;
      if (dist < 2 || blocked) {
        this.walkTarget = null;
        this.stopBody();
        this.actor.setMotion(false, this.actor.dir);
        this.nextDecision = time + 1500 + Math.random() * 3500;
      } else {
        const dir = directionToward(dx, dy, this.actor.dir);
        body.setVelocity((dx / dist) * WANDER_SPEED, (dy / dist) * WANDER_SPEED);
        this.actor.setMotion(true, dir);
      }
    } else if (time >= this.nextDecision) {
      this.decide(time);
    }
    this.actor.update();
    const top = this.y - 47;
    this.nameTag.setPosition(this.x, top);
    if (this.marker?.visible) {
      this.marker.setPosition(Math.round(this.x), Math.round(top - 9 + Math.sin(time / 260) * 2));
      this.marker.setDepth(DEPTH.marker);
    }
    void scene;
  }

  private decide(time: number) {
    const radius = (this.def.wander ?? 0) * TILE_SIZE;
    if (radius <= 0 || Math.random() < 0.35) {
      // apenas olha em volta
      this.actor.face(DIRS[Math.floor(Math.random() * 4)]!);
      this.nextDecision = time + 2500 + Math.random() * 4500;
      return;
    }
    const dir = DIRS[Math.floor(Math.random() * 4)]!;
    const v = directionVector(dir);
    const steps = 1 + Math.floor(Math.random() * 3);
    const tx = this.x + v.x * steps * TILE_SIZE, ty = this.y + v.y * steps * TILE_SIZE;
    const inRadius = Math.hypot(tx - this.home.x, ty - this.home.y) <= radius;
    let clear = inRadius;
    if (clear) {
      for (let s = 1; s <= steps * 2 && clear; s++) {
        const px = this.x + (v.x * s * TILE_SIZE) / 2, py = this.y + (v.y * s * TILE_SIZE) / 2;
        if (this.collision.isBlocked(footRect(px, py))) clear = false;
      }
    }
    if (!clear) {
      this.actor.face(dir);
      this.nextDecision = time + 800 + Math.random() * 1500;
      return;
    }
    this.walkTarget = { x: tx, y: ty };
    this.actor.face(dir);
  }

  destroy() {
    this.actor.destroy();
    this.nameTag.destroy();
    this.marker?.destroy();
  }
}
