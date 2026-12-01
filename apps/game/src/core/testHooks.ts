import type Phaser from 'phaser';
import type { RegionId } from '@energia/shared';
import { gameEvents, type GameEvents, type InteractionTargetInfo } from './events';
import { gameApi, type NpcSnapshot, type PlayerSnapshot } from './gameApi';
import { session } from './session';
import { vitals } from './vitals';

export interface HookableScene {
  readonly sceneKind: 'world' | 'interior';
  cameras: { main: Phaser.Cameras.Scene2D.Camera };
  textures: { getTextureKeys(): string[] };
  snapshot(): PlayerSnapshot;
  targetInfo(): InteractionTargetInfo | null;
  npcList(): NpcSnapshot[];
  isInputLocked(): boolean;
  regionId(): RegionId;
  interiorInfo?(): { id: string; label: string; kind: string } | null;
}

/**
 * Ganchos de teste (window.__ENERGIA__): leitura de estado para Playwright. Só existem em DEV
 * ou com ?test=1 (ver testHooksEnabled). Não alteram regras do jogo, exceto `teleport` (útil em E2E).
 */
export interface LoggedEvent { name: keyof GameEvents; payload: unknown; t: number }

export interface EnergiaHooks {
  ready: boolean;
  events: LoggedEvent[];
  state(): unknown;
  clearEvents(): void;
  api: typeof gameApi;
  vitals: typeof vitals;
}

declare global {
  interface Window { __ENERGIA__?: EnergiaHooks }
}

const log: LoggedEvent[] = [];
let subscribed = false;

function subscribe() {
  if (subscribed) return;
  subscribed = true;
  gameEvents.onAny((name, payload) => {
    if (name === 'player:moved') return; // ruidoso: use state()
    log.push({ name, payload, t: Math.round(performance.now()) });
    if (log.length > 300) log.shift();
  });
}

export function installTestHooks(scene: HookableScene | null) {
  subscribe();
  const hooks: EnergiaHooks = {
    ready: true,
    events: log,
    clearEvents: () => { log.length = 0; },
    api: gameApi,
    vitals,
    state: () => {
      if (!scene) return { scene: 'none', vitals: vitals.snapshot() };
      const cam = scene.cameras.main;
      const p = scene.snapshot();
      return {
        scene: scene.sceneKind,
        region: scene.regionId(),
        interior: scene.interiorInfo?.() ?? null,
        player: p,
        vitals: vitals.snapshot(),
        target: scene.targetInfo(),
        npcs: scene.npcList(),
        camera: { scrollX: Math.round(cam.scrollX), scrollY: Math.round(cam.scrollY), zoom: cam.zoom, width: cam.width, height: cam.height, midX: Math.round(cam.midPoint.x), midY: Math.round(cam.midPoint.y) },
        vehicle: p.vehicleId,
        inputLocked: scene.isInputLocked(),
        time: session.time,
        textures: scene.textures.getTextureKeys().length,
      };
    },
  };
  window.__ENERGIA__ = hooks;
}

/** Disponível já no título/boot (sem mundo). */
export function installBootHooks() {
  installTestHooks(null);
  if (window.__ENERGIA__) window.__ENERGIA__.ready = false;
}
