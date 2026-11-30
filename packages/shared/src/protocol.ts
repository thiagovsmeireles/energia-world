import type { CharacterAppearance, Direction, RegionId, Role, Track } from './types';

/**
 * PROTOCOLO MULTIPLAYER — ENERGIA WORLD (Colyseus 0.16).
 *
 * Salas:
 *  - ROOMS.region ("regiao"): uma sala pública por região (filterBy region), até LIMITS.roomMaxClients.
 *  - ROOMS.training ("treinamento"): sala privada de treinamento. Somente perfis de staff
 *    (ADMIN, GESTOR, INSTRUTOR, TECNICO_SEGURANCA, SUPERVISOR) criam; qualquer jogador autenticado
 *    entra pelo código (roomId) via joinById. Até LIMITS.privateRoomMaxClients.
 *
 * Autenticação: JoinOptions.token = JWT emitido pela API (verificado no servidor com JWT_SECRET).
 * Autoridade: o servidor valida velocidade, limites do mapa e colisões; posições inválidas
 * são corrigidas com MSG.correction. Missões/XP/resultados NÃO trafegam por aqui — são da API.
 * Chat: NÃO é persistido; o servidor mantém só um histórico volátil curto por sala para denúncias.
 */

export const ROOMS = { region: 'regiao', training: 'treinamento' } as const;

export interface JoinOptions {
  token: string;
  region: RegionId;
  /** Nome do spawn no mapa (objeto 'spawn' do Tiled). Padrão: 'default' ou o primeiro disponível. */
  spawn?: string;
  /** Somente ao criar sala de treinamento. */
  title?: string;
}

/** Forma do estado sincronizado de cada jogador (schema Colyseus espelha estes campos). */
export interface PlayerStateShape {
  sessionId: string;
  userId: string;
  nickname: string;
  role: Role;
  teamId: string;
  track: Track | '';
  x: number;
  y: number;
  dir: Direction;
  moving: boolean;
  /** JSON de CharacterAppearance sanitizada pelo servidor. */
  appearance: string;
  emote: '' | ClientEmoteMsg['emote'];
  emoteAt: number;
  /** '' quando a pé. */
  vehicleId: string;
  connected: boolean;
}

export interface RoomStateShape {
  kind: 'regiao' | 'treinamento';
  region: RegionId;
  title: string;
  ownerUserId: string;
  players: Record<string, PlayerStateShape>;
}

// ── Cliente → servidor ──
export interface ClientMoveMsg { x: number; y: number; dir: Direction; moving: boolean; seq: number }
export interface ClientChatMsg { channel: 'global' | 'sala' | 'equipe' | 'privado'; text: string; /** userId do destinatário (privado) */ to?: string }
export interface ClientEmoteMsg { emote: 'comemorar' | 'acenar' | 'interagir' }
export interface ClientVehicleMsg { action: 'enter' | 'exit'; vehicleId: string }
/** Denúncia: o servidor resolve o autor e o trecho da mensagem a partir do seu histórico volátil. */
export interface ClientReportMsg { targetSessionId?: string; targetUserId?: string; messageId?: string; reason: string }
/** Atualiza o filtro de bloqueio da sessão (persistência do bloqueio é feita via API). */
export interface ClientBlockMsg { userId: string; blocked: boolean }
export interface ClientCoopProgressMsg { missionId: string; nodeId: string; label: string }
export interface ClientAppearanceMsg { appearance: Partial<CharacterAppearance> }

// ── Servidor → cliente ──
export interface ServerChatMsg {
  id: string;
  channel: ClientChatMsg['channel'];
  /** userId do autor */
  from: string;
  fromName: string;
  text: string;
  at: number;
  to?: string;
  /** true se o filtro mascarou termos */
  masked?: boolean;
}

export interface ServerSystemMsg { kind: 'info' | 'aviso' | 'erro'; text: string }
export interface ServerCorrectionMsg { x: number; y: number; seq: number }
export interface OnlineUser { userId: string; nickname: string; region: RegionId; roomKind: 'regiao' | 'treinamento'; teamId: string }
export interface ServerCoopProgressMsg extends ClientCoopProgressMsg { fromUserId: string; nickname: string; at: number }

export const MSG = {
  /** C→S ClientMoveMsg (máx. ~20/s) */
  move: 'move',
  /** C→S ClientChatMsg · S→C ServerChatMsg */
  chat: 'chat',
  /** S→C ServerChatMsg[] ao entrar (histórico volátil da sala) */
  chatHistory: 'chat:history',
  /** C→S ClientEmoteMsg */
  emote: 'emote',
  /** C→S ClientVehicleMsg */
  vehicle: 'vehicle',
  /** C→S ClientAppearanceMsg (após editar personagem) */
  appearance: 'appearance',
  /** C→S ClientReportMsg */
  report: 'report',
  /** C→S ClientBlockMsg */
  block: 'block',
  /** C→S {} · S→C OnlineUser[] */
  presence: 'presence',
  /** C→S ClientCoopProgressMsg · S→C ServerCoopProgressMsg (para membros da mesma equipe na sala) */
  coopProgress: 'coop:progress',
  /** S→C ServerCorrectionMsg */
  correction: 'correction',
  /** S→C ServerSystemMsg */
  system: 'system',
} as const;

export const STAFF_ROLES: Role[] = ['ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR'];

export const REGION_ROOM = (region: RegionId) => `regiao_${region}`;
