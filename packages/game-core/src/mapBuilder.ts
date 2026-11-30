import { TILE, TILE_SIZE, TILESET_COLUMNS, TILESET_COUNT } from './tiles';

export type MapObjectType = 'building' | 'npc' | 'poi' | 'interact' | 'vehicle' | 'portal' | 'spawn' | 'pole' | 'structure' | 'lamp' | 'decor';

export interface MapObject {
  id: number;
  name: string;
  type: MapObjectType;
  x: number; // px
  y: number; // px
  width: number;
  height: number;
  properties: { name: string; type: 'string' | 'int' | 'bool'; value: string | number | boolean }[];
}

/** Subconjunto do formato Tiled JSON (orthogonal) — carregável diretamente pelo Phaser. */
export interface TiledMap {
  type: 'map';
  version: string;
  tiledversion: string;
  orientation: 'orthogonal';
  renderorder: 'right-down';
  infinite: false;
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  nextlayerid: number;
  nextobjectid: number;
  layers: Array<
    | { id: number; name: string; type: 'tilelayer'; width: number; height: number; x: 0; y: 0; opacity: 1; visible: true; data: number[] }
    | { id: number; name: string; type: 'objectgroup'; x: 0; y: 0; opacity: 1; visible: true; draworder: 'topdown'; objects: MapObject[] }
  >;
  tilesets: { firstgid: number; name: string; image: string; imagewidth: number; imageheight: number; tilewidth: number; tileheight: number; tilecount: number; columns: number; margin: 0; spacing: 0 }[];
  properties: { name: string; type: 'string'; value: string }[];
}

/** PRNG determinístico (mulberry32) para mapas reprodutíveis. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Props = Record<string, string | number | boolean>;

export class MapBuilder {
  ground: number[];
  obstacles: number[];
  objects: MapObject[] = [];
  private nextId = 1;
  private reserved: boolean[];
  readonly random: () => number;

  constructor(public w: number, public h: number, seed: number, fill: number = TILE.GRASS) {
    this.ground = new Array(w * h).fill(fill);
    this.obstacles = new Array(w * h).fill(0);
    this.reserved = new Array(w * h).fill(false);
    this.random = rng(seed);
  }

  private idx(x: number, y: number) { return y * this.w + x; }
  inBounds(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

  setGround(x: number, y: number, t: number) { if (this.inBounds(x, y)) this.ground[this.idx(x, y)] = t; return this; }
  setObstacle(x: number, y: number, t: number) { if (this.inBounds(x, y) && !this.reserved[this.idx(x, y)]) this.obstacles[this.idx(x, y)] = t; return this; }
  clearObstacle(x: number, y: number) { if (this.inBounds(x, y)) this.obstacles[this.idx(x, y)] = 0; return this; }
  reserve(x: number, y: number, w: number, h: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.inBounds(i, j)) { this.reserved[this.idx(i, j)] = true; this.obstacles[this.idx(i, j)] = 0; }
    return this;
  }
  isReserved(x: number, y: number) { return this.inBounds(x, y) && this.reserved[this.idx(x, y)]; }

  rect(x: number, y: number, w: number, h: number, t: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.setGround(i, j, t);
    return this;
  }

  /** Estrada horizontal de 2 tiles com faixa central + calçadas. */
  roadH(y: number, x0: number, x1: number, sidewalk = true) {
    for (let x = x0; x <= x1; x++) {
      this.setGround(x, y, TILE.ROAD); this.setGround(x, y + 1, TILE.ROAD);
      if (x % 3 === 0) this.setGround(x, y, TILE.ROAD_LINE_H);
      if (sidewalk) { this.setGround(x, y - 1, TILE.SIDEWALK); this.setGround(x, y + 2, TILE.SIDEWALK); }
    }
    this.reserve(x0, y - (sidewalk ? 1 : 0), x1 - x0 + 1, sidewalk ? 4 : 2);
    return this;
  }
  roadV(x: number, y0: number, y1: number, sidewalk = true) {
    for (let y = y0; y <= y1; y++) {
      this.setGround(x, y, TILE.ROAD); this.setGround(x + 1, y, TILE.ROAD);
      if (y % 3 === 0) this.setGround(x, y, TILE.ROAD_LINE_V);
      if (sidewalk) {
        if (this.ground[this.idx(x - 1, y)] !== TILE.ROAD) this.setGround(x - 1, y, TILE.SIDEWALK);
        if (this.ground[this.idx(x + 2, y)] !== TILE.ROAD) this.setGround(x + 2, y, TILE.SIDEWALK);
      }
    }
    this.reserve(x - (sidewalk ? 1 : 0), y0, sidewalk ? 4 : 2, y1 - y0 + 1);
    return this;
  }
  path(points: [number, number][], t: number = TILE.DIRT, width = 2) {
    for (let p = 0; p < points.length - 1; p++) {
      const [ax, ay] = points[p]; const [bx, by] = points[p + 1];
      const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let s = 0; s <= steps; s++) {
        const x = Math.round(ax + ((bx - ax) * s) / (steps || 1));
        const y = Math.round(ay + ((by - ay) * s) / (steps || 1));
        this.rect(x, y, width, width, t);
        this.reserve(x, y, width, width);
      }
    }
    return this;
  }

  borderTrees(gaps: { side: 'n' | 's' | 'e' | 'w'; from: number; to: number }[] = [], t: number = TILE.TREE) {
    const inGap = (side: string, v: number) => gaps.some((g) => g.side === side && v >= g.from && v <= g.to);
    for (let x = 0; x < this.w; x++) {
      if (!inGap('n', x)) { this.setObstacle(x, 0, t); this.setObstacle(x, 1, t === TILE.TREE ? TILE.PINE : t); }
      if (!inGap('s', x)) { this.setObstacle(x, this.h - 1, t); this.setObstacle(x, this.h - 2, t === TILE.TREE ? TILE.PINE : t); }
    }
    for (let y = 0; y < this.h; y++) {
      if (!inGap('w', y)) { this.setObstacle(0, y, t); this.setObstacle(1, y, t); }
      if (!inGap('e', y)) { this.setObstacle(this.w - 1, y, t); this.setObstacle(this.w - 2, y, t); }
    }
    return this;
  }

  scatter(t: number, count: number, area?: { x: number; y: number; w: number; h: number }) {
    const a = area ?? { x: 2, y: 2, w: this.w - 4, h: this.h - 4 };
    for (let n = 0; n < count; n++) {
      const x = a.x + Math.floor(this.random() * a.w);
      const y = a.y + Math.floor(this.random() * a.h);
      const g = this.ground[this.idx(x, y)];
      if (g === TILE.GRASS || g === TILE.GRASS_DARK) this.setObstacle(x, y, t);
    }
    return this;
  }
  scatterGround(t: number, count: number, on: number = TILE.GRASS) {
    for (let n = 0; n < count; n++) {
      const x = Math.floor(this.random() * this.w), y = Math.floor(this.random() * this.h);
      if (this.ground[this.idx(x, y)] === on) this.setGround(x, y, t);
    }
    return this;
  }

  fenceRect(x: number, y: number, w: number, h: number, gate?: { side: 'n' | 's' | 'e' | 'w'; at: number; size: number }) {
    for (let i = x; i < x + w; i++) {
      const gN = gate?.side === 'n' && i >= gate.at && i < gate.at + gate.size;
      const gS = gate?.side === 's' && i >= gate.at && i < gate.at + gate.size;
      if (!gN) this.obstacles[this.idx(i, y)] = TILE.FENCE_H;
      if (!gS) this.obstacles[this.idx(i, y + h - 1)] = TILE.FENCE_H;
    }
    for (let j = y + 1; j < y + h - 1; j++) {
      const gW = gate?.side === 'w' && j >= gate.at && j < gate.at + gate.size;
      const gE = gate?.side === 'e' && j >= gate.at && j < gate.at + gate.size;
      if (!gW) this.obstacles[this.idx(x, j)] = TILE.FENCE_V;
      if (!gE) this.obstacles[this.idx(x + w - 1, j)] = TILE.FENCE_V;
    }
    return this;
  }

  addObject(type: MapObjectType, name: string, tx: number, ty: number, tw = 1, th = 1, props: Props = {}) {
    const properties = Object.entries(props).map(([k, v]) => ({
      name: k,
      type: (typeof v === 'number' ? 'int' : typeof v === 'boolean' ? 'bool' : 'string') as 'string' | 'int' | 'bool',
      value: v,
    }));
    this.objects.push({ id: this.nextId++, name, type, x: tx * TILE_SIZE, y: ty * TILE_SIZE, width: tw * TILE_SIZE, height: th * TILE_SIZE, properties });
    return this;
  }

  /** Edifício: ocupa a área (colisão via objeto) e cria POI na frente da porta. */
  building(id: string, label: string, tx: number, ty: number, tw: number, th: number, opts: { roof: string; wall?: string; action?: string; poi?: boolean } ) {
    this.reserve(tx - 1, ty - 1, tw + 2, th + 3);
    this.rect(tx, ty + th, tw, 1, TILE.SIDEWALK);
    const doorX = tx + Math.floor(tw / 2);
    this.addObject('building', id, tx, ty, tw, th, { label, roof: opts.roof, wall: opts.wall ?? '#d8cbb3', action: opts.action ?? '', doorX });
    if (opts.poi !== false) this.addObject('poi', id, doorX - 2, ty + th, 5, 2, { label });
    return this;
  }

  toTiled(name: string, props: Record<string, string> = {}): TiledMap {
    return {
      type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down', infinite: false,
      width: this.w, height: this.h, tilewidth: TILE_SIZE, tileheight: TILE_SIZE, nextlayerid: 4, nextobjectid: this.nextId,
      layers: [
        { id: 1, name: 'chao', type: 'tilelayer', width: this.w, height: this.h, x: 0, y: 0, opacity: 1, visible: true, data: [...this.ground] },
        { id: 2, name: 'obstaculos', type: 'tilelayer', width: this.w, height: this.h, x: 0, y: 0, opacity: 1, visible: true, data: [...this.obstacles] },
        { id: 3, name: 'objetos', type: 'objectgroup', x: 0, y: 0, opacity: 1, visible: true, draworder: 'topdown', objects: this.objects },
      ],
      tilesets: [{ firstgid: 1, name: 'energia_tiles', image: '../tilesets/energia_tiles.png', imagewidth: TILESET_COLUMNS * TILE_SIZE, imageheight: (TILESET_COUNT / TILESET_COLUMNS) * TILE_SIZE, tilewidth: TILE_SIZE, tileheight: TILE_SIZE, tilecount: TILESET_COUNT, columns: TILESET_COLUMNS, margin: 0, spacing: 0 }],
      properties: [{ name: 'nome', type: 'string', value: name }, ...Object.entries(props).map(([k, v]) => ({ name: k, type: 'string' as const, value: v }))],
    };
  }
}

export function prop<T extends string | number | boolean>(o: MapObject, name: string, fallback: T): T {
  const p = o.properties.find((x) => x.name === name);
  return (p ? p.value : fallback) as T;
}
