import Phaser from 'phaser';
import { NPCS, TILE_SIZE, getRegionMeta, sanitizeAppearance } from '@energia/game-core';
import type { CharacterAppearance, Direction, RegionId } from '@energia/shared';
import { generateInteriorProp, generateInteriorRoom, interiorPropTextureKey } from '../art/interiors';
import { addRasterTexture } from '../art/phaserTextures';
import { audio } from '../audio/AudioService';
import type { CollisionMap } from '../core/collision';
import { testHooksEnabled } from '../core/config';
import { gameEvents, type InteractionTargetInfo } from '../core/events';
import { gameApi, type NpcSnapshot, type PlayerSnapshot, type RemoteApi, type WorldController } from '../core/gameApi';
import { directionToward } from '../core/input';
import { pointInRect, resolveTarget, type Candidate } from '../core/interaction';
import {
  buildInteriorCandidates,
  buildInteriorCollision,
  buildInteriorSpec,
  type InteriorProp,
  type InteriorSpec,
} from '../core/interiors';
import { session } from '../core/session';
import { installTestHooks } from '../core/testHooks';
import { vitals } from '../core/vitals';
import { InteriorHud } from '../world/BuildingInterior';
import type { OneShot } from '../world/CharacterActor';
import { TouchControls } from '../ui/shell/touchControls';
import { DEPTH } from '../world/depths';
import { NpcActor } from '../world/NpcActor';
import { Bubble, NameTag, PromptView } from '../world/Overlays';
import { Player, readKeys, type PlayerKeys } from '../world/Player';
import { zoomFor } from './WorldScene';

const NOOP_REMOTE: RemoteApi = {
  add: () => {},
  move: () => {},
  setAppearance: () => {},
  say: () => {},
  play: () => {},
  remove: () => {},
  clear: () => {},
  list: () => [],
};

export interface InteriorInit {
  region: RegionId;
  buildingId: string;
  label: string;
  returnPos: { x: number; y: number; dir?: Direction };
}

/**
 * Cena jogável do interior de um edifício: o personagem anda em 4 direções,
 * colide com paredes e mobiliário, interage com objetos e sai pelo tapete da porta.
 */
export class InteriorScene extends Phaser.Scene {
  readonly sceneKind = 'interior' as const;
  private initData!: InteriorInit;
  private spec!: InteriorSpec;
  private collision!: CollisionMap;
  private player!: Player;
  private playerTag!: NameTag;
  private keys!: PlayerKeys;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private candidates: Candidate[] = [];
  private npcs: NpcActor[] = [];
  private propById = new Map<string, InteriorProp>();
  private currentTarget: Candidate | null = null;
  private prompt!: PromptView;
  private bubble!: Bubble;
  private hud: InteriorHud | null = null;
  private touchControls: TouchControls | null = null;
  private locks = new Set<string>();
  private exiting = false;
  private arrivedAt = 0;
  private leftExitZone = false;
  private stepTimer = 0;
  private lastEmit = { x: -1, y: -1, moving: false, t: 0 };

  constructor() {
    super('interior');
  }

  init(data: InteriorInit) {
    this.initData = data;
    this.locks = new Set();
    this.npcs = [];
    this.exiting = false;
    this.leftExitZone = false;
    this.currentTarget = null;
    this.propById = new Map();
    this.stepTimer = 0;
    this.lastEmit = { x: -1, y: -1, moving: false, t: 0 };
  }

  create() {
    const { region, buildingId, label } = this.initData;
    session.region = region;
    this.spec = buildInteriorSpec(region, buildingId, label);
    this.collision = buildInteriorCollision(this.spec);
    this.candidates = buildInteriorCandidates(this.spec);
    for (const p of this.spec.props) this.propById.set(p.id, p);

    const roomKey = `interior_room:${region}:${buildingId}`;
    if (!this.textures.exists(roomKey)) {
      addRasterTexture(this, roomKey, generateInteriorRoom(this.spec));
    }
    this.add.image(0, 0, roomKey).setOrigin(0, 0).setDepth(DEPTH.ground);

    for (const prop of this.spec.props) {
      const pKey = interiorPropTextureKey(prop.kind, prop.tw, prop.th, this.spec.accentColor);
      if (!this.textures.exists(pKey)) {
        addRasterTexture(this, pKey, generateInteriorProp(prop, this.spec.accentColor));
      }
      const px = prop.tx * TILE_SIZE;
      const py = prop.ty * TILE_SIZE;
      const depth = prop.kind === 'rug'
        ? DEPTH.ground + 10
        : prop.ty <= 1
          ? DEPTH.ground + 20
          : py + prop.th * TILE_SIZE;
      this.add.image(px, py, pKey).setOrigin(0, 0).setDepth(depth);
    }

    this.physics.world.setBounds(0, 0, this.collision.widthPx, this.collision.heightPx);
    this.solids = this.physics.add.staticGroup();
    for (const r of this.collision.rects) {
      this.solids.add(this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h));
    }
    this.solids.refresh();

    this.player = new Player(this, this.spec.spawn.x, this.spec.spawn.y, session.appearance);
    this.player.actor.face('up');
    this.player.sprite.setCollideWorldBounds(true);
    this.physics.add.collider(this.player.sprite, this.solids);
    this.playerTag = new NameTag(this, session.nickname, 0xffffff, 0xf2b705);
    this.playerTag.setPosition(this.player.x, this.player.y - 47);

    // NPCs alocados dentro deste edifício (ex.: Dra. Bel no Consultório Médico)
    for (const def of NPCS.filter((n) => n.region === region && n.interior === buildingId)) {
      this.npcs.push(new NpcActor(this, def, this.collision));
    }
    const npcSprites = this.npcs.map((n) => n.actor.sprite);
    if (npcSprites.length) {
      this.physics.add.collider(this.player.sprite, npcSprites);
      this.physics.add.collider(npcSprites, this.solids);
      for (const n of this.npcs) n.actor.sprite.setCollideWorldBounds(true);
    }

    const cam = this.cameras.main;
    cam.setBackgroundColor(0x0a141c);
    this.layoutCamera(this.scale.width, this.scale.height);
    cam.startFollow(this.player.sprite, true, 0.14, 0.14);
    cam.roundPixels = true;

    this.keys = this.makeKeys();
    this.input.keyboard!.on('keydown-E', this.onInteractKeyDown);
    this.input.keyboard!.on('keydown-ESC', this.onEscKeyDown);
    this.game.canvas.tabIndex = 0;
    this.game.canvas.setAttribute('aria-label', `Interior: ${this.spec.label}`);
    this.game.canvas.focus();
    this.input.on('pointerdown', () => this.game.canvas.focus());

    this.prompt = new PromptView(this);
    this.bubble = new Bubble(this);

    const root = document.getElementById('ui-root') ?? document.body;
    const regionMeta = getRegionMeta(region);
    this.hud = new InteriorHud(
      root,
      { label: this.spec.label, subtitle: this.spec.subtitle, regionName: regionMeta.name },
      () => this.exitToWorld(),
    );
    this.touchControls = new TouchControls(root, () => {
      if (!this.exiting && this.locks.size === 0 && this.currentTarget) this.interact(this.currentTarget);
    });

    this.scale.on('resize', this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());

    gameApi.registerWorld(this.controller());
    if (testHooksEnabled()) installTestHooks(this);

    cam.fadeIn(220, 10, 20, 28);
    this.arrivedAt = this.time.now;
    gameEvents.emit('scene:changed', { scene: 'interior' });
    gameEvents.emit('interior:enter', {
      buildingId: this.spec.buildingId,
      label: this.spec.label,
      kind: this.spec.kind,
      region,
    });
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
    this.layoutCamera(size.width, size.height);
  };

  private layoutCamera(width: number, height: number) {
    const cam = this.cameras.main;
    const z = zoomFor(height);
    cam.setZoom(z);
    const viewW = width / z;
    const viewH = height / z;
    const roomW = this.collision.widthPx;
    const roomH = this.collision.heightPx;
    const bx = roomW <= viewW ? -(viewW - roomW) / 2 : 0;
    const by = roomH <= viewH ? -(viewH - roomH) / 2 : 0;
    cam.setBounds(bx, by, Math.max(roomW, viewW), Math.max(roomH, viewH));
    cam.centerOn(this.player.x, this.player.y);
  }

  private teardown() {
    this.scale.off('resize', this.onResize, this);
    gameApi.registerWorld(null);
    this.hud?.destroy();
    this.hud = null;
    this.touchControls?.destroy();
    this.touchControls = null;
    this.bubble?.hide();
    this.prompt?.destroy();
    this.playerTag?.destroy();
    this.input.keyboard?.off('keydown-E', this.onInteractKeyDown);
    this.input.keyboard?.off('keydown-ESC', this.onEscKeyDown);
    this.input.keyboard?.removeAllKeys(true);
  }

  private onInteractKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || this.exiting || this.locks.size > 0 || !this.currentTarget) return;
    this.interact(this.currentTarget);
  };

  private onEscKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || this.exiting || this.locks.size > 0) return;
    this.exitToWorld();
  };

  private interact(c: Candidate) {
    if (c.id === 'exit') {
      this.exitToWorld();
      return;
    }
    audio.play('interact');
    if (c.kind === 'npc') {
      const npc = this.npcs.find((n) => n.def.id === c.id);
      if (!npc) return;
      npc.freeze(4200, this.player.x, this.player.y);
      this.player.actor.face(directionToward(npc.x - this.player.x, npc.y - this.player.y, this.player.dir));
      this.player.playOneShot('interact');
      if (session.autoDialogue) this.bubble.show(npc.nextLine(), npc.x, npc.y - 60, 4200);
      gameEvents.emit('interact:npc', { npcId: npc.def.id, name: npc.def.name, role: npc.def.role });
      return;
    }
    const prop = this.propById.get(c.id);
    this.player.actor.face(directionToward(c.x - this.player.x, c.y - this.player.y, this.player.dir));
    this.player.playOneShot('interact');
    const info = prop?.info ?? `${c.label}: item ilustrativo deste ambiente.`;
    if (session.autoDialogue) this.bubble.show(info, this.player.x, this.player.y - 60, 6500);
    gameEvents.emit('interact:object', {
      name: c.id,
      action: prop?.action ?? c.id,
      label: c.label,
      kind: 'object',
      props: {
        ...(prop?.action ? { action: prop.action } : {}),
        ...(prop?.info ? { info: prop.info } : {}),
        buildingId: this.spec.buildingId,
      },
    });
  }

  exitToWorld() {
    if (this.exiting) return;
    this.exiting = true;
    this.player.stop();
    audio.play('door');
    gameEvents.emit('interior:exit', {
      buildingId: this.spec.buildingId,
      label: this.spec.label,
      region: this.spec.regionId,
    });
    this.cameras.main.fadeOut(220, 10, 20, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('world', {
        region: this.initData.region,
        spawn: session.spawn,
        returnPos: this.initData.returnPos,
      });
    });
  }

  update(time: number, delta: number) {
    if (this.exiting) return;
    const locked = this.locks.size > 0;
    const physical = readKeys(this.keys);
    const touch = this.touchControls?.read();
    const keys = touch ? {
      up: physical.up || touch.up,
      down: physical.down || touch.down,
      left: physical.left || touch.left,
      right: physical.right || touch.right,
      run: physical.run || touch.run,
    } : physical;
    this.player.drive(keys, locked);
    this.player.update();
    for (const n of this.npcs) n.update(time, this);
    this.playerTag.setPosition(this.player.x, this.player.y - 47);

    if (!locked) {
      vitals.tick(delta / 1000, {
        moving: this.player.moving,
        running: keys.run && this.player.moving,
        driving: false,
        resting: this.spec.kind === 'consultorio',
      });
    }

    const dynNpcs: Candidate[] = this.npcs.map((n) => ({
      kind: 'npc',
      id: n.def.id,
      label: n.def.name,
      verb: 'Falar com',
      x: n.x,
      y: n.y,
      radius: 46,
      priority: 3,
    }));
    const target = locked
      ? null
      : resolveTarget({ x: this.player.x, y: this.player.y, dir: this.player.dir }, [...dynNpcs, ...this.candidates]);
    this.setTarget(target);
    if (target && !this.bubble.isShowing()) {
      this.prompt.show(`${target.verb} ${target.label}`, this.player.x, this.player.y - 66);
    } else {
      this.prompt.hide();
    }

    if (this.player.moving && !locked) {
      this.stepTimer -= delta;
      if (this.stepTimer <= 0) {
        audio.play('step');
        this.stepTimer = keys.run ? 230 : 330;
      }
    } else {
      this.stepTimer = 0;
    }

    const atExit = pointInRect(this.player.x, this.player.y - 2, this.spec.exitZone);
    if (!atExit) this.leftExitZone = true;
    if (!locked && this.leftExitZone && time - this.arrivedAt >= 450 && atExit) {
      this.exitToWorld();
      return;
    }

    this.emitMoved(time);
  }

  private setTarget(c: Candidate | null) {
    const same =
      (!c && !this.currentTarget) ||
      (c && this.currentTarget && c.kind === this.currentTarget.kind && c.id === this.currentTarget.id);
    if (same) return;
    this.currentTarget = c;
    const actionLabel = !c
      ? 'Ação'
      : c.id === 'exit'
        ? 'Sair'
        : c.verb === 'Falar com'
          ? 'Falar'
          : c.verb.split(' ')[0]!;
    this.touchControls?.setActionLabel(
      actionLabel,
      c ? (c.id === 'exit' ? 'Sair do interior' : `${c.verb} ${c.label}`) : 'Ação contextual',
    );
    gameEvents.emit('target:changed', {
      target: c ? { kind: c.kind, id: c.id, label: c.label, verb: c.verb } : null,
    });
  }

  private emitMoved(time: number) {
    const l = this.lastEmit;
    const moved = Math.abs(this.player.x - l.x) >= 1 || Math.abs(this.player.y - l.y) >= 1;
    if ((moved || this.player.moving !== l.moving) && time - l.t >= 50) {
      this.lastEmit = { x: this.player.x, y: this.player.y, moving: this.player.moving, t: time };
      gameEvents.emit('player:moved', {
        x: Math.round(this.player.x),
        y: Math.round(this.player.y),
        dir: this.player.dir,
        moving: this.player.moving,
        region: this.spec.regionId,
      });
    }
  }

  // ── HookableScene / WorldController ──────────────────────────
  regionId() {
    return this.spec.regionId;
  }

  interiorInfo() {
    return { id: this.spec.buildingId, label: this.spec.label, kind: this.spec.kind };
  }

  snapshot(): PlayerSnapshot {
    return {
      x: this.player.x,
      y: this.player.y,
      dir: this.player.dir,
      moving: this.player.moving,
      vehicleId: null,
    };
  }

  npcList(): NpcSnapshot[] {
    return this.npcs.map((n) => ({
      id: n.def.id,
      name: n.def.name,
      role: n.def.role,
      x: Math.round(n.x),
      y: Math.round(n.y),
      missions: [...n.def.missions],
    }));
  }
  poiList() { return []; }

  targetInfo(): InteractionTargetInfo | null {
    const c = this.currentTarget;
    return c ? { kind: c.kind, id: c.id, label: c.label, verb: c.verb } : null;
  }

  isInputLocked() { return this.locks.size > 0; }

  private lockInput(reason: string) {
    this.locks.add(reason);
    this.syncLock();
  }

  private unlockInput(reason: string) {
    this.locks.delete(reason);
    this.syncLock();
  }

  private syncLock() {
    if (this.input.keyboard) this.input.keyboard.enabled = this.locks.size === 0;
    if (this.locks.size > 0) this.input.keyboard?.resetKeys();
    this.touchControls?.setEnabled(this.locks.size === 0 && !this.exiting);
    gameEvents.emit('input:lock-changed', { locked: this.locks.size > 0, reasons: [...this.locks] });
  }

  private controller(): WorldController {
    return {
      region: () => this.spec.regionId,
      player: () => this.snapshot(),
      lockInput: (r) => this.lockInput(r),
      unlockInput: (r) => this.unlockInput(r),
      isInputLocked: () => this.isInputLocked(),
      playAnim: (a: OneShot, ms = 0) => {
        if (a === 'celebrate') audio.play('success');
        if (a === 'alert') audio.play('error');
        this.player.playOneShot(a, ms);
      },
      say: (who, text, ms = 4000) => {
        if (who === 'player') this.bubble.show(text, this.player.x, this.player.y - 58, ms);
      },
      teleport: (to) => {
        const p = typeof to === 'string' ? this.spec.spawn : to;
        this.player.setPosition(p.x, p.y);
        this.cameras.main.centerOn(p.x, p.y);
      },
      changeRegion: (r, sp = 'default') => {
        if (this.exiting) return;
        this.exiting = true;
        session.region = r;
        session.spawn = sp;
        this.scene.start('world', { region: r, spawn: sp });
      },
      applyAppearance: (a: CharacterAppearance) => {
        session.appearance = sanitizeAppearance(a);
        this.player.applyAppearance(session.appearance, this);
      },
      setNpcMarker: () => {},
      npcs: () => [],
      pois: () => [],
      target: () => this.targetInfo(),
      exitVehicle: () => {},
      setTime: (t) => {
        if (t === null) session.timeFrozen = false;
        else { session.time = t; session.timeFrozen = true; }
      },
      setRain: (o) => { session.rainOverride = o; },
      remote: NOOP_REMOTE,
    };
  }
}
