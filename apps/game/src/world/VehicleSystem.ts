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
import type { Candidate, Rect } from '../core/interaction';
import { propsOf, type RegionData } from '../core/region';
import {
  cardinalDirection,
  createVehiclePhysics,
  resolveVehicleCollision,
  stepRealisticVehicle,
  surfaceForTile,
  type VehicleInput,
  type VehiclePhysicsState,
} from '../core/vehiclePhysics';
import { DEPTH } from './depths';
import type { NpcActor } from './NpcActor';
import type { Player } from './Player';
import { VehicleHud } from './VehicleHud';

export interface VehiclePassenger {
  name: string;
  helmetColor: number;
  npc?: NpcActor;
}

export interface CarryVehicleState {
  id: string;
  angle: number;
  passengers: { name: string; helmetColor: number }[];
}

export interface RemoteRideTarget {
  driverId: string;
  driverName: string;
  vehicleId: string;
  vehicleName: string;
  seat: number;
  maxPassengers: number;
}

interface VehicleActor {
  id: string;
  spec: VehicleSpec;
  sprite: Phaser.Physics.Arcade.Sprite;
  phys: VehiclePhysicsState;
  passengers: VehiclePassenger[];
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
  passengers: string[];
  maxPassengers: number;
  ridingDriverId?: string;
}

const MAX_MARKS = 80;
const EXTRA_CREW_POOL: { name: string; helmetColor: number }[] = [
  { name: 'Eletricista Apoio', helmetColor: 0xf2b705 },
  { name: 'Técnico Campo', helmetColor: 0x2bb673 },
];

export function entryAngleForSpawn(spawnName: string): number {
  const s = spawnName.toLowerCase();
  if (s.includes('oeste')) return 0; // entra indo para direita ->
  if (s.includes('leste')) return Math.PI; // entra indo para esquerda <-
  if (s.includes('norte')) return Math.PI / 2; // entra indo para baixo
  if (s.includes('sul')) return -Math.PI / 2; // entra indo para cima
  return Math.PI / 2;
}

/**
 * Frota de veículos dirigíveis com física 2D realista:
 * volante progressivo 360°, inércia vetorial, marcha ré, freio de mão,
 * até 2 passageiros na cabine (NPCs / equipe / carona multiplayer),
 * travessia contínua entre regiões, rastros, faróis/giroflex e HUD.
 */
export class VehicleSystem {
  private list: VehicleActor[] = [];
  private active: VehicleActor | null = null;
  private remoteRide: (RemoteRideTarget & { x: number; y: number; angle: number }) | null = null;
  private player: Player | null = null;
  private npcPool: NpcActor[] = [];
  private marksGfx: Phaser.GameObjects.Graphics;
  private lightsGfx: Phaser.GameObjects.Graphics;
  private crewGfx: Phaser.GameObjects.Graphics;
  private marks: TrackMark[] = [];
  private markTimer = 0;
  private hud: VehicleHud | null = null;
  private onPassengerAction?: () => void;
  private onToggleDriveMode?: () => void;

  constructor(
    private scene: Phaser.Scene,
    private region: RegionData,
    private collision: CollisionMap,
    private solids: Phaser.Physics.Arcade.StaticGroup,
    onPassengerAction?: () => void,
    onToggleDriveMode?: () => void,
  ) {
    this.onPassengerAction = onPassengerAction;
    this.onToggleDriveMode = onToggleDriveMode;
    this.marksGfx = scene.add.graphics().setDepth(DEPTH.ground + 15);
    this.lightsGfx = scene.add.graphics().setDepth(DEPTH.nameTag - 20);
    this.crewGfx = scene.add.graphics().setDepth(DEPTH.nameTag - 15);

    const root = typeof document !== 'undefined' ? document.getElementById('ui-root') ?? document.body : null;
    if (root) {
      this.hud = new VehicleHud(root, {
        onHorn: () => this.honk(),
        onExit: () => this.exit(),
        onPassenger: () => {
          if (this.onPassengerAction) this.onPassengerAction();
          else this.togglePassengers(this.npcPool);
        },
        onToggleDriveMode: () => this.onToggleDriveMode?.(),
      });
    }

    for (const o of region.byType.vehicle) {
      const id = String(propsOf(o).vehicleId ?? o.name);
      this.spawnVehicleAt(id, o.x + o.width / 2, o.y + o.height / 2, Math.PI / 2);
    }
  }

  private spawnVehicleAt(id: string, x: number, y: number, angle: number): VehicleActor | null {
    const spec = getVehicle(id);
    if (!spec) return null;
    const topKey = `veh_top_${id}`;
    if (!this.scene.textures.exists(topKey)) {
      addRasterTexture(this.scene, topKey, generateVehicleTopDown(spec));
    }
    const sprite = this.scene.physics.add.sprite(x, y, topKey);
    sprite.setOrigin(0.5, 0.5);
    sprite.setCollideWorldBounds(true);

    const phys = createVehiclePhysics(angle);
    sprite.setRotation(phys.angle);

    const { w, h } = vehicleTopBodySize(spec.kind);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(w, h);
    body.setOffset((VEH_FRAME - w) / 2, (VEH_FRAME - h) / 2);
    body.setImmovable(true);

    const actor: VehicleActor = { id, spec, sprite, phys, passengers: [] };
    this.list.push(actor);
    this.scene.physics.add.collider(sprite, this.solids);
    for (const other of this.list) {
      if (other !== actor) this.scene.physics.add.collider(sprite, other.sprite);
    }
    if (this.player) this.scene.physics.add.collider(this.player.sprite, sprite);
    for (const npc of this.npcPool) this.scene.physics.add.collider(npc.actor.sprite, sprite);
    return actor;
  }

  /** Liga colisões entre veículos e o jogador/NPCs. */
  attachPlayer(player: Player, npcs: NpcActor[]) {
    this.player = player;
    this.npcPool = npcs;
    const sprites = this.list.map((v) => v.sprite);
    const npcSprites = npcs.map((n) => n.actor.sprite);
    if (!sprites.length) return;
    this.scene.physics.add.collider(player.sprite, sprites);
    if (npcSprites.length) this.scene.physics.add.collider(npcSprites, sprites);
  }

  isDriving() { return this.active !== null; }
  isRidingRemote() { return this.remoteRide !== null; }
  isInAnyVehicle() { return this.active !== null || this.remoteRide !== null; }
  currentId() { return this.active?.id ?? this.remoteRide?.vehicleId ?? null; }
  currentRideDriverId() { return this.remoteRide?.driverId ?? null; }
  currentRideSeat() { return this.remoteRide?.seat ?? 0; }
  heading(): Direction | null {
    if (this.active) return cardinalDirection(this.active.phys.angle);
    if (this.remoteRide) return cardinalDirection(this.remoteRide.angle);
    return null;
  }
  angle(): number {
    if (this.active) return this.active.phys.angle;
    if (this.remoteRide) return this.remoteRide.angle;
    return Math.PI / 2;
  }
  isMoving() { return !!this.active && Math.hypot(this.active.phys.vx, this.active.phys.vy) > 4; }
  forwardSpeed() { return this.active?.phys.forwardSpeed ?? 0; }
  setTouchDriveMode(mode: 'stick' | 'pedals') { this.hud?.setDriveMode(mode); }
  focus(): { x: number; y: number } | null {
    if (this.active) return { x: this.active.sprite.x, y: this.active.sprite.y };
    if (this.remoteRide) return { x: this.remoteRide.x, y: this.remoteRide.y };
    return null;
  }
  positions() { return this.list.map((v) => ({ x: v.sprite.x, y: v.sprite.y })); }

  activeBodyRect(): Rect | null {
    const v = this.active;
    if (!v) return null;
    const b = v.sprite.body as Phaser.Physics.Arcade.Body;
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }

  passengerNames(): string[] {
    return this.active ? this.active.passengers.map((p) => p.name) : [];
  }

  telemetry(): VehicleTelemetry | null {
    if (this.remoteRide) {
      return {
        id: this.remoteRide.vehicleId,
        kmh: 0,
        gear: 'N',
        angle: Number(this.remoteRide.angle.toFixed(3)),
        reversing: false,
        braking: false,
        slip: 0,
        surface: 'Online',
        passengers: [],
        maxPassengers: this.remoteRide.maxPassengers,
        ridingDriverId: this.remoteRide.driverId,
      };
    }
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
      passengers: v.passengers.map((p) => p.name),
      maxPassengers: v.spec.maxPassengers,
    };
  }

  candidates(): Candidate[] {
    if (this.isInAnyVehicle()) return [];
    return this.list.map((v) => {
      const b = v.sprite.body as Phaser.Physics.Arcade.Body;
      const capLabel = v.spec.maxPassengers > 0 ? ` (${v.passengers.length}/${v.spec.maxPassengers} pass.)` : '';
      return {
        kind: 'vehicle',
        id: v.id,
        label: `${v.spec.name}${capLabel}`,
        verb: 'Dirigir',
        x: v.sprite.x,
        y: v.sprite.y,
        rect: { x: b.x, y: b.y, w: b.width, h: b.height },
        radius: 42,
        priority: 2,
      } satisfies Candidate;
    });
  }

  exitCandidates(): Candidate[] {
    if (this.remoteRide) {
      return [{
        kind: 'vehicle',
        id: this.remoteRide.vehicleId,
        label: `Carona (${this.remoteRide.vehicleName})`,
        verb: 'Desembarcar de',
        x: this.remoteRide.x,
        y: this.remoteRide.y,
        radius: 10_000,
      }];
    }
    const v = this.active;
    if (!v) return [];
    return [{ kind: 'vehicle', id: v.id, label: v.spec.name, verb: 'Sair de', x: v.sprite.x, y: v.sprite.y, radius: 10_000 }];
  }

  enter(id: string) {
    if (this.isInAnyVehicle() || !this.player) return;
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
    this.hud?.show(v.spec, v.passengers.map((p) => p.name));
    this.hud?.update(v.phys);
    gameEvents.emit('vehicle:enter', { vehicleId: v.id });
  }

  positionActiveVehicle(x: number, y: number, angle = Math.PI / 2) {
    const v = this.active;
    if (!v) return;
    v.phys.vx = 0;
    v.phys.vy = 0;
    v.phys.forwardSpeed = 0;
    v.phys.lateralSpeed = 0;
    v.phys.gear = 'N';
    v.phys.kmh = 0;
    v.phys.angle = angle;
    v.sprite.setPosition(x, y);
    v.sprite.setRotation(angle);
    const body = v.sprite.body as Phaser.Physics.Arcade.Body;
    body.reset(x, y);
    if (this.player) this.player.sprite.setPosition(x, y);
    this.scene.cameras.main.centerOn(x, y);
  }

  /** Exporta veículo e passageiros ativos ao cruzar um portal de região. */
  exportCarry(): CarryVehicleState | null {
    const v = this.active;
    if (!v) return null;
    return {
      id: v.id,
      angle: v.phys.angle,
      passengers: v.passengers.map((p) => ({ name: p.name, helmetColor: p.helmetColor })),
    };
  }

  /** Restaura o veículo trazido da região anterior na estrada de chegada com seus passageiros. */
  spawnAndEnterCarried(carry: CarryVehicleState, spawnPos: { x: number; y: number }, spawnName: string) {
    if (!this.player) return;
    const margin = 52;
    const clampedX = Math.max(margin, Math.min(this.collision.widthPx - margin, spawnPos.x));
    const clampedY = Math.max(margin, Math.min(this.collision.heightPx - margin, spawnPos.y));
    const angle = entryAngleForSpawn(spawnName);

    let v = this.list.find((x) => x.id === carry.id);
    if (v) {
      v.sprite.setPosition(clampedX, clampedY);
      v.phys.angle = angle;
      v.sprite.setRotation(angle);
    } else {
      v = this.spawnVehicleAt(carry.id, clampedX, clampedY, angle) ?? undefined;
    }
    if (!v) return;

    v.passengers = carry.passengers.slice(0, v.spec.maxPassengers).map((p) => ({ ...p }));
    this.enter(v.id);
  }

  /** Embarca até N passageiros (NPC próximo ou colega de equipe) ou desembarca quando cheio. */
  togglePassengers(npcs: NpcActor[]): { added: string | null; removed: number; total: number; max: number } {
    const v = this.active;
    if (!v) return { added: null, removed: 0, total: 0, max: 0 };
    const max = v.spec.maxPassengers;
    if (max <= 0) return { added: null, removed: 0, total: 0, max: 0 };

    if (v.passengers.length >= max) {
      const removed = this.disembarkAll(v);
      this.hud?.setPassengers([], max);
      gameEvents.emit('vehicle:passengers', { vehicleId: v.id, names: [], max });
      return { added: null, removed, total: 0, max };
    }

    // Procura um NPC próximo ainda não embarcado
    const alreadyNpc = new Set(v.passengers.map((p) => p.npc).filter(Boolean));
    let chosenNpc: NpcActor | undefined;
    let bestDist = 140;
    for (const n of npcs) {
      if (alreadyNpc.has(n)) continue;
      const d = Math.hypot(n.x - v.sprite.x, n.y - v.sprite.y);
      if (d < bestDist) {
        bestDist = d;
        chosenNpc = n;
      }
    }

    let passenger: VehiclePassenger;
    if (chosenNpc) {
      chosenNpc.actor.sprite.setVisible(false);
      (chosenNpc.actor.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
      passenger = {
        name: chosenNpc.def.name,
        helmetColor: chosenNpc.def.id === 'bel' ? 0xffffff : 0x2bb673,
        npc: chosenNpc,
      };
    } else {
      const usedNames = new Set(v.passengers.map((p) => p.name));
      const fallback = EXTRA_CREW_POOL.find((c) => !usedNames.has(c.name)) ?? EXTRA_CREW_POOL[v.passengers.length % EXTRA_CREW_POOL.length]!;
      passenger = { ...fallback };
    }

    v.passengers.push(passenger);
    const names = v.passengers.map((p) => p.name);
    this.hud?.setPassengers(names, max);
    audio.play('interact');
    gameEvents.emit('vehicle:passengers', { vehicleId: v.id, names, max });
    return { added: passenger.name, removed: 0, total: names.length, max };
  }

  private disembarkAll(v: VehicleActor): number {
    const count = v.passengers.length;
    const spots = [
      { dx: -30, dy: 12 },
      { dx: 30, dy: 12 },
    ];
    v.passengers.forEach((p, idx) => {
      if (!p.npc) return;
      const off = spots[idx % spots.length]!;
      const nx = Math.max(24, Math.min(this.collision.widthPx - 24, v.sprite.x + off.dx));
      const ny = Math.max(24, Math.min(this.collision.heightPx - 24, v.sprite.y + off.dy));
      p.npc.actor.sprite.setPosition(nx, ny);
      p.npc.actor.sprite.setVisible(true);
      (p.npc.actor.sprite.body as Phaser.Physics.Arcade.Body).enable = true;
    });
    v.passengers = [];
    return count;
  }

  /** Entra de carona no veículo de um jogador remoto (multiplayer). */
  enterRemoteRide(target: RemoteRideTarget, x: number, y: number, angle: number) {
    if (this.isInAnyVehicle() || !this.player) return;
    this.remoteRide = { ...target, x, y, angle };
    this.player.stop();
    this.player.sprite.setVisible(false);
    this.player.body.enable = false;
    this.player.setPosition(x, y);
    this.hud?.showRide(target.vehicleName, target.driverName, target.seat, target.maxPassengers);
    audio.play('interact');
  }

  updateRemoteRide(x: number, y: number, angle: number) {
    if (!this.remoteRide || !this.player) return;
    this.remoteRide.x = x;
    this.remoteRide.y = y;
    this.remoteRide.angle = angle;
    this.player.setPosition(x, y);
  }

  /** Sai do veículo (ou da carona multiplayer) no primeiro ponto livre ao redor. */
  exit(silent = false) {
    if (this.remoteRide && this.player) {
      const r = this.remoteRide;
      this.remoteRide = null;
      const free = this.findFreeSpotNear(r.x, r.y, 26, 26);
      this.player.sprite.setVisible(true);
      this.player.body.enable = true;
      this.player.setPosition(free.x, free.y);
      this.scene.cameras.main.startFollow(this.player.sprite, true, 0.12, 0.12);
      this.hud?.hide();
      if (!silent) gameEvents.emit('vehicle:exit', { vehicleId: r.vehicleId });
      return;
    }

    const v = this.active;
    if (!v || !this.player) return;
    const b = v.sprite.body as Phaser.Physics.Arcade.Body;
    const free = this.findFreeSpotNear(v.sprite.x, v.sprite.y, b.width, b.height, v);
    this.disembarkAll(v);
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

  private findFreeSpotNear(cx: number, cy: number, bw: number, bh: number, except?: VehicleActor) {
    const rx = bw / 2 + 16;
    const ry = bh / 2 + 16;
    const spots: { x: number; y: number }[] = [
      { x: cx - rx, y: cy + 6 },
      { x: cx + rx, y: cy + 6 },
      { x: cx, y: cy + ry + 6 },
      { x: cx, y: cy - ry + 6 },
      { x: cx - rx - 14, y: cy + 6 },
      { x: cx + rx + 14, y: cy + 6 },
    ];
    return spots.find((p) => !this.collision.isBlocked(footRect(p.x, p.y)) && !this.overlapsVehicle(p, except)) ?? spots[0]!;
  }

  private overlapsVehicle(p: { x: number; y: number }, except?: VehicleActor) {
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
  drive(
    keys: DirKeys,
    locked: boolean,
    delta: number,
    opts: { handbrake?: boolean; wet?: boolean; nearPortal?: boolean; directInput?: VehicleInput } = {},
  ) {
    const v = this.active;
    if (!v) return;
    const dt = delta / 1000;
    const body = v.sprite.body as Phaser.Physics.Arcade.Body;
    const surface = this.surfaceUnder(v.sprite.x, v.sprite.y, opts.wet === true);

    const impact = resolveVehicleCollision(v.phys, body.blocked);
    if (!opts.nearPortal && impact > 95) {
      this.scene.cameras.main.shake(90, Math.min(0.004, impact / 45_000));
    }
    if (!opts.nearPortal && impact > 115) {
      gameEvents.emit('vehicle:crash', { vehicleId: v.id, impact: Math.round(impact) });
    }

    stepRealisticVehicle(
      v.phys,
      v.spec,
      locked
        ? { accelerate: false, brakeReverse: false, steerLeft: false, steerRight: false, handbrake: true }
        : opts.directInput ?? {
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

    this.lightsGfx.clear();
    this.crewGfx.clear();
    const blinkOn = Math.floor(time / 240) % 2 === 0;
    for (const v of this.list) {
      const b = v.sprite.body as Phaser.Physics.Arcade.Body;
      v.sprite.setDepth(b.bottom);

      const cos = Math.cos(v.phys.angle);
      const sin = Math.sin(v.phys.angle);
      const toWorld = (lx: number, ly: number) => ({
        x: v.sprite.x + lx * cos - ly * sin,
        y: v.sprite.y + lx * sin + ly * cos,
      });

      // Desenha os capacetes dos passageiros visíveis na cabine/carroceria
      if (v.passengers.length > 0) {
        const seatOffsets =
          v.spec.kind === 'moto'
            ? [{ x: -8, y: 0 }]
            : v.spec.kind === 'caminhao'
              ? [{ x: 10, y: -7 }, { x: 2, y: 6 }]
              : [{ x: 2, y: -6 }, { x: -8, y: 5 }];
        v.passengers.forEach((p, idx) => {
          const off = seatOffsets[idx % seatOffsets.length]!;
          const pos = toWorld(off.x, off.y);
          this.crewGfx.fillStyle(0x141c24, 1).fillCircle(pos.x, pos.y, 4.5);
          this.crewGfx.fillStyle(p.helmetColor, 1).fillCircle(pos.x, pos.y, 3.2);
        });
      }

      if (v !== this.active) continue;
      const anc = vehicleEffectAnchors(v.spec.kind);

      const hOffsets = v.spec.kind === 'moto' ? [0] : [-anc.halfW + 1, anc.halfW - 1];
      for (const hy of hOffsets) {
        const f = toWorld(anc.frontX + 10, hy);
        this.lightsGfx.fillStyle(0xfff4bd, 0.22).fillCircle(f.x, f.y, 12);
      }

      if (v.phys.braking || v.phys.reversing) {
        const col = v.phys.reversing ? 0xf4f6f2 : 0xe5484d;
        for (const ry of hOffsets) {
          const p = toWorld(anc.rearX - 2, ry);
          this.lightsGfx.fillStyle(col, 0.85).fillCircle(p.x, p.y, 4);
        }
      }

      if (v.spec.beacon && blinkOn) {
        const bPos = toWorld(anc.beaconX, 0);
        this.lightsGfx.fillStyle(0xf2b705, 0.45).fillCircle(bPos.x, bPos.y, 9);
      }
    }
  }

  destroy() {
    this.marksGfx.destroy();
    this.lightsGfx.destroy();
    this.crewGfx.destroy();
    this.hud?.destroy();
    this.hud = null;
  }
}

function bodyStop(b: Phaser.Physics.Arcade.Body) {
  b.setVelocity(0, 0);
  b.setImmovable(true);
}

export { VEHICLES };
