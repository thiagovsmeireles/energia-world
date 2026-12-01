import type { ServerChatMsg } from '@energia/contracts';

/**
 * Histórico VOLÁTIL de chat por sala (somente memória; NADA é persistido).
 * Usos: resolver denúncias no servidor (autor e trecho não vêm do cliente) e
 * enviar MSG.chatHistory a quem entra. Some quando a sala é descartada.
 */
export const CHAT_HISTORY_MAX = 50;

export interface HistoryEntry {
  msg: ServerChatMsg;
  /** Equipe de destino (apenas canal 'equipe'). */
  teamId: string;
}

export interface Viewer {
  userId: string;
  teamId: string;
}

/** Quem pode ver (e portanto denunciar) uma mensagem do histórico. */
export function canSee(entry: HistoryEntry, viewer: Viewer): boolean {
  switch (entry.msg.channel) {
    case 'sala':
    case 'global':
      return true;
    case 'equipe':
      return viewer.teamId !== '' && viewer.teamId === entry.teamId;
    case 'privado':
      return entry.msg.to === viewer.userId || entry.msg.from === viewer.userId;
    default:
      return false;
  }
}

export class VolatileChatHistory {
  private entries: HistoryEntry[] = [];

  constructor(private readonly max = CHAT_HISTORY_MAX) {}

  add(entry: HistoryEntry): void {
    if (this.entries.some((e) => e.msg.id === entry.msg.id)) return;
    this.entries.push(entry);
    if (this.entries.length > this.max) this.entries.splice(0, this.entries.length - this.max);
  }

  find(messageId: string): HistoryEntry | undefined {
    return this.entries.find((e) => e.msg.id === messageId);
  }

  /** Mensagem mais recente do autor que o espectador pôde ver. */
  latestFrom(authorId: string, viewer: Viewer): HistoryEntry | undefined {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      if (e.msg.from === authorId && canSee(e, viewer)) return e;
    }
    return undefined;
  }

  /** Histórico entregue a quem entra: apenas canais abertos (sala/global), sem autores bloqueados. */
  forNewcomer(blocked: ReadonlySet<string>): ServerChatMsg[] {
    return this.entries
      .filter((e) => (e.msg.channel === 'sala' || e.msg.channel === 'global') && !blocked.has(e.msg.from))
      .map((e) => e.msg);
  }

  clear(): void {
    this.entries = [];
  }
}
