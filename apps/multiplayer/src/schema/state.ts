import { schema, type SchemaType } from '@colyseus/schema';

/**
 * Estado sincronizado (@colyseus/schema 3).
 *
 * Decisão: usamos o construtor `schema({...})` (sem decorators). Assim não dependemos de
 * `experimentalDecorators`/`useDefineForClassFields:false`, que se comportam de forma diferente
 * entre tsc, tsx, esbuild (tsup) e Vitest — campos de classe com semântica [[Define]] quebrariam
 * os acessores gerados pelos decorators.
 *
 * Os campos espelham PlayerStateShape / RoomStateShape de @energia/shared (protocol.ts).
 */
export const PlayerState = schema(
  {
    sessionId: { type: 'string', default: '' },
    userId: { type: 'string', default: '' },
    nickname: { type: 'string', default: '' },
    role: { type: 'string', default: 'COLABORADOR' },
    teamId: { type: 'string', default: '' },
    track: { type: 'string', default: '' },
    x: { type: 'number', default: 0 },
    y: { type: 'number', default: 0 },
    dir: { type: 'string', default: 'down' },
    moving: { type: 'boolean', default: false },
    appearance: { type: 'string', default: '' },
    emote: { type: 'string', default: '' },
    emoteAt: { type: 'number', default: 0 },
    vehicleId: { type: 'string', default: '' },
    connected: { type: 'boolean', default: true },
  },
  'PlayerState',
);
export type PlayerState = SchemaType<typeof PlayerState>;

export const WorldState = schema(
  {
    kind: { type: 'string', default: 'regiao' },
    region: { type: 'string', default: 'vila' },
    title: { type: 'string', default: '' },
    ownerUserId: { type: 'string', default: '' },
    players: { map: PlayerState },
  },
  'WorldState',
);
export type WorldState = SchemaType<typeof WorldState>;
