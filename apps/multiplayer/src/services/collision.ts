import { buildAllMaps, prop, TILE_SIZE, type MapObject, type TiledMap } from '@energia/game-core';
import type { RegionId } from '@energia/shared';

/**
 * Mundo físico autoritativo de cada região, derivado dos mesmos mapas Tiled do cliente
 * (buildAllMaps de @energia/game-core).
 *
 * Convenção de posição (ClientMoveMsg.x/y e PlayerState.x/y): PONTO DOS PÉS do personagem
 * (centro horizontal, base do sprite), em pixels do mapa.
 * Hitbox de colisão: retângulo [x-6, x+6) × [y-8, y) — pequeno e nos pés.
 *
 * Sólidos: tiles != 0 na camada 'obstaculos'; objetos 'building'; qualquer objeto com solid=true
 * (ex.: 'decor' de transformadores/disjuntores). Fora dos limites do mapa também é sólido.
 */
export const FEET_HITBOX = { halfWidth: 6, height: 8 } as const;
export const VEHICLE_ENTER_RADIUS_PX = 64;
/** Passo máximo (px) ao varrer o segmento entre duas posições — menor que a hitbox, impede "atravessar" paredes. */
const SWEEP_STEP_PX = 4;
const REGION_IDS: readonly RegionId[] = ['vila', 'rede', 'campo', 'subestacao', 'cidade'];

export interface Point {
  x: number;
  y: number;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function isRegionId(v: unknown): v is RegionId {
  return typeof v === 'string' && (REGION_IDS as readonly string[]).includes(v);
}

function objectsOf(map: TiledMap): MapObject[] {
  const layer = map.layers.find((l) => l.type === 'objectgroup' && l.name === 'objetos');
  return layer && layer.type === 'objectgroup' ? layer.objects : [];
}

function tileLayer(map: TiledMap, name: string): number[] {
  const layer = map.layers.find((l) => l.type === 'tilelayer' && l.name === name);
  return layer && layer.type === 'tilelayer' ? layer.data : [];
}

function isSolidObject(o: MapObject): boolean {
  return o.type === 'building' || prop<boolean>(o, 'solid', false) === true;
}

function distanceToRect(p: Point, r: Rect): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.width));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.height));
  return Math.hypot(dx, dy);
}

export class RegionWorld {
  readonly widthPx: number;
  readonly heightPx: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly solid: Uint8Array;
  private readonly spawns = new Map<string, Point>();
  private readonly defaultSpawn: Point;
  private readonly vehicles: { vehicleId: string; rect: Rect }[] = [];

  constructor(
    readonly region: RegionId,
    map: TiledMap,
  ) {
    this.cols = map.width;
    this.rows = map.height;
    this.widthPx = map.width * TILE_SIZE;
    this.heightPx = map.height * TILE_SIZE;
    this.solid = new Uint8Array(this.cols * this.rows);

    const obstacles = tileLayer(map, 'obstaculos');
    for (let i = 0; i < this.solid.length; i++) if ((obstacles[i] ?? 0) !== 0) this.solid[i] = 1;

    const objects = objectsOf(map);
    for (const o of objects) {
      if (isSolidObject(o)) this.markSolid(o);
      if (o.type === 'vehicle') {
        const vehicleId = prop<string>(o, 'vehicleId', '');
        if (vehicleId) this.vehicles.push({ vehicleId, rect: { x: o.x, y: o.y, width: o.width, height: o.height } });
      }
    }
    for (const o of objects) {
      if (o.type !== 'spawn' || this.spawns.has(o.name)) continue;
      this.spawns.set(o.name, this.freeNear({ x: o.x + o.width / 2, y: o.y + o.height / 2 }));
    }
    const first = this.spawns.get('default') ?? this.spawns.values().next().value;
    this.defaultSpawn = first ?? this.freeNear({ x: this.widthPx / 2, y: this.heightPx / 2 });
  }

  /** Marca como sólidos todos os tiles que o retângulo do objeto cobre. */
  private markSolid(r: Rect): void {
    const tx0 = Math.max(0, Math.floor(r.x / TILE_SIZE));
    const ty0 = Math.max(0, Math.floor(r.y / TILE_SIZE));
    const tx1 = Math.min(this.cols - 1, Math.ceil((r.x + r.width) / TILE_SIZE) - 1);
    const ty1 = Math.min(this.rows - 1, Math.ceil((r.y + r.height) / TILE_SIZE) - 1);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) this.solid[ty * this.cols + tx] = 1;
  }

  isTileSolid(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return true;
    return this.solid[ty * this.cols + tx] === 1;
  }

  /** true se a hitbox dos pés em p sai do mapa ou toca um sólido. */
  isBlocked(p: Point): boolean {
    const left = p.x - FEET_HITBOX.halfWidth;
    const right = p.x + FEET_HITBOX.halfWidth;
    const top = p.y - FEET_HITBOX.height;
    const bottom = p.y;
    if (left < 0 || top < 0 || right > this.widthPx || bottom > this.heightPx) return true;
    const tx0 = Math.floor(left / TILE_SIZE);
    const tx1 = Math.floor((right - 1e-6) / TILE_SIZE);
    const ty0 = Math.floor(top / TILE_SIZE);
    const ty1 = Math.floor((bottom - 1e-6) / TILE_SIZE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (this.isTileSolid(tx, ty)) return true;
    return false;
  }

  /** Varre o segmento from→to em passos pequenos: impede atravessar sólidos finos com um salto. */
  isPathClear(from: Point, to: Point): boolean {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(dist / SWEEP_STEP_PX));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this.isBlocked({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })) return false;
    }
    return true;
  }

  /** Posição do spawn pedido; padrão 'default' ou o primeiro do mapa. */
  spawnPoint(name?: string): Point {
    const p = (name && this.spawns.get(name)) || this.defaultSpawn;
    return { x: p.x, y: p.y };
  }

  spawnNames(): string[] {
    return [...this.spawns.keys()];
  }

  hasVehicle(vehicleId: string): boolean {
    return this.vehicles.some((v) => v.vehicleId === vehicleId);
  }

  /** true se há um objeto 'vehicle' com esse vehicleId a até 64 px da posição. */
  isNearVehicle(vehicleId: string, p: Point): boolean {
    return this.vehicles.some((v) => v.vehicleId === vehicleId && distanceToRect(p, v.rect) <= VEHICLE_ENTER_RADIUS_PX);
  }

  vehiclePoints(vehicleId: string): Point[] {
    return this.vehicles.filter((v) => v.vehicleId === vehicleId).map((v) => ({ x: v.rect.x + v.rect.width / 2, y: v.rect.y + v.rect.height }));
  }

  /** Procura, em espiral por tiles, a posição livre mais próxima (spawn nunca nasce dentro de sólido). */
  private freeNear(p: Point): Point {
    if (!this.isBlocked(p)) return p;
    for (let r = 1; r <= 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const c = { x: p.x + dx * TILE_SIZE, y: p.y + dy * TILE_SIZE };
          if (!this.isBlocked(c)) return c;
        }
      }
    }
    return p;
  }
}

/** Mundos de todas as regiões, construídos uma única vez por processo. */
export class WorldRegistry {
  private readonly worlds = new Map<RegionId, RegionWorld>();

  get(region: RegionId): RegionWorld {
    let w = this.worlds.get(region);
    if (!w) {
      w = new RegionWorld(region, buildAllMaps()[region]);
      this.worlds.set(region, w);
    }
    return w;
  }
}
