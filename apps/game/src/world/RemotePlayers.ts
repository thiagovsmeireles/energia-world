import Phaser from 'phaser';
import { getVehicle, sanitizeAppearance } from '@energia/game-core';
import type { CharacterAppearance, Direction } from '@energia/shared';
import { addRasterTexture, registerCharacter } from '../art/phaserTextures';
import { generateVehicleTopDown } from '../art/vehicles';
import { CharacterActor, type OneShot } from './CharacterActor';
import { Bubble, NameTag } from './Overlays';

export interface RemoteVehicleState {
  id: string;
  angle: number;
  role: 'driver' | 'passenger';
  seat: number;
  driverId?: string;
}

export interface RemotePlayerInit {
  id: string;
  nickname: string;
  appearance: CharacterAppearance;
  x: number;
  y: number;
  dir?: Direction;
  vehicle?: RemoteVehicleState | null;
}

export interface RideableRemoteVehicle {
  driverId: string;
  driverName: string;
  vehicleId: string;
  vehicleName: string;
  x: number;
  y: number;
  angle: number;
  occupiedSeats: number;
  maxPassengers: number;
}

interface Remote {
  actor: CharacterActor;
  vehSprite: Phaser.GameObjects.Image | null;
  tag: NameTag;
  bubble: Bubble;
  tx: number;
  ty: number;
  tAngle: number;
  moving: boolean;
  lastMoveAt: number;
  nickname: string;
  appearanceKey: string;
  vehicle: RemoteVehicleState | null;
}

function directionAngle(dir: Direction): number {
  switch (dir) {
    case 'right': return 0;
    case 'down': return Math.PI / 2;
    case 'left': return Math.PI;
    case 'up': return -Math.PI / 2;
  }
}

/**
 * Jogadores remotos: renderiza avatar a pé OU veículo 360° quando o colega está dirigindo,
 * oculta passageiro dentro do caminhão do motorista e expõe vagas de carona online.
 */
export class RemotePlayers {
  private map = new Map<string, Remote>();

  constructor(private scene: Phaser.Scene) {}

  private textureFor(id: string, appearance: CharacterAppearance): string {
    const key = `char_remote:${id}:${JSON.stringify(sanitizeAppearance(appearance))}`;
    if (!this.scene.textures.exists(key)) registerCharacter(this.scene, key, sanitizeAppearance(appearance));
    return key;
  }

  private vehicleTextureFor(vehicleId: string): string | null {
    const spec = getVehicle(vehicleId);
    if (!spec) return null;
    const key = `veh_top_${vehicleId}`;
    if (!this.scene.textures.exists(key)) {
      addRasterTexture(this.scene, key, generateVehicleTopDown(spec));
    }
    return this.scene.textures.exists(key) ? key : null;
  }

  private applyVehicleVisual(r: Remote) {
    const v = r.vehicle;
    if (v && v.role === 'driver') {
      const texKey = this.vehicleTextureFor(v.id);
      r.actor.sprite.setVisible(false);
      if (texKey) {
        if (!r.vehSprite) {
          r.vehSprite = this.scene.add.image(r.actor.sprite.x, r.actor.sprite.y, texKey).setOrigin(0.5, 0.5);
        } else if (r.vehSprite.texture.key !== texKey) {
          r.vehSprite.setTexture(texKey);
        }
        r.vehSprite.setVisible(true);
        r.vehSprite.setRotation(r.tAngle);
      }
      r.tag.setVisible(true);
    } else if (v && v.role === 'passenger') {
      r.actor.sprite.setVisible(false);
      r.vehSprite?.setVisible(false);
      r.tag.setVisible(false);
    } else {
      r.actor.sprite.setVisible(true);
      r.vehSprite?.setVisible(false);
      r.tag.setVisible(true);
    }
  }

  add(init: RemotePlayerInit) {
    this.remove(init.id);
    const key = this.textureFor(init.id, init.appearance);
    const actor = new CharacterActor(this.scene, init.x, init.y, key, false);
    actor.face(init.dir ?? 'down');
    const veh = init.vehicle ?? null;
    const r: Remote = {
      actor,
      vehSprite: null,
      tag: new NameTag(this.scene, init.nickname, 0xffffff, 0x2bb673),
      bubble: new Bubble(this.scene),
      tx: init.x,
      ty: init.y,
      tAngle: veh ? veh.angle : directionAngle(init.dir ?? 'down'),
      moving: false,
      lastMoveAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      nickname: init.nickname,
      appearanceKey: key,
      vehicle: veh,
    };
    this.map.set(init.id, r);
    this.applyVehicleVisual(r);
  }

  /** Alvo de movimento recebido do servidor; o sprite interpola até ele. */
  move(id: string, x: number, y: number, dir: Direction, moving: boolean, vehicle?: RemoteVehicleState | null) {
    const r = this.map.get(id);
    if (!r) return;
    r.tx = x;
    r.ty = y;
    r.moving = moving;
    r.lastMoveAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    r.actor.face(dir);
    if (vehicle !== undefined) {
      const prevRole = r.vehicle?.role;
      const prevVid = r.vehicle?.id;
      r.vehicle = vehicle;
      if (vehicle) r.tAngle = vehicle.angle;
      if (prevRole !== vehicle?.role || prevVid !== vehicle?.id) {
        this.applyVehicleVisual(r);
      }
    }
  }

  setAppearance(id: string, appearance: CharacterAppearance) {
    const r = this.map.get(id);
    if (!r) return;
    const key = this.textureFor(id, appearance);
    if (key !== r.appearanceKey) {
      r.actor.setTexture(key);
      r.appearanceKey = key;
    }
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
    r.actor.destroy();
    r.vehSprite?.destroy();
    r.tag.destroy();
    r.bubble.hide();
    this.map.delete(id);
  }

  clear() {
    for (const id of [...this.map.keys()]) this.remove(id);
  }

  list() {
    return [...this.map.entries()].map(([id, r]) => ({ id, nickname: r.nickname, x: r.actor.x, y: r.actor.y }));
  }

  /** Lista veículos dirigidos por colegas remotos na região para oferecer carona (até 2 passageiros). */
  rideableVehicles(): RideableRemoteVehicle[] {
    const passengersByDriver = new Map<string, number>();
    for (const r of this.map.values()) {
      if (r.vehicle?.role === 'passenger' && r.vehicle.driverId) {
        passengersByDriver.set(r.vehicle.driverId, (passengersByDriver.get(r.vehicle.driverId) ?? 0) + 1);
      }
    }
    const out: RideableRemoteVehicle[] = [];
    for (const [id, r] of this.map.entries()) {
      if (r.vehicle?.role !== 'driver') continue;
      const spec = getVehicle(r.vehicle.id);
      if (!spec || spec.maxPassengers <= 0) continue;
      const occupied = passengersByDriver.get(id) ?? 0;
      out.push({
        driverId: id,
        driverName: r.nickname,
        vehicleId: spec.id,
        vehicleName: spec.name,
        x: r.actor.sprite.x,
        y: r.actor.sprite.y,
        angle: r.tAngle,
        occupiedSeats: occupied,
        maxPassengers: spec.maxPassengers,
      });
    }
    return out;
  }

  driverPosition(driverId: string): { x: number; y: number; angle: number; active: boolean } | null {
    const r = this.map.get(driverId);
    if (!r || r.vehicle?.role !== 'driver') return null;
    return { x: r.actor.sprite.x, y: r.actor.sprite.y, angle: r.tAngle, active: true };
  }

  update(delta: number) {
    const k = 1 - Math.exp(-delta / 90);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const r of this.map.values()) {
      const sp = r.actor.sprite;
      const dx = r.tx - sp.x;
      const dy = r.ty - sp.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 160) sp.setPosition(r.tx, r.ty);
      else sp.setPosition(sp.x + dx * k, sp.y + dy * k);
      if (dist < 1.5 && now - r.lastMoveAt > 350) r.moving = false;
      const moving = r.moving || dist > 1.5;

      if (r.vehicle?.role === 'driver' && r.vehSprite) {
        r.vehSprite.setPosition(sp.x, sp.y);
        r.vehSprite.setRotation(r.tAngle);
        r.vehSprite.setDepth(sp.y + 14);
        r.tag.setPosition(sp.x, sp.y - 42);
      } else {
        r.actor.setMotion(moving, r.actor.dir);
        r.actor.update();
        r.tag.setPosition(sp.x, sp.y - 47);
      }
      r.bubble.move(sp.x, sp.y - 58);
    }
  }

  destroy() {
    this.clear();
  }
}
