import { randomUUID } from 'node:crypto';
import { ApiRequestError, ApiUnavailableError } from '../services/apiClient';
import { MSG, type ServerChatMsg, type ServerSystemMsg } from '@energia/contracts';
import type { ServerContext } from '../context';
import type { ChatEnvelope } from '../services/chatBus';
import { shouldDeliver } from '../services/chatBus';
import { canSee, VolatileChatHistory, type HistoryEntry } from '../services/chatHistory';
import { isApiMuted, mutedMessage } from '../services/moderationCache';
import { cleanText } from '../services/text';
import { parseBlock, parseChat, parseReport } from '../validation/messages';
import { MAX_BLOCKED, type PlayerClient } from './session';
import type { WorldState } from '../schema/state';

/** Texto bruto máximo avaliado (o limite de exibição é LIMITS.chatMaxLength, aplicado pelo moderador). */
const CHAT_RAW_MAX = 4000;
const EXCERPT_MAX = 240;

/** O que o controlador precisa da sala hospedeira. */
export interface ChatHost {
  readonly roomId: string;
  readonly state: WorldState;
  readonly clients: Iterable<PlayerClient>;
}

function system(client: PlayerClient, kind: ServerSystemMsg['kind'], text: string): void {
  client.send(MSG.system, { kind, text } satisfies ServerSystemMsg);
}

/**
 * Chat de uma sala: validação, moderação, canais (sala/equipe/global/privado), bloqueios,
 * histórico volátil e denúncias. NADA é persistido: o histórico existe só em memória, serve apenas
 * para denúncias e para MSG.chatHistory ao entrar, e some com a sala.
 */
export class ChatController {
  readonly history = new VolatileChatHistory();

  constructor(
    private readonly ctx: ServerContext,
    private readonly host: ChatHost,
  ) {}

  /** Envia o histórico aberto (sala/global) a quem entra, sem autores bloqueados. */
  sendHistory(client: PlayerClient): void {
    const s = client.userData;
    if (!s) return;
    client.send(MSG.chatHistory, this.history.forNewcomer(s.blocked));
  }

  async onChat(client: PlayerClient, raw: unknown): Promise<void> {
    const s = client.userData;
    const parsed = parseChat(raw);
    if (!s || !parsed) return;
    const now = Date.now();
    if (!s.gates.chat.allow(now)) return;

    const status = await this.ctx.moderation.get(s.identity.userId);
    if (isApiMuted(status, now)) {
      system(client, 'aviso', mutedMessage(status!));
      return;
    }

    const text = cleanText(parsed.text, CHAT_RAW_MAX);
    if (text === null) return;

    const { channel } = parsed;
    if (channel === 'equipe' && s.identity.teamId === '') {
      system(client, 'aviso', 'Você não pertence a uma equipe.');
      return;
    }
    if (channel === 'privado') {
      if (!parsed.to || parsed.to === s.identity.userId) {
        system(client, 'aviso', 'Destinatário inválido.');
        return;
      }
      if (!(await this.ctx.online.isOnline(parsed.to))) {
        system(client, 'aviso', 'Esse jogador não está online no momento.');
        return;
      }
    }

    const verdict = this.ctx.moderator.evaluate(s.identity.userId, text, now);
    if (verdict.action === 'block') {
      system(client, 'aviso', verdict.reason);
      return;
    }
    if (verdict.action === 'mask') system(client, 'info', verdict.reason);

    const msg: ServerChatMsg = {
      id: randomUUID(),
      channel,
      from: s.identity.userId,
      fromName: s.identity.nickname,
      text: verdict.text,
      at: now,
      ...(channel === 'privado' ? { to: parsed.to } : {}),
      ...(verdict.action === 'mask' ? { masked: true } : {}),
    };
    const teamId = channel === 'equipe' ? s.identity.teamId : '';
    this.history.add({ msg, teamId });
    // o autor sempre vê a própria mensagem
    client.send(MSG.chat, msg);

    if (channel === 'sala') {
      this.deliverLocal(msg, teamId, s.identity.userId);
      return;
    }
    try {
      await this.ctx.fanout.publish({ msg, teamId });
    } catch (err) {
      this.ctx.logger.warn('Falha ao publicar mensagem no barramento.', { reason: (err as Error).message });
      system(client, 'erro', 'Não foi possível entregar a mensagem agora. Tente novamente.');
    }
  }

  /** Entrega local (clientes desta sala), exceto o autor. */
  private deliverLocal(msg: ServerChatMsg, teamId: string, authorId: string): void {
    for (const c of this.host.clients) {
      const t = c.userData;
      if (!t || t.identity.userId === authorId) continue;
      if (shouldDeliver(msg, teamId, { userId: t.identity.userId, teamId: t.identity.teamId, blocked: t.blocked })) {
        c.send(MSG.chat, msg);
      }
    }
  }

  /** Mensagens de outras salas/processos (canais global, equipe e privado). */
  onBusMessage(env: ChatEnvelope): void {
    const { msg, teamId } = env;
    const entry: HistoryEntry = { msg, teamId };
    let relevant = false;
    for (const c of this.host.clients) {
      const t = c.userData;
      if (t && canSee(entry, { userId: t.identity.userId, teamId: t.identity.teamId })) {
        relevant = true;
        break;
      }
    }
    // minimização: só guarda no histórico desta sala o que algum jogador local pode ver
    if (relevant) this.history.add(entry);
    this.deliverLocal(msg, teamId, msg.from);
  }

  onBlock(client: PlayerClient, raw: unknown): void {
    const s = client.userData;
    const parsed = parseBlock(raw);
    if (!s || !parsed || !s.gates.block.allow(Date.now())) return;
    if (parsed.userId === s.identity.userId) return;
    if (parsed.blocked) {
      if (s.blocked.size < MAX_BLOCKED) s.blocked.add(parsed.userId);
    } else {
      s.blocked.delete(parsed.userId);
    }
  }

  /**
   * Denúncia: autor e trecho vêm do histórico volátil do SERVIDOR; o cliente só aponta a mensagem/jogador
   * e informa o motivo. Encaminha à API interna.
   */
  async onReport(client: PlayerClient, raw: unknown): Promise<void> {
    const s = client.userData;
    const report = parseReport(raw);
    if (!s || !report) return;
    if (!s.gates.report.allow(Date.now())) {
      system(client, 'aviso', 'Muitas denúncias em pouco tempo. Aguarde um instante.');
      return;
    }
    const viewer = { userId: s.identity.userId, teamId: s.identity.teamId };

    let entry: HistoryEntry | undefined;
    if (report.messageId) {
      const found = this.history.find(report.messageId);
      entry = found && canSee(found, viewer) ? found : undefined;
    } else {
      const authorId = report.targetUserId ?? this.host.state.players.get(report.targetSessionId ?? '')?.userId;
      if (authorId) entry = this.history.latestFrom(authorId, viewer);
    }
    if (!entry) {
      system(client, 'aviso', 'Não encontrei uma mensagem recente para denunciar.');
      return;
    }
    const target = entry.msg.from;
    if (target === viewer.userId) {
      system(client, 'aviso', 'Você não pode denunciar a si mesmo.');
      return;
    }
    if (report.targetUserId && report.targetUserId !== target) {
      system(client, 'aviso', 'A mensagem indicada não pertence ao jogador informado.');
      return;
    }
    if (s.reported.has(entry.msg.id)) {
      system(client, 'info', 'Você já denunciou essa mensagem.');
      return;
    }
    s.reported.add(entry.msg.id);
    try {
      await this.ctx.api.createReport({
        reporterId: viewer.userId,
        targetUserId: target,
        messageId: entry.msg.id,
        excerpt: entry.msg.text.slice(0, EXCERPT_MAX),
        reason: report.reason,
      });
      system(client, 'info', 'Denúncia enviada à moderação. Obrigado por ajudar a manter o ambiente seguro.');
    } catch (err) {
      s.reported.delete(entry.msg.id);
      if (err instanceof ApiUnavailableError) {
        this.ctx.logger.warn('Denúncia não registrada: API indisponível.');
        system(client, 'erro', 'Não foi possível registrar a denúncia agora. Tente novamente em instantes.');
      } else if (err instanceof ApiRequestError) {
        system(client, 'erro', 'A denúncia foi recusada pela moderação.');
      } else {
        this.ctx.logger.error('Falha inesperada ao registrar denúncia.', { reason: (err as Error).message });
        system(client, 'erro', 'Não foi possível registrar a denúncia.');
      }
    }
  }

  dispose(): void {
    this.history.clear();
  }
}

