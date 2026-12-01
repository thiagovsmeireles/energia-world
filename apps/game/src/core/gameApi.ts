import type Phaser from 'phaser';
import type { CharacterAppearance, Direction, RegionId } from '@energia/shared';
import { audio } from '../audio/AudioService';
import type { OneShot } from '../world/CharacterActor';
import type { NpcMarker } from '../world/NpcActor';
import type { RemotePlayerInit, RemoteVehicleState } from '../world/RemotePlayers';
import { gameEvents, type InteractionTargetInfo } from './events';
import { session } from './session';

/**
 * API pública do cliente para interface, API HTTP e multiplayer.
 * Fachada única: `gameApi`. O mundo (cena) registra um `WorldController` quando está ativo.
 * Regras: a interface nunca acessa objetos do Phaser diretamente; usa estes métodos e o barramento
 * de eventos (`gameEvents`). Resultados/XP/progresso NUNCA nascem aqui — vêm da API do servidor.
 */
export interface PlayerSnapshot {
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
  vehicleId: string | null;
}

export interface NpcSnapshot { id: string; name: string; role: string; x: number; y: number; missions: string[] }

export interface RemoteApi {
  add(p: RemotePlayerInit): void;
  move(id: string, x: number, y: number, dir: Direction, moving: boolean, vehicle?: RemoteVehicleState | null): void;
  setAppearance(id: string, a: CharacterAppearance): void;
  say(id: string, text: string, ms?: number): void;
  play(id: string, anim: OneShot, ms?: number): void;
  remove(id: string): void;
  clear(): void;
  list(): { id: string; nickname: string; x: number; y: number }[];
}

export interface WorldController {
  region(): RegionId;
  player(): PlayerSnapshot;
  /** Bloqueia o movimento/interação do mundo (painel aberto, chat digitando…). Contagem por motivo. */
  lockInput(reason: string): void;
  unlockInput(reason: string): void;
  isInputLocked(): boolean;
  /** Animação pontual do jogador: interagir, usar objeto, comemorar, alerta (use = repete até `ms`). */
  playAnim(anim: OneShot, ms?: number): void;
  /** Balão de fala sobre o jogador, um NPC (`npc:<id>`) ou jogador remoto (`remote:<id>`). */
  say(who: 'player' | `npc:${string}` | `remote:${string}`, text: string, ms?: number): void;
  /** Teleporta para um spawn nomeado da região atual ou para coordenadas (px). */
  teleport(to: string | { x: number; y: number }): void;
  changeRegion(region: RegionId, spawn?: string): void;
  applyAppearance(a: CharacterAppearance): void;
  setNpcMarker(npcId: string, marker: NpcMarker): void;
  npcs(): NpcSnapshot[];
  pois(): { name: string; label: string; x: number; y: number; w: number; h: number }[];
  target(): InteractionTargetInfo | null;
  exitVehicle(): void;
  setTime(t: number | null): void;
  setRain(on: boolean | null): void;
  remote: RemoteApi;
}

class GameApi {
  readonly events = gameEvents;
  readonly audio = audio;
  readonly session = session;
  private game: Phaser.Game | null = null;
  private world: WorldController | null = null;

  /** Chamado por main.ts. */
  attach(game: Phaser.Game) {
    this.game = game;
  }

  /** Chamado pela WorldScene ao iniciar/encerrar. */
  registerWorld(w: WorldController | null) {
    this.world = w;
  }

  /** Controlador do mundo ativo, ou null (título/carregando). */
  getWorld(): WorldController | null {
    return this.world;
  }

  /**
   * Entra no mundo depois de autenticar o usuário.
   * `autoDialogue: false` desliga os balões de fala padrão para a interface própria assumir os diálogos.
   */
  startWorld(opts: { region?: RegionId; spawn?: string; appearance?: CharacterAppearance; nickname?: string; autoDialogue?: boolean } = {}) {
    if (!this.game) throw new Error('Jogo ainda não iniciado.');
    if (opts.appearance) session.appearance = opts.appearance;
    if (opts.nickname) session.nickname = opts.nickname;
    if (opts.autoDialogue !== undefined) session.autoDialogue = opts.autoDialogue;
    session.region = opts.region ?? 'vila';
    session.spawn = opts.spawn ?? 'default';
    for (const key of ['title', 'world', 'interior']) if (this.game.scene.isActive(key)) this.game.scene.stop(key);
    this.game.scene.start('world', { region: session.region, spawn: session.spawn });
  }

  /** Volta à tela de título. */
  showTitle() {
    if (!this.game) return;
    for (const key of ['world', 'interior']) if (this.game.scene.isActive(key)) this.game.scene.stop(key);
    this.game.scene.start('title');
  }
}

export const gameApi = new GameApi();
