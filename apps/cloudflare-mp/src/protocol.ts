export const VALID_REGIONS = ['vila', 'rede', 'campo', 'subestacao', 'cidade'] as const;
export type CfRegionId = (typeof VALID_REGIONS)[number];

export const VALID_DIRS = ['down', 'left', 'right', 'up'] as const;
export type CfDirection = (typeof VALID_DIRS)[number];

export const DEFAULT_CF_ROOM = 'vila-publica';
export const MAX_HISTORY = 40;
export const MAX_CHAT_LEN = 240;

export interface RemoteVehicleSnapshot {
  id: string;
  angle: number;
  role: 'driver' | 'passenger';
  seat: number;
  driverId?: string;
}

export interface RemotePlayerSnapshot {
  id: string;
  nickname: string;
  appearanceJson: string;
  region: CfRegionId;
  x: number;
  y: number;
  dir: CfDirection;
  moving: boolean;
  vehicle?: RemoteVehicleSnapshot | null;
}

export type CfTournamentGameId = 'estruturas' | 'manutencao' | 'corrida';

export interface TournamentEntrySnapshot {
  playerId: string;
  nickname: string;
  gameId: CfTournamentGameId;
  windowKey: string;
  score: number;
  timeMs: number;
  official: boolean;
  updatedAt: number;
}

export interface ChatMessageSnapshot {
  id: string;
  channel: 'sala' | 'global' | 'equipe';
  from: string;
  fromName: string;
  text: string;
  at: number;
  region: CfRegionId;
}

export type ClientPacket =
  | {
      t: 'hello';
      nickname: string;
      appearanceJson: string;
      region: CfRegionId;
      x: number;
      y: number;
      dir: CfDirection;
      vehicle?: RemoteVehicleSnapshot | null;
      clientId?: string;
    }
  | {
      t: 'move';
      region: CfRegionId;
      x: number;
      y: number;
      dir: CfDirection;
      moving: boolean;
      vehicle?: RemoteVehicleSnapshot | null;
    }
  | {
      t: 'region';
      region: CfRegionId;
      x: number;
      y: number;
      dir: CfDirection;
      vehicle?: RemoteVehicleSnapshot | null;
    }
  | {
      t: 'appearance';
      appearanceJson: string;
      nickname?: string;
    }
  | {
      t: 'chat';
      channel: 'sala' | 'global' | 'equipe';
      text: string;
    }
  | {
      t: 'tournament_score';
      windowKey: string;
      gameId: CfTournamentGameId;
      score: number;
      timeMs: number;
      official: boolean;
    }
  | {
      t: 'tournament_sync';
      windowKey?: string;
    }
  | {
      t: 'ping';
    };

export type ServerPacket =
  | {
      t: 'welcome';
      id: string;
      room: string;
      players: RemotePlayerSnapshot[];
      history: ChatMessageSnapshot[];
      totalInRoom: number;
    }
  | {
      t: 'join';
      player: RemotePlayerSnapshot;
      totalInRoom: number;
    }
  | {
      t: 'leave';
      id: string;
      totalInRoom: number;
    }
  | {
      t: 'move';
      id: string;
      region: CfRegionId;
      x: number;
      y: number;
      dir: CfDirection;
      moving: boolean;
      vehicle?: RemoteVehicleSnapshot | null;
    }
  | {
      t: 'profile';
      player: RemotePlayerSnapshot;
    }
  | {
      t: 'chat';
      msg: ChatMessageSnapshot;
    }
  | {
      t: 'tournament_board';
      windowKey: string;
      entries: TournamentEntrySnapshot[];
    }
  | {
      t: 'system';
      kind: 'info' | 'aviso' | 'moderacao';
      text: string;
    }
  | {
      t: 'pong';
    };

export function normalizeCfRoomCode(raw: string | null | undefined): string {
  const clean = (raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return clean || DEFAULT_CF_ROOM;
}

export function sanitizeNickname(raw: string | null | undefined): string {
  const clean = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return clean || 'Colega';
}

export function isValidRegion(value: unknown): value is CfRegionId {
  return typeof value === 'string' && (VALID_REGIONS as readonly string[]).includes(value);
}

export function isValidDirection(value: unknown): value is CfDirection {
  return typeof value === 'string' && (VALID_DIRS as readonly string[]).includes(value);
}
