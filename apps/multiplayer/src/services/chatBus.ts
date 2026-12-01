import type { Presence } from 'colyseus';
import type { ClientChatMsg, ServerChatMsg } from '@energia/contracts';
import { LIMITS } from '@energia/shared';

/**
 * Barramento de chat entre salas/processos via pub/sub da presença do Colyseus
 * (EventEmitter local ou Redis). Canais 'global', 'equipe' e 'privado' passam por aqui;
 * o canal 'sala' é entregue diretamente pela própria sala.
 *
 * As mensagens trafegam apenas em memória/pub-sub — nada é gravado.
 */
export const CHAT_TOPIC = 'ew:chat';

export interface ChatEnvelope {
  msg: ServerChatMsg;
  /** Equipe de destino (canal 'equipe'); '' nos demais. */
  teamId: string;
}

export interface Recipient {
  userId: string;
  teamId: string;
  blocked: ReadonlySet<string>;
}

const BUS_CHANNELS: readonly ClientChatMsg['channel'][] = ['global', 'equipe', 'privado'];

/** Validação defensiva do envelope (pode vir do Redis). */
export function parseEnvelope(raw: unknown): ChatEnvelope | null {
  if (!raw || typeof raw !== 'object') return null;
  const env = raw as Record<string, unknown>;
  const msg = env.msg as Record<string, unknown> | undefined;
  if (!msg || typeof msg !== 'object' || typeof env.teamId !== 'string') return null;
  if (
    typeof msg.id !== 'string' ||
    typeof msg.from !== 'string' ||
    typeof msg.fromName !== 'string' ||
    typeof msg.text !== 'string' ||
    msg.text.length > LIMITS.chatMaxLength ||
    typeof msg.at !== 'number' ||
    typeof msg.channel !== 'string' ||
    !(BUS_CHANNELS as readonly string[]).includes(msg.channel)
  ) {
    return null;
  }
  if (msg.channel === 'privado' && typeof msg.to !== 'string') return null;
  return { msg: msg as unknown as ServerChatMsg, teamId: env.teamId };
}

/** Regras de entrega: bloqueio sempre vence; equipe exige mesma equipe; privado só ao destinatário. */
export function shouldDeliver(msg: ServerChatMsg, teamId: string, r: Recipient): boolean {
  if (r.blocked.has(msg.from)) return false;
  switch (msg.channel) {
    case 'global':
    case 'sala':
      return true;
    case 'equipe':
      return r.teamId !== '' && r.teamId === teamId;
    case 'privado':
      return msg.to === r.userId;
    default:
      return false;
  }
}

export class ChatBus {
  constructor(private readonly presence: Presence) {}

  /** Inscreve um ouvinte; devolve a função de cancelamento. */
  async subscribe(listener: (env: ChatEnvelope) => void): Promise<() => void> {
    const handler = (raw: unknown) => {
      const env = parseEnvelope(raw);
      if (env) listener(env);
    };
    await this.presence.subscribe(CHAT_TOPIC, handler);
    return () => {
      Promise.resolve(this.presence.unsubscribe(CHAT_TOPIC, handler)).catch(() => undefined);
    };
  }

  async publish(env: ChatEnvelope): Promise<void> {
    await this.presence.publish(CHAT_TOPIC, env);
  }
}
