import Phaser from 'phaser';
import { NPCS, TILE_SIZE, buildAllMaps, type MapObject } from '@energia/game-core';
import type { CharacterAppearance, Direction, RegionId } from '@energia/shared';
import { audio } from '../audio/AudioService';
import { buildCollision, footRect, type CollisionMap } from '../core/collision';
import { gameEvents, type InteractionTargetInfo } from '../core/events';
import { gameApi, type NpcSnapshot, type PlayerSnapshot, type WorldController } from '../core/gameApi';
import { directionToward } from '../core/input';
import { buildingDoorCandidate, resolveTarget, pointInRect, type Candidate } from '../core/interaction';
import { findSpawn, parseRegion, propsOf, type RegionData } from '../core/region';
import { session } from '../core/session';
import { sanitizeAppearance } from '@energia/game-core';
import { testHooksEnabled } from '../core/config';
import { installTestHooks } from '../core/testHooks';
import { vitals } from '../core/vitals';
import type { OneShot } from '../world/CharacterActor';
import { Lighting } from '../world/Lighting';
import { Minimap, showRegionBanner } from '../world/Minimap';
import { NpcActor, type NpcMarker } from '../world/NpcActor';
import { Bubble, NameTag, PromptView } from '../world/Overlays';
import { Player, readKeys, type PlayerKeys } from '../world/Player';
import { RemotePlayers } from '../world/RemotePlayers';
import { TouchControls } from '../ui/shell/touchControls';
import { createRegionView, type RegionView } from '../world/RegionView';
import { Rain } from '../world/Weather';
import { VehicleSystem } from '../world/VehicleSystem';

export interface WorldInit {
  region?: RegionId;
  spawn?: string;
  from?: RegionId | null;
  returnPos?: { x: number; y: number; dir?: Direction };
}

/** Região a partir do mapa Tiled (substituído por assets/maps/<regiao>.json quando existir). */
export function loadRegionData(scene: Phaser.Scene, id: RegionId): RegionData {
  const override = scene.cache.json.get(`mapfile:${id}`) as Parameters<typeof parseRegion>[1] | undefined;
  return parseRegion(id, override ?? buildAllMaps()[id]);
}

export function zoomFor(height: number): number {
  return Math.max(2, Math.floor(height / 340));
}

export class WorldScene extends Phaser.Scene {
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
  private locks = new Set<string>();
  private currentTarget: Candidate | null = null;
  private poiInside = new Set<string>();
  private transitioning = false;
  private initData: WorldInit = {};
  private stepTimer = 0;
  private lastEmit = { x: -1, y: -1, moving: false, t: 0 };
  private minimapTimer = 0;
  private arrivedAt = 0;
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
    this.vehicles = new VehicleSystem(this, this.region, this.collision, this.solids);
    this.vehicles.attachPlayer(this.player, [...npcSprites]);
    this.buildStaticCandidates();

    // câmera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.region.widthPx, this.region.heightPx);
    cam.setZoom(zoomFor(this.scale.height));
    cam.centerOn(startPos.x, startPos.y);
    cam.startFollow(this.player.sprite, true, 0.12, 0.12);
    cam.setDeadzone(24, 16);
    cam.setBackgroundColor(0x0a141c);
    cam.roundPixels = true;

    // entrada
    this.keys = this.makeKeys();
    this.input.keyboard!.on('keydown-E', this.onInteractKeyDown);
    this.input.keyboard!.on('keydown-H', this.onHornKeyDown);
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
    this.minimap = new Minimap(root);
    this.minimap.setRegion(this.region, meta);
    if (!this.initData.returnPos) showRegionBanner(root, meta.name, meta.subtitle);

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
      gameEvents.on('vitals:fainted', () => {
        if (this.transitioning) return;
        vitals.reviveAtClinic();
        if (this.vehicles.isDriving()) this.vehicles.exit(true);
        this.say('player', 'Exaustão! Indo para o Consultório Médico...', 2400);
        this.enterBuilding('consultorio', 'Consultório Médico', 20 * TILE_SIZE, 9 * TILE_SIZE);
      }),
    );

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
    const z = zoomFor(size.height);
    this.cameras.main.setZoom(z);
    this.lighting.layout(size.width, size.height, z);
  };

  private teardown() {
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
  }

  // ── interação ────────────────────────────────────────────────
  private buildStaticCandidates() {
    const list: Candidate[] = [];
    for (const o of this.region.byType.interact) {
      const p = propsOf(o);
      list.push({ kind: 'object', id: o.name, label: String(p.label ?? o.name), verb: p.info ? 'Ler' : 'Usar', x: o.x + o.width / 2, y: o.y + o.height / 2, rect: { x: o.x, y: o.y, w: o.width, h: o.height }, radius: 26 });
    }
    for (const s of this.region.byType.structure) {
      const p = propsOf(s);
      list.push({ kind: 'structure', id: String(p.structureId ?? s.name), label: String(p.label ?? s.name), verb: 'Inspecionar', x: s.x + s.width / 2, y: s.y + s.height - 10, rect: { x: s.x + s.width / 2 - 24, y: s.y + s.height - 24, w: 48, h: 24 }, radius: 40 });
    }
    for (const b of this.region.byType.building) list.push(buildingDoorCandidate(b));
    this.staticCandidates = list;
  }

  private candidates(): Candidate[] {
    const dyn: Candidate[] = this.npcs.map((n) => ({ kind: 'npc', id: n.def.id, label: n.def.name, verb: 'Falar com', x: n.x, y: n.y, radius: 46, priority: -4 }));
    return [...dyn, ...this.vehicles.candidates(), ...this.staticCandidates];
  }

  private propsFor(kind: string, id: string): { obj: MapObject | undefined; props: Record<string, string | number | boolean> } {
    const pool = kind === 'building' ? this.region.byType.building : this.region.byType.interact;
    const obj = pool.find((o) => o.name === id);
    return { obj, props: obj ? propsOf(obj) : {} };
  }

  private interact(c: Candidate) {
    audio.play('interact');
    gameApi.getWorld(); // mantém a referência ativa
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
        if (c.kind === 'object' && session.autoDialogue && typeof props.info === 'string') this.bubble.show(props.info, this.player.x, this.player.y - 60, 9000);
        const action = String(props.action || (c.id.startsWith('casa') ? 'casa' : c.id));
        gameEvents.emit('interact:object', { name: c.id, action, label: c.label, kind: c.kind === 'building' ? 'building' : 'object', props: c.kind === 'building' ? { ...props, action } : props });
        if (c.kind === 'building') this.enterBuilding(c.id, c.label, c.x, c.y);
        break;
      }
      case 'structure':
        this.player.playOneShot('interact');
        gameEvents.emit('inspect:structure', { structureId: c.id, label: c.label });
        break;
      case 'vehicle':
        this.vehicles.enter(c.id);
        break;
    }
  }

  // ── laço principal ───────────────────────────────────────────
  update(time: number, delta: number) {
    const inVehicle = this.vehicles.isDriving();
    const locked = this.locks.size > 0 || this.transitioning;
    const physical = readKeys(this.keys);
    const touch = this.touchControls?.read();
    const keys = touch ? {
      up: physical.up || touch.up,
      down: physical.down || touch.down,
      left: physical.left || touch.left,
      right: physical.right || touch.right,
      run: physical.run || touch.run,
    } : physical;

    if (inVehicle) {
      this.vehicles.drive(keys, locked, delta, {
        handbrake: keys.run,
        wet: this.rain !== null,
      });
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
    if (!locked) target = resolveTarget({ x: fx.x, y: fx.y, dir: this.player.dir }, inVehicle ? this.vehicles.exitCandidates() : this.candidates());
    this.setTarget(target);
    if (target && !this.bubble.isShowing()) this.prompt.show(`${target.verb} ${target.label}`, fx.x, fx.y - 66);
    else this.prompt.hide();
    if (this.bubble.isShowing() && this.currentTarget === null && !locked) { /* balão segue o tempo próprio */ }
    if (!inVehicle) this.detectPois();
    if (!inVehicle && !locked) this.detectPortals(time);
    if (!locked && !this.transitioning) {
      const movingNow = inVehicle ? this.vehicles.isMoving() : this.player.moving;
      vitals.tick(delta / 1000, { moving: movingNow, running: keys.run && movingNow, driving: inVehicle });
      if (!inVehicle) this.detectHazards(time);
    }

    // passos
    if (!inVehicle && this.player.moving && !locked) {
      this.stepTimer -= delta;
      if (this.stepTimer <= 0) { audio.play('step'); this.stepTimer = keys.run ? 230 : 330; }
    } else this.stepTimer = 0;

    this.emitMoved(time);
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
    const same = (!c && !this.currentTarget) || (c && this.currentTarget && c.kind === this.currentTarget.kind && c.id === this.currentTarget.id && c.verb === this.currentTarget.verb);
    const label = !c
      ? 'Ação'
      : c.kind === 'vehicle'
        ? this.vehicles.isDriving()
          ? 'Sair'
          : 'Dirigir'
        : c.verb === 'Falar com'
          ? 'Falar'
          : c.verb === 'Inspecionar'
            ? 'Ver'
            : c.verb.split(' ')[0]!;
    this.touchControls?.setActionLabel(
      label,
      c ? `${c.verb} ${c.label}` : 'Ação contextual',
    );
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

  private performInteraction() {
    if (this.locks.size > 0 || this.transitioning) return;
    if (this.vehicles.isDriving()) {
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

  private detectPois() {
    const fx = this.player.x, fy = this.player.y - 2;
    const now = new Set<string>();
    for (const poi of this.region.byType.poi) {
      if (pointInRect(fx, fy, { x: poi.x, y: poi.y, w: poi.width, h: poi.height })) now.add(poi.name);
    }
    for (const name of now) if (!this.poiInside.has(name)) {
      const poi = this.region.byType.poi.find((p) => p.name === name)!;
      gameEvents.emit('poi:enter', { name, label: String(propsOf(poi).label ?? name), region: this.region.id });
    }
    for (const name of this.poiInside) if (!now.has(name)) {
      const poi = this.region.byType.poi.find((p) => p.name === name)!;
      gameEvents.emit('poi:exit', { name, label: String(propsOf(poi).label ?? name), region: this.region.id });
    }
    this.poiInside = now;
  }

  private detectPortals(time: number) {
    if (this.transitioning || time - this.arrivedAt < 1200) return;
    const fx = this.player.x, fy = this.player.y - 2;
    for (const p of this.region.byType.portal) {
      if (!pointInRect(fx, fy, { x: p.x, y: p.y, w: p.width, h: p.height })) continue;
      const pr = propsOf(p);
      this.changeRegion(String(pr.to) as RegionId, String(pr.spawn ?? 'default'));
      return;
    }
  }

  private emitMoved(time: number) {
    const l = this.lastEmit;
    const fx = this.vehicles.focus() ?? { x: this.player.x, y: this.player.y };
    const moving = this.vehicles.isDriving() ? this.vehicles.isMoving() : this.player.moving;
    const moved = Math.abs(fx.x - l.x) >= 1 || Math.abs(fx.y - l.y) >= 1;
    if ((moved || moving !== l.moving) && time - l.t >= 50) {
      this.lastEmit = { x: fx.x, y: fx.y, moving, t: time };
      gameEvents.emit('player:moved', { x: Math.round(fx.x), y: Math.round(fx.y), dir: this.vehicles.heading() ?? this.player.dir, moving, region: this.region.id });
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

  playAnim(anim: OneShot, ms = 0) {
    if (anim === 'celebrate') audio.play('success');
    if (anim === 'alert') audio.play('error');
    this.player.playOneShot(anim, ms);
  }

  say(who: 'player' | `npc:${string}` | `remote:${string}`, text: string, ms = 4000) {
    if (who === 'player') this.bubble.show(text, this.player.x, this.player.y - 58, ms);
    else if (who.startsWith('npc:')) {
      const n = this.npcs.find((x) => x.def.id === who.slice(4));
      if (n) this.bubble.show(text, n.x, n.y - 60, ms);
    } else this.remotePlayers.say(who.slice(7), text, ms);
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
    const from = this.region.id;
    gameEvents.emit('portal:use', { from, to: region, spawn });
    this.player.stop();
    this.cameras.main.fadeOut(280, 10, 20, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      session.region = region;
      session.spawn = spawn;
      this.scene.restart({ region, spawn, from } satisfies WorldInit);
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
