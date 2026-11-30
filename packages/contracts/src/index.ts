export * from './api';
// Protocolo multiplayer vive em @energia/shared (base comum) e é reexportado aqui por conveniência.
export {
  MSG,
  ROOMS,
  STAFF_ROLES,
  REGION_ROOM,
  type JoinOptions,
  type PlayerStateShape,
  type RoomStateShape,
  type ClientMoveMsg,
  type ClientChatMsg,
  type ClientEmoteMsg,
  type ClientVehicleMsg,
  type ClientReportMsg,
  type ClientBlockMsg,
  type ClientCoopProgressMsg,
  type ClientAppearanceMsg,
  type ServerChatMsg,
  type ServerSystemMsg,
  type ServerCorrectionMsg,
  type ServerCoopProgressMsg,
  type OnlineUser,
} from '@energia/shared';
