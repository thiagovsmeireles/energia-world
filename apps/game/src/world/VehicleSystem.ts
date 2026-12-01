import Phaser from 'phaser';
import { TILE_SIZE, VEHICLES, getVehicle, type VehicleSpec } from '@energia/game-core';
import type { Direction } from '@energia/shared';
import { addRasterTexture } from '../art/phaserTextures';
import {
  VEH_FRAME,
  generateVehicleTopDown,
  vehicleEffectAnchors,
  vehicleTopBodySize,
} from '../art/vehicles';
import { audio } from '../audio/AudioService';
import { footRect, type CollisionMap } from '../core/collision';
import { gameEvents } from '../core/events';
import type { DirKeys } from '../core/input';
import type { Candidate } from '../core/interaction';
import { propsOf, type RegionData } from '../core/region';
import {
  cardinalDirection,
  createVehiclePhysics,
  resolveVehicleCollision,
  stepRealisticVehicle,
  surfaceForTile,
  type VehiclePhysicsState,
} from '../core/vehiclePhysics';
import { DEPTH } from './depths';
import type { Player } from './Player';
import { VehicleHud } from './VehicleHud';

interface VehicleActor {
  id: string;
  spec: VehicleSpec;
  sprite: Phaser.Physics.Arcade.Sprite;
  phys: VehiclePhysicsState;
}

interface TrackMark {
  x: number;
  y: number;
  r: number;
  color: number;
  alpha: number;
}

export interface VehicleTelemetry {
  id: string;
  kmh: number;
  gear: VehiclePhysicsState['gear'];
  angle: number;
  reversing: boolean;
  braking: boolean;
  slip: number;
  surface: string;
}

const MAX_MARKS = 80;

/**
 * Frota de veículos dirigíveis com física 2D realista:
 * volante progressivo 360°, inércia vetorial, marcha ré, freio de mão,
 * atrito por superfície/chuva, marcas de pneu/poeira, faróis/giroflex e HUD.
 */
export class VehicleSystem {
  private list: VehicleActor[] = [];
  private active: VehicleActor | null = null;
  private player: Player | null = null;
  private marksGfx: Phaser.GameObjects.Graphics;
  private lightsGfx: Phaser.GameObjects.Graphics;
  private marks: TrackMark[] = [];
  private markTimer = 0;
  private hud: VehicleHud | null = null;

  constructor(
    private scene: Phaser.Scene,
    private region: RegionData,
    private collision: CollisionMap,
    private solids: Phaser.Physics.Arcade.StaticGroup,
  ) {
    this.marksGfx = scene.add.graphics().setDepth(DEPTH.ground + 15);
    this.lightsGfx = scene.add.graphics().setDepth(DEPTH.nameTag - 20);

    const root = typeof document !== 'undefined' ? document.getElementById('ui-root') ?? document.body : null;
    if (root) {
      this.hud = new VehicleHud(root, {
        onHorn: () => this.honk(),
        onExit: () => this.exit(),
      });
    }

    for (const o of region.byType.vehicle) {
      const id = String(propsOf(o).vehicleId ?? o.name);
      const spec = getVehicle(id);
      if (!spec) continue;
      const topKey = `veh_top_${id}`;
      if (!scene.textures.exists(topKey)) {
        addRasterTexture(scene, topKey, generateVehicleTopDown(spec));
      }
      const sprite = scene.physics.add.sprite(o.x + o.width / 2, o.y + o.height / 2, topKey);
      sprite.setOrigin(0.5, 0.5);
      sprite.setCollideWorldBounds(true);

      const phys = createVehiclePhysics(Math.PI / 2);
      sprite.setRotation(phys.angle);

      const { w, h } = vehicleTopBodySize(spec.kind);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setSize(w, h);
      body.setOffset((VEH_FRAME - w) / 2, (VEH_FRAME - h) / 2);
      body.setImmovable(true);

      this.list.push({ id, spec, sprite, phys });
    }

    const sprites = this.list.map((v) => v.sprite);
    if (sprites.length) {
      scene.physics.add.collider(sprites, this.solids);
      scene.physics.add.collider(sprites, sprites);
    }
  }

  /** Liga colisões entre veículos e o jogador/NPCs. */
  attachPlayer(player: Player, npcSprites: Phaser.GameObjects.GameObject[]) {
    this.player = player;
    const sprites = this.list.map((v) => v.sprite);
    if (!sprites.length) return;
    this.scene.physics.add.collider(player.sprite, sprites);
    if (npcSprites.length) this.scene.physics.add.collider(npcSprites, sprites);
  }

  isDriving() { return this.active !== null; }
  currentId() { return this.active?.id ?? null; }
  heading(): Direction | null { return this.active ? cardinalDirection(this.active.phys.angle) : null; }
  isMoving() { return !!this.active && Math.hypot(this.active.phys.vx, this.active.phys.vy) > 4; }
  focus(): { x: number; y: number } | null { return this.active ? { x: this.active.sprite.x, y: this.active.sprite.y } : null; }
  positions() { return this.list.map((v) => ({ x: v.sprite.x, y: v.sprite.y })); }

  telemetry(): VehicleTelemetry | null {
    const v = this.active;
    if (!v) return null;
    return {
      id: v.id,
      kmh: v.phys.kmh,
      gear: v.phys.gear,
      angle: Number(v.phys.angle.toFixed(3)),
      reversing: v.phys.reversing,
      braking: v.phys.braking,
      slip: Number(v.phys.slip.toFixed(2)),
      surface: v.phys.surface.label,
    };
  }

  candidates(): Candidate[] {
    if (this.active) return [];
    return this.list.map((v) => {
      const b = v.sprite.body as Phaser.Physics.Arcade.Body;
      return {
        kind: 'vehicle',
        id: v.id,
        label: v.spec.name,
        verb: 'Dirigir',
        x: v.sprite.x,
        y: v.sprite.y,
        rect: { x: b.x, y: b.y, w: b.width, h: b.height },
        radius: 40,
        priority: 2,
      } satisfies Candidate;
    });
  }

  exitCandidates(): Candidate[] {
    const v = this.active;
    if (!v) return [];
    return [{ kind: 'vehicle', id: v.id, label: v.spec.name, verb: 'Sair de', x: v.sprite.x, y: v.sprite.y, radius: 10_000 }];
  }

  enter(id: string) {
    if (this.active || !this.player) return;
    const v = this.list.find((x) => x.id === id);
    if (!v) return;
    this.active = v;
    v.phys.vx = 0;
    v.phys.vy = 0;
    v.phys.forwardSpeed = 0;
    v.phys.lateralSpeed = 0;
    v.phys.gear = 'N';
    v.phys.kmh = 0;

    const body = v.sprite.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(false);
    this.player.stop();
    this.player.sprite.setVisible(false);
    this.player.body.enable = false;
    this.scene.cameras.main.startFollow(v.sprite, true, 0.1, 0.1);
    audio.startEngine();
    this.hud?.show(v.spec);
    this.hud?.update(v.phys);
    gameEvents.emit('vehicle:enter', { vehicleId: v.id });
  }

  /** Sai do veículo no primeiro ponto livre ao redor. */
  exit(silent = false) {
    const v = this.active;
    if (!v || !this.player) return;
    const b = v.sprite.body as Phaser.Physics.Arcade.Body;
    const reach = [b.width / 2 + 16, b.height / 2 + 16];
    const spots: { x: number; y: number }[] = [
      { x: v.sprite.x - reach[0]!, y: v.sprite.y + 6 },
      { x: v.sprite.x + reach[0]!, y: v.sprite.y + 6 },
      { x: v.sprite.x, y: v.sprite.y + reach[1]! + 6 },
      { x: v.sprite.x, y: v.sprite.y - reach[1]! + 6 },
      { x: v.sprite.x - reach[0]! - 14, y: v.sprite.y + 6 },
      { x: v.sprite.x + reach[0]! + 14, y: v.sprite.y + 6 },
    ];
    const free = spots.find((p) => !this.collision.isBlocked(footRect(p.x, p.y)) && !this.overlapsVehicle(p, v)) ?? spots[0]!;
    this.active = null;
    v.phys.vx = 0;
    v.phys.vy = 0;
    v.phys.forwardSpeed = 0;
    v.phys.lateralSpeed = 0;
    v.phys.braking = false;
    v.phys.reversing = false;
    v.phys.handbraking = false;
    v.phys.gear = 'N';
    v.phys.kmh = 0;
    bodyStop(b);
    this.player.sprite.setVisible(true);
    this.player.body.enable = true;
    this.player.setPosition(free.x, free.y);
    this.scene.cameras.main.startFollow(this.player.sprite, true, 0.12, 0.12);
    audio.stopEngine();
    this.hud?.hide();
    if (!silent) gameEvents.emit('vehicle:exit', { vehicleId: v.id });
  }

  private overlapsVehicle(p: { x: number; y: number }, except: VehicleActor) {
    return this.list.some((o) => {
      if (o === except) return false;
      const b = o.sprite.body as Phaser.Physics.Arcade.Body;
      return p.x > b.x - 6 && p.x < b.x + b.width + 6 && p.y > b.y - 6 && p.y < b.y + b.height + 6;
    });
  }

  honk() {
    if (!this.active) return;
    const heavy = this.active.spec.kind === 'caminhao' || this.active.spec.kind === 'maquina';
    audio.play('horn', heavy ? 1 : 0);
  }

  private surfaceUnder(x: number, y: number, wet: boolean) {
    const tx = Math.max(0, Math.min(this.region.tilesW - 1, Math.floor(x / TILE_SIZE)));
    const ty = Math.max(0, Math.min(this.region.tilesH - 1, Math.floor(y / TILE_SIZE)));
    const gid = this.region.ground[ty * this.region.tilesW + tx] ?? 1;
    return surfaceForTile(gid, wet);
  }

  /** Atualiza a física 2D realista do veículo ativo. */
  drive(keys: DirKeys, locked: boolean, delta: number, opts: { handbrake?: boolean; wet?: boolean } = {}) {
    const v = this.active;
    if (!v) return;
    const dt = delta / 1000;
    const body = v.sprite.body as Phaser.Physics.Arcade.Body;
    const surface = this.surfaceUnder(v.sprite.x, v.sprite.y, opts.wet === true);

    const impact = resolveVehicleCollision(v.phys, body.blocked);
    if (impact > 95) {
      this.scene.cameras.main.shake(90, Math.min(0.004, impact / 45_000));
    }
    if (impact > 115) {
      gameEvents.emit('vehicle:crash', { vehicleId: v.id, impact: Math.round(impact) });
    }

    stepRealisticVehicle(
      v.phys,
      v.spec,
      locked
        ? { accelerate: false, brakeReverse: false, steerLeft: false, steerRight: false, handbrake: true }
        : {
          accelerate: keys.up,
          brakeReverse: keys.down,
          steerLeft: keys.left,
          steerRight: keys.right,
          handbrake: opts.handbrake === true,
        },
      surface,
      dt,
    );

    body.setVelocity(v.phys.vx, v.phys.vy);
    v.sprite.setRotation(v.phys.angle);
    audio.setEngineSpeed(v.phys.rpm);
    this.hud?.update(v.phys);

    if (this.player) this.player.sprite.setPosition(v.sprite.x, v.sprite.y);

    // Rastro de pneu (derrapagem) ou poeira (terra/cascalho/grama/areia)
    const speed = Math.hypot(v.phys.vx, v.phys.vy);
    this.markTimer -= delta;
    if (this.markTimer <= 0 && (v.phys.slip > 0.24 || (surface.dust && speed > 55))) {
      this.markTimer = 45;
      const anc = vehicleEffectAnchors(v.spec.kind);
      const cos = Math.cos(v.phys.angle);
      const sin = Math.sin(v.phys.angle);
      const isSkid = v.phys.slip > 0.24;
      const offsets = v.spec.kind === 'moto' ? [0] : [-anc.halfW, anc.halfW];
      for (const latOff of offsets) {
        const mx = v.sprite.x + anc.rearX * cos - latOff * sin;
        const my = v.sprite.y + anc.rearX * sin + latOff * cos;
        this.marks.push({
          x: mx,
          y: my,
          r: isSkid ? 2.5 : 3.5,
          color: isSkid ? 0x161b20 : 0x9b8667,
          alpha: isSkid ? 0.45 : 0.35,
        });
        if (this.marks.length > MAX_MARKS) this.marks.shift();
      }
    }
  }

  update(time: number, delta: number) {
    // Fade das marcas de pneu / poeira
    const fade = (delta / 1000) * 0.22;
    this.marksGfx.clear();
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]!;
      m.alpha -= fade;
      if (m.alpha <= 0.02) {
        this.marks.splice(i, 1);
        continue;
      }
      this.marksGfx.fillStyle(m.color, m.alpha).fillCircle(m.x, m.y, m.r);
    }

    // Luzes e ordenação de profundidade
    this.lightsGfx.clear();
    const blinkOn = Math.floor(time / 240) % 2 === 0;
    for (const v of this.list) {
      const b = v.sprite.body as Phaser.Physics.Arcade.Body;
      v.sprite.setDepth(b.bottom);

      if (v !== this.active) continue;
      const anc = vehicleEffectAnchors(v.spec.kind);
      const cos = Math.cos(v.phys.angle);
      const sin = Math.sin(v.phys.angle);
      const toWorld = (lx: number, ly: number) => ({
        x: v.sprite.x + lx * cos - ly * sin,
        y: v.sprite.y + lx * sin + ly * cos,
      });

      // Faróis dianteiros
      const hOffsets = v.spec.kind === 'moto' ? [0] : [-anc.halfW + 1, anc.halfW - 1];
      for (const hy of hOffsets) {
        const f = toWorld(anc.frontX + 10, hy);
        this.lightsGfx.fillStyle(0xfff4bd, 0.22).fillCircle(f.x, f.y, 12);
      }

      // Luz de freio e ré
      if (v.phys.braking || v.phys.reversing) {
        const col = v.phys.reversing ? 0xf4f6f2 : 0xe5484d;
        for (const ry of hOffsets) {
          const p = toWorld(anc.rearX - 2, ry);
          this.lightsGfx.fillStyle(col, 0.85).fillCircle(p.x, p.y, 4);
        }
      }

      // Giroflex âmbar
      if (v.spec.beacon && blinkOn) {
        const bPos = toWorld(anc.beaconX, 0);
        this.lightsGfx.fillStyle(0xf2b705, 0.45).fillCircle(bPos.x, bPos.y, 9);
      }
    }
  }

  destroy() {
    this.marksGfx.destroy();
    this.lightsGfx.destroy();
    this.hud?.destroy();
    this.hud = null;
  }
}

function bodyStop(b: Phaser.Physics.Arcade.Body) {
  b.setVelocity(0, 0);
  b.setImmovable(true);
}

export { VEHICLES };
