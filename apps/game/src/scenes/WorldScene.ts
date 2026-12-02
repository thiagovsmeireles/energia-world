import Phaser from 'phaser';
import {
  NPCS,
  TILE_SIZE,
  VILA_RALLY_CHECKPOINTS,
  buildAllMaps,
  resolvePoleMeta,
  type MapObject,
  type PoleMeta,
} from '@energia/game-core';
import type { CharacterAppearance, Direction, RegionId } from '@energia/shared';
import { audio } from '../audio/AudioService';
import { buildCollision, footRect, type CollisionMap } from '../core/collision';
import { gameEvents, type InteractionTargetInfo } from '../core/events';
import { gameApi, type NpcSnapshot, type PlayerSnapshot, type WorldController } from '../core/gameApi';
import { directionToward } from '../core/input';
import { buildingDoorCandidate, findTriggeredPortal, pointInRect, resolveTarget, type Candidate } from '../core/interaction';
import { isPoleInspected, isPoleRepaired } from '../core/poleMaintenance';
import { findSpawn, parseRegion, propsOf, type RegionData } from '../core/region';
import { session } from '../core/session';
import { sanitizeAppearance } from '@energia/game-core';
import { testHooksEnabled } from '../core/config';
import { installTestHooks } from '../core/testHooks';
import { computeStickDriveInput, type VehicleInput } from '../core/vehiclePhysics';
import { vitals } from '../core/vitals';
import type { OneShot } from '../world/CharacterActor';
import { Lighting } from '../world/Lighting';
import { Minimap, showRegionBanner } from '../world/Minimap';
import { NpcActor, type NpcMarker } from '../world/NpcActor';
import { Bubble, NameTag, PromptView } from '../world/Overlays';
import { Player, readKeys, type PlayerKeys } from '../world/Player';
import { RemotePlayers, type RemoteVehicleState } from '../world/RemotePlayers';
import { TouchControls } from '../ui/shell/touchControls';
import { createRegionView, type RegionView } from '../world/RegionView';
import { Rain } from '../world/Weather';
import { VehicleSystem, type CarryVehicleState } from '../world/VehicleSystem';
import { DEPTH } from '../world/depths';

export interface WorldInit {
  region?: RegionId;
  spawn?: string;
  from?: RegionId | null;
  returnPos?: { x: number; y: number; dir?: Direction };
  carryVehicle?: CarryVehicleState | null;
}

interface PoleEntry {
  meta: PoleMeta;
  x: number;
  y: number;
  badge?: Phaser.GameObjects.Container;
  badgeBg?: Phaser.GameObjects.Rectangle;
  badgeTxt?: Phaser.GameObjects.Text;
}

/** Região a partir do mapa Tiled (substituído por assets/maps/<regiao>.json quando existir). */
export function loadRegionData(scene: Phaser.Scene, id: RegionId): RegionData {
  const override = scene.cache.json.get(`mapfile:${id}`) as Parameters<typeof parseRegion>[1] | undefined;
  return parseRegion(id, override ?? buildAllMaps()[id]);
}

export function zoomFor(height: number, width?: number, driving = false): number {
  const w = width ?? 1280;
  if (w >= 900 && height >= 600) return Math.max(2, Math.floor(height / 340));
  const minSpan = driving ? 380 : 290;
  return Math.max(1.0, Math.min(1.85, Number(Math.min(w / minSpan, height / minSpan).toFixed(2))));
}

export class WorldScene extends Phaser.Scene {
  private static pendingRallyStart: { official: boolean; windowKey: string } | null = null;
  readonly sceneKind = 'world' as const;
  region!: RegionData;
  collision!: CollisionMap;
  view!: RegionView;
  player!: Player;
  npcs: NpcActor[] = [];
  remotePlayers!: RemotePlayers;
  vehicles!: VehicleSystem;
  lighting!: Lighting;
  private rain: Rain | null = null;
  private minimap!: Minimap;
  private prompt!: PromptView;
  private bubble!: Bubble;
  private playerTag!: NameTag;
  private keys!: PlayerKeys;
  private touchControls: TouchControls | null = null;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private staticCandidates: Candidate[] = [];
  private poleEntries: PoleEntry[] = [];
  private locks = new Set<string>();
  private currentTarget: Candidate | null = null;
  private poiInside = new Set<string>();
  private transitioning = false;
  private initData: WorldInit = {};
  private stepTimer = 0;
  private lastEmit = { x: -1, y: -1, moving: false, vKey: '', t: 0 };
  private minimapTimer = 0;
  private arrivedAt = 0;
  private lastLayoutZoom = 0;
  private rally: { active: boolean; idx: number; startedAt: number; official: boolean; windowKey: string } | null = null;
  private rallyGfx: Phaser.GameObjects.Graphics | null = null;
  private rallyHudEl: HTMLDivElement | null = null;
  private unsubscribe: (() => void)[] = [];

  readonly remote = {
    add: (p: Parameters<RemotePlayers['add']>[0]) => this.remotePlayers.add(p),
    move: (...a: Parameters<RemotePlayers['move']>) => this.remotePlayers.move(...a),
    setAppearance: (...a: Parameters<RemotePlayers['setAppearance']>) => this.remotePlayers.setAppearance(...a),
    say: (...a: Parameters<RemotePlayers['say']>) => this.remotePlayers.say(...a),
    play: (...a: Parameters<RemotePlayers['play']>) => this.remotePlayers.play(...a),
    remove: (id: string) => this.remotePlayers.remove(id),
    clear: () => this.remotePlayers.clear(),
    list: () => this.remotePlayers.list(),
  };

  constructor() {
    super('world');
  }

  init(data: WorldInit) {
    this.initData = data ?? {};
    this.npcs = [];
    this.locks = new Set();
    this.poiInside = new Set();
    this.transitioning = false;
    this.currentTarget = null;
    this.staticCandidates = [];
    this.poleEntries = [];
  }

  create() {
    const id = this.initData.region ?? session.region;
    const spawnName = this.initData.spawn ?? session.spawn;
    session.region = id;
    session.spawn = spawnName;
    this.region = loadRegionData(this, id);
    this.collision = buildCollision(this.region, { clientExtras: true });
    const meta = this.region.meta;

    this.physics.world.setBounds(0, 0, this.region.widthPx, this.region.heightPx);
    this.view = createRegionView(this, this.region);

    // sólidos estáticos (mesmas regras do servidor + base de postes/estruturas)
    this.solids = this.physics.add.staticGroup();
    for (const r of this.collision.rects) {
      const z = this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
      this.solids.add(z);
    }
    this.solids.refresh();

    // jogador
    const sp = findSpawn(this.region, spawnName);
    const rp = this.initData.returnPos;
    const startPos = rp && !this.collision.isBlocked(footRect(rp.x, rp.y)) ? rp : sp;
    this.player = new Player(this, startPos.x, startPos.y, session.appearance);
    if (rp?.dir) this.player.actor.face(rp.dir);
    this.player.sprite.setCollideWorldBounds(true);
    this.playerTag = new NameTag(this, session.nickname, 0xffffff, 0xf2b705);
    this.physics.add.collider(this.player.sprite, this.solids);

    // NPCs externos da região (NPCs internos são instanciados em InteriorScene)
    for (const def of NPCS.filter((n) => n.region === id && !n.interior)) this.npcs.push(new NpcActor(this, def, this.collision));
    const npcSprites = this.npcs.map((n) => n.actor.sprite);
    if (npcSprites.length) {
      this.physics.add.collider(this.player.sprite, npcSprites);
      this.physics.add.collider(npcSprites, this.solids);
      this.physics.add.collider(npcSprites, npcSprites);
      for (const n of this.npcs) n.actor.sprite.setCollideWorldBounds(true);
    }

    this.remotePlayers = new RemotePlayers(this);
    this.vehicles = new VehicleSystem(
      this,
      this.region,
      this.collision,
      this.solids,
      () => this.onPassengerAction(),
      () => {
        if (!this.touchControls) return;
        const next = this.touchControls.toggleDriveMode();
        this.vehicles.setTouchDriveMode(next);
      },
    );
    this.vehicles.attachPlayer(this.player, [...this.npcs]);
    if (this.initData.carryVehicle) {
      this.vehicles.spawnAndEnterCarried(this.initData.carryVehicle, startPos, spawnName);
    }
    this.buildStaticCandidates();

    // câmera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.region.widthPx, this.region.heightPx);
    const initialZoom = zoomFor(this.scale.height, this.scale.width, this.vehicles.isDriving());
    this.lastLayoutZoom = initialZoom;
    cam.setZoom(initialZoom);
    const camFocus = this.vehicles.focus() ?? startPos;
    cam.centerOn(camFocus.x, camFocus.y);
    if (!this.vehicles.isDriving()) {
      cam.startFollow(this.player.sprite, true, 0.12, 0.12);
    }
    cam.setDeadzone(24, 16);
    cam.setBackgroundColor(0x0a141c);
    cam.roundPixels = true;

    // entrada
    this.keys = this.makeKeys();
    this.input.keyboard!.on('keydown-E', this.onInteractKeyDown);
    this.input.keyboard!.on('keydown-H', this.onHornKeyDown);
    this.input.keyboard!.on('keydown-G', this.onPassengerKeyDown);
    this.game.canvas.tabIndex = 0;
    this.game.canvas.setAttribute('aria-label', 'Mundo do jogo ENERGIA WORLD');
    this.input.on('pointerdown', () => this.game.canvas.focus());
    this.prompt = new PromptView(this);
    this.bubble = new Bubble(this);

    // clima/luz
    this.lighting = new Lighting(this, meta.ambient, this.view.lamps, session);
    const wantsRain = session.rainOverride ?? meta.ambient === 'chuva';
    this.rain = wantsRain ? new Rain(this, () => this.lighting.lightning()) : null;

    // HUD de mundo (DOM)
    const root = document.getElementById('ui-root') ?? document.body;
    this.touchControls = new TouchControls(root, () => this.performInteraction());
    this.touchControls.setDrivingMode(this.vehicles.isDriving());
    this.vehicles.setTouchDriveMode(this.touchControls.getDriveMode());
    if (typeof document !== 'undefined') document.documentElement.classList.toggle('ew-driving', this.vehicles.isInAnyVehicle());
    this.minimap = new Minimap(root);
    this.minimap.setRegion(this.region, meta);
    if (!this.initData.returnPos && !this.initData.carryVehicle) showRegionBanner(root, meta.name, meta.subtitle);

    this.scale.on('resize', this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());

    audio.startMusic(meta.musicMood);
    gameApi.registerWorld(this.controller());
    if (testHooksEnabled()) installTestHooks(this);

    this.unsubscribe.push(
      gameEvents.on('vehicle:crash', ({ impact }) => {
        const dmg = Math.min(28, Math.max(8, Math.round((impact - 105) / 10)));
        if (vitals.damage(dmg, 'Colisão com veículo', this.time.now)) {
          audio.play('hurt');
          this.cameras.main.flash(180, 220, 48, 48);
          this.say('player', 'Ai! Impacto forte no trânsito!', 2600);
        }
      }),
      gameEvents.on('pole:repaired', ({ poleId, poleCode }) => {
        this.refreshPoleVisuals();
        this.buildStaticCandidates();
        this.say('player', `Poste ${poleCode} normalizado!`, 2600);
        void poleId;
      }),
      gameEvents.on('vitals:fainted', () => {
        if (this.transitioning) return;
        vitals.reviveAtClinic();
        if (this.vehicles.isInAnyVehicle()) this.vehicles.exit(true);
        this.say('player', 'Exaustão! Indo para o Consultório Médico...', 2400);
        this.enterBuilding('consultorio', 'Consultório Médico', 20 * TILE_SIZE, 9 * TILE_SIZE);
      }),
      gameEvents.on('tournament:start-race', ({ official, windowKey }) => {
        if (this.transitioning) return;
        if (this.region.id !== 'vila') {
          WorldScene.pendingRallyStart = { official, windowKey };
          this.changeRegion('vila', 'default');
          return;
        }
        this.startRallyRace(official, windowKey);
      }),
    );

    if (id === 'vila' && WorldScene.pendingRallyStart) {
      const pending = WorldScene.pendingRallyStart;
      WorldScene.pendingRallyStart = null;
      this.time.delayedCall(200, () => this.startRallyRace(pending.official, pending.windowKey));
    }

    cam.fadeIn(350, 10, 20, 28);
    this.arrivedAt = this.time.now;
    gameEvents.emit('scene:changed', { scene: 'world' });
    gameEvents.emit('region:changed', { region: id, from: this.initData.from ?? null, spawn: spawnName });
    gameEvents.emit('game:ready', { mode: 'world' });
  }

  private makeKeys(): PlayerKeys {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    return {
      up: [kb.addKey(K.W), kb.addKey(K.UP)],
      down: [kb.addKey(K.S), kb.addKey(K.DOWN)],
      left: [kb.addKey(K.A), kb.addKey(K.LEFT)],
      right: [kb.addKey(K.D), kb.addKey(K.RIGHT)],
      run: kb.addKey(K.SHIFT),
    };
  }

  private onResize = (size: Phaser.Structs.Size) => {
    const z = zoomFor(size.height, size.width, this.vehicles?.isDriving() ?? false);
    this.lastLayoutZoom = z;
    this.cameras.main.setZoom(z);
    this.lighting.layout(size.width, size.height, z);
  };

  private teardown() {
    this.stopRally(false);
    if (typeof document !== 'undefined') document.documentElement.classList.remove('ew-driving');
    this.scale.off('resize', this.onResize, this);
    gameApi.registerWorld(null);
    audio.stopEngine();
    this.minimap?.destroy();
    this.vehicles?.destroy();
    this.touchControls?.destroy();
    this.touchControls = null;
    this.rain?.destroy();
    this.remotePlayers?.destroy();
    this.unsubscribe.forEach((u) => u());
    this.input.keyboard?.removeAllKeys(true);
    this.input.keyboard?.off('keydown-E', this.onInteractKeyDown);
    this.input.keyboard?.off('keydown-H', this.onHornKeyDown);
    this.input.keyboard?.off('keydown-G', this.onPassengerKeyDown);
  }

  // ── interação e postes ───────────────────────────────────────
  private buildStaticCandidates() {
    const list: Candidate[] = [];
    for (const o of this.region.byType.interact) {
      const p = propsOf(o);
      list.push({
        kind: 'object',
        id: o.name,
        label: String(p.label ?? o.name),
        verb: p.info ? 'Ler' : 'Usar',
        x: o.x + o.width / 2,
        y: o.y + o.height / 2,
        rect: { x: o.x, y: o.y, w: o.width, h: o.height },
        radius: 26,
      });
    }
    for (const s of this.region.byType.structure) {
      const p = propsOf(s);
      list.push({
        kind: 'structure',
        id: String(p.structureId ?? s.name),
        label: String(p.label ?? s.name),
        verb: 'Inspecionar',
        x: s.x + s.width / 2,
        y: s.y + s.height - 10,
        rect: { x: s.x + s.width / 2 - 24, y: s.y + s.height - 24, w: 48, h: 24 },
        radius: 40,
      });
    }

    // Cria emblemas visuais na primeira montagem e lista TODOS os postes como interativos
    const firstBuild = this.poleEntries.length === 0;
    if (firstBuild) {
      this.region.byType.pole.forEach((poleObj, idx) => {
        const meta = resolvePoleMeta(this.region.id, idx, propsOf(poleObj));
        const px = poleObj.x + poleObj.width / 2;
        const py = poleObj.y + poleObj.height - 4;
        const badgeBg = this.add.rectangle(0, 0, 44, 14, 0x0b2236, 0.92).setStrokeStyle(1, 0xf2b705, 1);
        const badgeTxt = this.add
          .text(0, 0, meta.poleCode, {
            fontFamily: 'ui-monospace, Consolas, monospace',
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#ffe580',
          })
          .setOrigin(0.5, 0.5);
        const badge = this.add.container(px, py - 116, [badgeBg, badgeTxt]).setDepth(DEPTH.nameTag - 5);
        this.poleEntries.push({ meta, x: px, y: py, badge, badgeBg, badgeTxt });
      });
      this.refreshPoleVisuals();
    }

    for (const entry of this.poleEntries) {
      const { meta } = entry;
      const hasOpenDefect = Boolean(meta.defectId && !isPoleRepaired(meta.poleId));
      const suffix = hasOpenDefect ? ' ⚠' : isPoleInspected(meta.poleId) ? ' ✓' : '';
      list.push({
        kind: 'pole',
        id: meta.poleId,
        label: `Poste ${meta.poleCode} (${meta.structureCode})${suffix}`,
        verb: hasOpenDefect ? 'Manutenção em' : 'Inspecionar',
        x: entry.x,
        y: entry.y,
        rect: { x: entry.x - 16, y: entry.y - 18, w: 32, h: 22 },
        radius: 46,
        priority: hasOpenDefect ? 0 : 3,
      });
    }

    for (const b of this.region.byType.building) list.push(buildingDoorCandidate(b));
    this.staticCandidates = list;
  }

  private refreshPoleVisuals() {
    for (const entry of this.poleEntries) {
      const { meta, badgeBg, badgeTxt } = entry;
      if (!badgeBg || !badgeTxt) continue;
      const hasOpenDefect = Boolean(meta.defectId && !isPoleRepaired(meta.poleId));
      const repaired = Boolean(meta.defectId && isPoleRepaired(meta.poleId));
      if (hasOpenDefect) {
        badgeBg.setFillStyle(0x7a1c14, 0.95).setStrokeStyle(1.4, 0xffd24d, 1);
        badgeTxt.setText(`${meta.poleCode} ⚠`).setColor('#ffe580');
      } else if (repaired) {
        badgeBg.setFillStyle(0x134a2c, 0.92).setStrokeStyle(1, 0x5bd695, 1);
        badgeTxt.setText(`${meta.poleCode} ✓`).setColor('#bff7d6');
      } else {
        badgeBg.setFillStyle(0x0b2236, 0.88).setStrokeStyle(1, 0x62a8e5, 0.9);
        badgeTxt.setText(`${meta.poleCode} · ${meta.structureCode}`).setColor('#d8ecff');
      }
    }
  }

  private candidates(): Candidate[] {
    const dyn: Candidate[] = this.npcs.map((n) => ({
      kind: 'npc',
      id: n.def.id,
      label: n.def.name,
      verb: 'Falar com',
      x: n.x,
      y: n.y,
      radius: 46,
      priority: -4,
    }));

    const remoteRides: Candidate[] = this.remotePlayers
      .rideableVehicles()
      .filter((rv) => rv.occupiedSeats < rv.maxPassengers)
      .map((rv) => ({
        kind: 'vehicle',
        id: `ride:${rv.driverId}`,
        label: `${rv.vehicleName} de ${rv.driverName} (${rv.occupiedSeats}/${rv.maxPassengers})`,
        verb: 'Carona em',
        x: rv.x,
        y: rv.y,
        radius: 50,
        priority: 1,
      }));

    return [...dyn, ...this.vehicles.candidates(), ...remoteRides, ...this.staticCandidates];
  }

  private propsFor(kind: string, id: string): { obj: MapObject | undefined; props: Record<string, string | number | boolean> } {
    const pool = kind === 'building' ? this.region.byType.building : this.region.byType.interact;
    const obj = pool.find((o) => o.name === id);
    return { obj, props: obj ? propsOf(obj) : {} };
  }

  private interact(c: Candidate) {
    audio.play('interact');
    gameApi.getWorld();
    switch (c.kind) {
      case 'npc': {
        const npc = this.npcs.find((n) => n.def.id === c.id);
        if (!npc) return;
        npc.freeze(4200, this.player.x, this.player.y);
        this.player.actor.face(directionToward(npc.x - this.player.x, npc.y - this.player.y, this.player.dir));
        this.player.playOneShot('interact');
        if (session.autoDialogue) this.bubble.show(npc.nextLine(), npc.x, npc.y - 60, 4200);
        gameEvents.emit('interact:npc', { npcId: npc.def.id, name: npc.def.name, role: npc.def.role });
        break;
      }
      case 'object':
      case 'building': {
        const { props } = this.propsFor(c.kind, c.id);
        this.player.playOneShot('interact');
        if (c.kind === 'object' && session.autoDialogue && typeof props.info === 'string') {
          this.bubble.show(props.info, this.player.x, this.player.y - 60, 9000);
        }
        const action = String(props.action || (c.id.startsWith('casa') ? 'casa' : c.id));
        gameEvents.emit('interact:object', {
          name: c.id,
          action,
          label: c.label,
          kind: c.kind === 'building' ? 'building' : 'object',
          props: c.kind === 'building' ? { ...props, action } : props,
        });
        if (c.kind === 'building') this.enterBuilding(c.id, c.label, c.x, c.y);
        break;
      }
      case 'structure':
        this.player.playOneShot('interact');
        gameEvents.emit('inspect:structure', { structureId: c.id, label: c.label });
        break;
      case 'pole': {
        const entry = this.poleEntries.find((p) => p.meta.poleId === c.id);
        if (!entry) return;
        this.player.playOneShot('interact');
        gameEvents.emit('inspect:pole', {
          poleId: entry.meta.poleId,
          poleCode: entry.meta.poleCode,
          structureCode: entry.meta.structureCode,
          region: entry.meta.region,
          voltage: entry.meta.voltage,
          circuit: entry.meta.circuit,
          poleSpec: entry.meta.poleSpec,
          defectId: entry.meta.defectId,
          notes: entry.meta.notes,
          label: c.label,
        });
        break;
      }
      case 'vehicle': {
        if (c.id.startsWith('ride:')) {
          const driverId = c.id.slice('ride:'.length);
          const rv = this.remotePlayers.rideableVehicles().find((v) => v.driverId === driverId);
          if (rv && rv.occupiedSeats < rv.maxPassengers) {
            this.vehicles.enterRemoteRide(
              {
                driverId: rv.driverId,
                driverName: rv.driverName,
                vehicleId: rv.vehicleId,
                vehicleName: rv.vehicleName,
                seat: rv.occupiedSeats + 1,
                maxPassengers: rv.maxPassengers,
              },
              rv.x,
              rv.y,
              rv.angle,
            );
          }
        } else {
          this.vehicles.enter(c.id);
        }
        break;
      }
    }
  }

  private onPassengerAction() {
    if (!this.vehicles.isDriving()) return;
    const res = this.vehicles.togglePassengers(this.npcs);
    if (res.added) {
      this.say('player', `${res.added} subiu no veículo (${res.total}/${res.max})!`, 2400);
    } else if (res.removed > 0) {
      this.say('player', `Equipe desembarcou (${res.removed}).`, 2200);
    }
  }

  // ── laço principal ───────────────────────────────────────────
  update(time: number, delta: number) {
    const driving = this.vehicles.isDriving();
    const riding = this.vehicles.isRidingRemote();
    const inVehicle = driving || riding;
    this.touchControls?.setDrivingMode(driving);
    if (typeof document !== 'undefined') document.documentElement.classList.toggle('ew-driving', inVehicle);

    const targetZoom = zoomFor(this.scale.height, this.scale.width, driving);
    const curZoom = this.cameras.main.zoom;
    if (Math.abs(targetZoom - curZoom) > 0.01) {
      const nextZoom = curZoom + (targetZoom - curZoom) * Math.min(1, (delta / 1000) * 6);
      if (Math.abs(targetZoom - nextZoom) <= 0.015) {
        this.cameras.main.setZoom(targetZoom);
        this.lastLayoutZoom = targetZoom;
        this.lighting.layout(this.scale.width, this.scale.height, targetZoom);
      } else {
        this.cameras.main.setZoom(nextZoom);
        if (Math.abs(nextZoom - this.lastLayoutZoom) > 0.04) {
          this.lastLayoutZoom = nextZoom;
          this.lighting.layout(this.scale.width, this.scale.height, nextZoom);
        }
      }
    }

    const locked = this.locks.size > 0 || this.transitioning;
    const physical = readKeys(this.keys);
    const touch = this.touchControls?.read();
    const keys = touch
      ? {
        up: physical.up || touch.up,
        down: physical.down || touch.down,
        left: physical.left || touch.left,
        right: physical.right || touch.right,
        run: physical.run || touch.run,
      }
      : physical;

    if (driving) {
      const physicalMoving = physical.up || physical.down || physical.left || physical.right;
      let directInput: VehicleInput | undefined;
      if (!physicalMoving && touch && !locked) {
        if (touch.driveMode === 'stick') {
          const mag = Math.hypot(touch.analog.x, touch.analog.y);
          if (mag >= 0.18 || touch.gas || touch.brake) {
            directInput = computeStickDriveInput(
              this.vehicles.angle(),
              touch.analog.x,
              touch.analog.y,
              this.vehicles.forwardSpeed(),
              touch.brake,
              touch.gas,
            );
          }
        } else if (touch.gas || touch.brake || touch.steerLeft || touch.steerRight) {
          directInput = {
            accelerate: touch.gas,
            brakeReverse: touch.brake,
            steerLeft: touch.steerLeft,
            steerRight: touch.steerRight,
            handbrake: false,
            lowSpeedAssist: true,
          };
        }
      }
      const bodyRect = this.vehicles.activeBodyRect();
      const posNow = this.vehicles.focus() ?? { x: this.player.x, y: this.player.y };
      const nearPortal = findTriggeredPortal(posNow, bodyRect, this.region.byType.portal, true) !== null;
      this.vehicles.drive(keys, locked, delta, {
        handbrake: keys.run,
        wet: this.rain !== null,
        nearPortal,
        directInput,
      });
    } else if (riding) {
      const driverId = this.vehicles.currentRideDriverId();
      const drv = driverId ? this.remotePlayers.driverPosition(driverId) : null;
      if (drv) {
        this.vehicles.updateRemoteRide(drv.x, drv.y, drv.angle);
        this.cameras.main.centerOn(drv.x, drv.y);
      } else {
        this.vehicles.exit(true);
        this.say('player', 'Você desembarcou porque o motorista saiu do veículo.', 2600);
      }
    } else {
      this.player.drive(keys, locked);
    }

    this.player.update();
    this.vehicles.update(time, delta);
    for (const n of this.npcs) n.update(time, this);
    this.remotePlayers.update(delta);
    this.lighting.update(delta);
    this.rain?.update();

    const fx = this.vehicles.focus() ?? { x: this.player.x, y: this.player.y };
    this.playerTag.setVisible(!inVehicle);
    this.playerTag.setPosition(this.player.x, this.player.y - 47);

    // alvo de interação
    let target: Candidate | null = null;
    if (!locked) {
      target = resolveTarget(
        { x: fx.x, y: fx.y, dir: this.vehicles.heading() ?? this.player.dir },
        inVehicle ? this.vehicles.exitCandidates() : this.candidates(),
      );
    }
    this.setTarget(target);
    if (target && !this.bubble.isShowing()) this.prompt.show(`${target.verb} ${target.label}`, fx.x, fx.y - 66);
    else this.prompt.hide();

    // Agora POIs e Portais funcionam tanto a pé quanto dirigindo veículos!
    if (!riding) this.detectPois(fx.x, fx.y);
    if (!riding && !locked) this.detectPortals(time, fx.x, fx.y, driving);

    if (!locked && !this.transitioning) {
      const movingNow = driving ? this.vehicles.isMoving() : riding ? false : this.player.moving;
      vitals.tick(delta / 1000, { moving: movingNow, running: keys.run && movingNow, driving: inVehicle });
      if (!inVehicle) this.detectHazards(time);
    }

    // passos
    if (!inVehicle && this.player.moving && !locked) {
      this.stepTimer -= delta;
      if (this.stepTimer <= 0) {
        audio.play('step');
        this.stepTimer = keys.run ? 230 : 330;
      }
    } else {
      this.stepTimer = 0;
    }

    this.emitMoved(time);
    this.updateRally(time, fx.x, fx.y);
    this.minimapTimer -= delta;
    if (this.minimapTimer <= 0) {
      this.minimapTimer = 100;
      this.minimap.draw({
        player: { x: fx.x, y: fx.y },
        npcs: this.npcs.map((n) => ({ x: n.x, y: n.y })),
        vehicles: this.vehicles.positions(),
        remote: this.remotePlayers.list(),
      });
    }
  }

  private setTarget(c: Candidate | null) {
    const same =
      (!c && !this.currentTarget) ||
      (c &&
        this.currentTarget &&
        c.kind === this.currentTarget.kind &&
        c.id === this.currentTarget.id &&
        c.verb === this.currentTarget.verb);
    const label = !c
      ? 'Ação'
      : c.kind === 'vehicle'
        ? this.vehicles.isInAnyVehicle()
          ? 'Sair'
          : c.verb.startsWith('Carona')
            ? 'Carona'
            : 'Dirigir'
        : c.verb === 'Falar com'
          ? 'Falar'
          : c.verb === 'Manutenção em'
            ? 'Reparar'
            : c.verb === 'Inspecionar'
              ? 'Ver'
              : c.verb.split(' ')[0]!;
    this.touchControls?.setActionLabel(label, c ? `${c.verb} ${c.label}` : 'Ação contextual');
    if (same) return;
    this.currentTarget = c;
    gameEvents.emit('target:changed', { target: c ? { kind: c.kind, id: c.id, label: c.label, verb: c.verb } : null });
  }

  private detectHazards(time: number) {
    for (const d of this.region.byType.decor) {
      if (d.name !== 'cabo_caido' && d.name !== 'poste_danificado') continue;
      const cx = d.x + d.width / 2;
      const cy = d.y + d.height / 2;
      const rx = Math.max(36, d.width / 2 + 12);
      const ry = Math.max(32, d.height / 2 + 12);
      if (Math.abs(this.player.x - cx) <= rx && Math.abs(this.player.y - cy) <= ry) {
        if (vitals.damage(16, 'Área de risco sem isolamento', time)) {
          audio.play('hurt');
          this.cameras.main.flash(200, 230, 50, 50);
          this.say('player', 'Cuidado! Área de risco sem isolamento!', 3000);
        }
        return;
      }
    }
  }

  private onInteractKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || this.locks.size > 0 || this.transitioning) return;
    this.performInteraction();
  };

  private onHornKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || this.locks.size > 0 || this.transitioning) return;
    if (this.vehicles.isDriving()) this.vehicles.honk();
  };

  private onPassengerKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || this.locks.size > 0 || this.transitioning) return;
    if (this.vehicles.isDriving()) this.onPassengerAction();
  };

  private performInteraction() {
    if (this.locks.size > 0 || this.transitioning) return;
    if (this.vehicles.isInAnyVehicle()) {
      this.vehicles.exit();
      return;
    }
    if (this.currentTarget) this.interact(this.currentTarget);
  }

  private enterBuilding(buildingId: string, label: string, doorX: number, doorY: number) {
    if (this.transitioning) return;
    this.transitioning = true;
    audio.play('door');
    this.player.stop();
    this.cameras.main.fadeOut(220, 10, 20, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('interior', {
        region: this.region.id,
        buildingId,
        label,
        returnPos: { x: doorX, y: doorY + 18, dir: 'down' as const },
      });
    });
  }

  private detectPois(px: number, py: number) {
    const fy = py - 2;
    const now = new Set<string>();
    for (const poi of this.region.byType.poi) {
      if (pointInRect(px, fy, { x: poi.x, y: poi.y, w: poi.width, h: poi.height })) now.add(poi.name);
    }
    for (const name of now) {
      if (!this.poiInside.has(name)) {
        const poi = this.region.byType.poi.find((p) => p.name === name)!;
        gameEvents.emit('poi:enter', { name, label: String(propsOf(poi).label ?? name), region: this.region.id });
      }
    }
    for (const name of this.poiInside) {
      if (!now.has(name)) {
        const poi = this.region.byType.poi.find((p) => p.name === name)!;
        gameEvents.emit('poi:exit', { name, label: String(propsOf(poi).label ?? name), region: this.region.id });
      }
    }
    this.poiInside = now;
  }

  private detectPortals(time: number, px: number, py: number, inVehicle: boolean) {
    if (this.transitioning || time - this.arrivedAt < 1200) return;
    const bodyRect = inVehicle ? this.vehicles.activeBodyRect() : null;
    const p = findTriggeredPortal({ x: px, y: py - 2 }, bodyRect, this.region.byType.portal, inVehicle);
    if (!p) return;
    const pr = propsOf(p);
    this.changeRegion(String(pr.to) as RegionId, String(pr.spawn ?? 'default'));
  }

  private currentVehiclePacket(): RemoteVehicleState | null {
    if (this.vehicles.isDriving()) {
      const id = this.vehicles.currentId();
      if (!id) return null;
      return { id, angle: Number(this.vehicles.angle().toFixed(2)), role: 'driver', seat: 0 };
    }
    if (this.vehicles.isRidingRemote()) {
      const id = this.vehicles.currentId();
      const driverId = this.vehicles.currentRideDriverId();
      if (!id || !driverId) return null;
      return {
        id,
        angle: Number(this.vehicles.angle().toFixed(2)),
        role: 'passenger',
        seat: this.vehicles.currentRideSeat(),
        driverId,
      };
    }
    return null;
  }

  private emitMoved(time: number) {
    const l = this.lastEmit;
    const fx = this.vehicles.focus() ?? { x: this.player.x, y: this.player.y };
    const moving = this.vehicles.isDriving() ? this.vehicles.isMoving() : this.player.moving;
    const vehicle = this.currentVehiclePacket();
    const vKey = vehicle ? `${vehicle.id}:${vehicle.role}:${vehicle.angle}` : '';
    const moved = Math.abs(fx.x - l.x) >= 1 || Math.abs(fx.y - l.y) >= 1;
    if ((moved || moving !== l.moving || vKey !== l.vKey) && time - l.t >= 50) {
      this.lastEmit = { x: fx.x, y: fx.y, moving, vKey, t: time };
      gameEvents.emit('player:moved', {
        x: Math.round(fx.x),
        y: Math.round(fx.y),
        dir: this.vehicles.heading() ?? this.player.dir,
        moving,
        region: this.region.id,
        vehicle,
      });
    }
  }

  // ── WorldController (API para a etapa 2) ─────────────────────
  regionId() { return this.region.id; }

  snapshot(): PlayerSnapshot & { vehicleTelemetry?: ReturnType<VehicleSystem['telemetry']> } {
    const f = this.vehicles.focus();
    return {
      x: f?.x ?? this.player.x,
      y: f?.y ?? this.player.y,
      dir: this.vehicles.heading() ?? this.player.dir,
      moving: this.vehicles.isDriving() ? this.vehicles.isMoving() : this.player.moving,
      vehicleId: this.vehicles.currentId(),
      vehicleTelemetry: this.vehicles.telemetry(),
    };
  }

  lockInput(reason: string) {
    this.locks.add(reason);
    this.syncLock();
  }
  unlockInput(reason: string) {
    this.locks.delete(reason);
    this.syncLock();
  }
  isInputLocked() { return this.locks.size > 0; }
  private syncLock() {
    if (this.input.keyboard) this.input.keyboard.enabled = this.locks.size === 0;
    if (this.locks.size > 0) this.input.keyboard?.resetKeys();
    this.touchControls?.setEnabled(this.locks.size === 0 && !this.transitioning);
    gameEvents.emit('input:lock-changed', { locked: this.locks.size > 0, reasons: [...this.locks] });
  }

  private startRallyRace(official: boolean, windowKey: string) {
    if (this.region.id !== 'vila') return;
    if (!this.vehicles.isDriving()) {
      if (this.vehicles.isRidingRemote()) this.vehicles.exit(true);
      this.vehicles.enter('caminhonete');
    }
    this.vehicles.positionActiveVehicle(28 * TILE_SIZE, 23 * TILE_SIZE, Math.PI / 2);
    this.rally = { active: true, idx: 0, startedAt: performance.now(), official, windowKey };
    this.rallyGfx ??= this.add.graphics().setDepth(DEPTH.prompt - 2);
    if (!this.rallyHudEl && typeof document !== 'undefined') {
      const root = document.getElementById('ui-root') ?? document.body;
      this.rallyHudEl = document.createElement('div');
      this.rallyHudEl.className = 'ew-rally-hud';
      root.appendChild(this.rallyHudEl);
    }
    audio.play('interact');
    this.say('player', '🚚 Largada do Rally! Siga pelos 6 checkpoints!', 2800);
  }

  private stopRally(notifyAbort = false) {
    const cur = this.rally;
    this.rally = null;
    this.rallyGfx?.clear();
    this.rallyHudEl?.remove();
    this.rallyHudEl = null;
    if (notifyAbort && cur) {
      gameEvents.emit('tournament:race-finished', {
        elapsedMs: 0,
        score: 0,
        official: cur.official,
        windowKey: cur.windowKey,
        aborted: true,
      });
    }
  }

  private updateRally(time: number, px: number, py: number) {
    if (!this.rally || !this.rally.active) return;
    const cp = VILA_RALLY_CHECKPOINTS[this.rally.idx];
    if (!cp) return;

    const tx = cp.tx * TILE_SIZE + TILE_SIZE / 2;
    const ty = cp.ty * TILE_SIZE + TILE_SIZE / 2;
    const dist = Math.hypot(tx - px, ty - py);
    const elapsedMs = Math.max(0, performance.now() - this.rally.startedAt);

    // Atualiza anel pulsante no checkpoint + seta de direção ao redor do veículo
    if (this.rallyGfx) {
      this.rallyGfx.clear();
      const pulse = 30 + Math.sin(time * 0.009) * 6;
      this.rallyGfx.lineStyle(4, 0xf2b705, 0.95).strokeCircle(tx, ty, pulse);
      this.rallyGfx.fillStyle(0x2bb673, 0.25).fillCircle(tx, ty, 22);
      const ang = Math.atan2(ty - py, tx - px);
      const ax = px + Math.cos(ang) * 44;
      const ay = py + Math.sin(ang) * 44;
      const tipX = ax + Math.cos(ang) * 14;
      const tipY = ay + Math.sin(ang) * 14;
      const lX = ax + Math.cos(ang + 2.4) * 10;
      const lY = ay + Math.sin(ang + 2.4) * 10;
      const rX = ax + Math.cos(ang - 2.4) * 10;
      const rY = ay + Math.sin(ang - 2.4) * 10;
      this.rallyGfx.fillStyle(0xf2b705, 0.95).fillTriangle(tipX, tipY, lX, lY, rX, rY);
    }

    if (this.rallyHudEl) {
      const sec = (elapsedMs / 1000).toFixed(1);
      this.rallyHudEl.innerHTML = '';
      const txtSpan = document.createElement('span');
      txtSpan.textContent = `🚚 CP ${cp.index}/${VILA_RALLY_CHECKPOINTS.length} (${cp.label}) · ${sec}s`;
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancelar';
      cancelBtn.onclick = () => this.stopRally(true);
      this.rallyHudEl.append(txtSpan, cancelBtn);
    }

    if (dist <= 78) {
      this.rally.idx++;
      if (this.rally.idx >= VILA_RALLY_CHECKPOINTS.length) {
        const score = Math.max(300, Math.round(2500 - elapsedMs / 40));
        const result = {
          elapsedMs: Math.round(elapsedMs),
          score,
          official: this.rally.official,
          windowKey: this.rally.windowKey,
        };
        this.stopRally(false);
        gameEvents.emit('tournament:race-finished', result);
      } else {
        audio.play('success');
        const nextCp = VILA_RALLY_CHECKPOINTS[this.rally.idx]!;
        this.say('player', `✓ CP ${cp.index}/6! Próximo: ${nextCp.label}`, 1600);
      }
    }
  }

  playAnim(anim: OneShot, ms = 0) {
    if (anim === 'celebrate') audio.play('success');
    if (anim === 'alert') audio.play('error');
    this.player.playOneShot(anim, ms);
  }

  say(who: 'player' | `npc:${string}` | `remote:${string}`, text: string, ms = 4000) {
    if (who === 'player') {
      const f = this.vehicles.focus() ?? { x: this.player.x, y: this.player.y };
      this.bubble.show(text, f.x, f.y - 58, ms);
    } else if (who.startsWith('npc:')) {
      const n = this.npcs.find((x) => x.def.id === who.slice(4));
      if (n) this.bubble.show(text, n.x, n.y - 60, ms);
    } else {
      this.remotePlayers.say(who.slice(7), text, ms);
    }
  }

  teleport(to: string | { x: number; y: number }) {
    this.vehicles.exit(true);
    const p = typeof to === 'string' ? findSpawn(this.region, to) : to;
    this.player.setPosition(p.x, p.y);
    this.cameras.main.centerOn(p.x, p.y);
  }

  changeRegion(region: RegionId, spawn = 'default') {
    if (this.transitioning) return;
    this.transitioning = true;
    audio.play('door');
    const carryVehicle = this.vehicles.isDriving() ? this.vehicles.exportCarry() : null;
    if (this.vehicles.isInAnyVehicle()) this.vehicles.exit(true);
    const from = this.region.id;
    gameEvents.emit('portal:use', { from, to: region, spawn });
    this.player.stop();
    this.cameras.main.fadeOut(280, 10, 20, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      session.region = region;
      session.spawn = spawn;
      this.scene.restart({ region, spawn, from, carryVehicle } satisfies WorldInit);
    });
  }

  applyAppearance(a: CharacterAppearance) {
    session.appearance = sanitizeAppearance(a);
    this.player.applyAppearance(session.appearance, this);
  }

  setNpcMarker(npcId: string, marker: NpcMarker) {
    this.npcs.find((n) => n.def.id === npcId)?.setMarker(marker);
  }

  npcList(): NpcSnapshot[] {
    return this.npcs.map((n) => ({ id: n.def.id, name: n.def.name, role: n.def.role, x: Math.round(n.x), y: Math.round(n.y), missions: [...n.def.missions] }));
  }

  poiList() {
    return this.region.byType.poi.map((p) => ({ name: p.name, label: String(propsOf(p).label ?? p.name), x: p.x, y: p.y, w: p.width, h: p.height }));
  }

  targetInfo(): InteractionTargetInfo | null {
    const c = this.currentTarget;
    return c ? { kind: c.kind, id: c.id, label: c.label, verb: c.verb } : null;
  }

  exitVehicle() { this.vehicles.exit(); }

  setTime(t: number | null) {
    if (t === null) session.timeFrozen = false;
    else { session.time = t; session.timeFrozen = true; }
  }

  setRain(on: boolean | null) {
    session.rainOverride = on;
    if (this.rain) { this.rain.destroy(); this.rain = null; }
    if (on ?? this.region.meta.ambient === 'chuva') this.rain = new Rain(this, () => this.lighting.lightning());
  }

  /** Fachada tipada entregue à etapa 2 (ver core/gameApi.ts). */
  controller(): WorldController {
    return {
      region: () => this.region.id,
      player: () => this.snapshot(),
      lockInput: (r) => this.lockInput(r),
      unlockInput: (r) => this.unlockInput(r),
      isInputLocked: () => this.isInputLocked(),
      playAnim: (a, ms) => this.playAnim(a, ms),
      say: (w, t, ms) => this.say(w, t, ms),
      teleport: (to) => this.teleport(to),
      changeRegion: (r, sp) => this.changeRegion(r, sp),
      applyAppearance: (a) => this.applyAppearance(a),
      setNpcMarker: (id, m) => this.setNpcMarker(id, m),
      npcs: () => this.npcList(),
      pois: () => this.poiList(),
      target: () => this.targetInfo(),
      exitVehicle: () => this.exitVehicle(),
      setTime: (t) => this.setTime(t),
      setRain: (o) => this.setRain(o),
      remote: this.remote,
    };
  }
}
