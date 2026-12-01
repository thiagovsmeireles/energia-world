import type { ClientChatMsg, ServerChatMsg, ServerSystemMsg } from '@energia/shared';
import { multiplayer, type MultiplayerState } from '../../../net/multiplayer';
import { Modal, button, clearNode, el, textInput, toast } from '../dom';
import { shellState } from '../state';

export interface ChatLine {
  id: string;
  kind: 'chat' | 'system';
  channel: ClientChatMsg['channel'] | 'sistema';
  author: string;
  text: string;
  at: number;
  mine: boolean;
  tone?: ServerSystemMsg['kind'];
}

const MAX_LINES = 180;
const lines: ChatLine[] = [];
let initialized = false;
let lineSeq = 0;
const listeners = new Set<() => void>();

function push(line: Omit<ChatLine, 'id'>) {
  lines.push({ ...line, id: `chat-${++lineSeq}` });
  if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      /* ouvinte com erro não derruba o chat */
    }
  }
}

/** Liga o buffer do chat uma única vez, para não perder mensagens com o painel fechado. */
export function initChatLog() {
  if (initialized) return;
  initialized = true;
  multiplayer.onChat((msg: ServerChatMsg) => {
    push({
      kind: 'chat',
      channel: msg.channel,
      author: msg.fromName || 'Jogador',
      text: msg.text,
      at: msg.at,
      mine: msg.from === shellState.me?.user.id,
    });
  });
  multiplayer.onSystem((msg: ServerSystemMsg) => {
    push({ kind: 'system', channel: 'sistema', author: 'Sistema', text: msg.text, at: Date.now(), mine: false, tone: msg.kind });
  });
  multiplayer.onHistory((history: ServerChatMsg[]) => {
    for (const msg of history.slice(-40)) {
      push({
        kind: 'chat',
        channel: msg.channel,
        author: msg.fromName || 'Jogador',
        text: msg.text,
        at: msg.at,
        mine: msg.from === shellState.me?.user.id,
      });
    }
  });
}

export function chatLines(): readonly ChatLine[] {
  return lines;
}

export interface ChatOptions {
  onRetry?: () => void;
  onClose?: () => void;
}

const CHANNELS: { id: ClientChatMsg['channel']; label: string }[] = [
  { id: 'sala', label: 'Sala (região)' },
  { id: 'global', label: 'Global' },
  { id: 'equipe', label: 'Equipe' },
];

function channelLabel(channel: ChatLine['channel']): string {
  if (channel === 'sala') return 'sala';
  if (channel === 'global') return 'global';
  if (channel === 'equipe') return 'equipe';
  if (channel === 'privado') return 'privado';
  return 'sistema';
}

function timeLabel(at: number): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Chat de jogadores. Abre com Espaço, fecha com Esc. Enquanto o painel está aberto o
 * movimento fica bloqueado (o Modal cuida disso) e a conversa continua chegando.
 */
export function openChat(root: HTMLElement, opts: ChatOptions = {}): Modal {
  initChatLog();
  const modal = new Modal(root, {
    title: 'Conversa',
    eyebrow: 'Chat da região',
    subtitle: 'Converse com quem está por perto. Seja respeitoso: a moderação do servidor pode mascarar ou bloquear mensagens.',
    className: 'ew-modal--chat',
    onClose: opts.onClose,
  });

  let channel: ClientChatMsg['channel'] = 'sala';
  const log = el('div', { class: 'ew-chat-log', role: 'log' });
  log.setAttribute('aria-live', 'polite');
  const status = el('p', { class: 'ew-chat-status' });
  const p2pBar = el('div', { class: 'ew-p2p-bar', hidden: true });
  const form = el('form', { class: 'ew-chat-form' });
  const input = textInput({ placeholder: 'Escreva uma mensagem e pressione Enter…', maxLength: 240, autocomplete: 'off' });
  const send = button('Enviar', () => undefined, { class: 'ew-btn--primary ew-btn--small' });
  send.type = 'submit';
  input.name = 'mensagem';

  const channelBar = el('div', { class: 'ew-chat-channels', role: 'group', ariaLabel: 'Canal do chat' });
  const team = shellState.me?.user.teamId ?? null;
  for (const c of CHANNELS) {
    if (c.id === 'equipe' && !team) continue;
    const b = el('button', { class: 'ew-tab', type: 'button', text: c.label });
    b.dataset.channel = c.id;
    b.setAttribute('aria-pressed', String(c.id === channel));
    b.addEventListener('click', () => {
      channel = c.id;
      for (const other of channelBar.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b));
    });
    channelBar.append(b);
  }

  const roomInput = textInput({ placeholder: 'Trocar sala (ex.: equipe-01)', maxLength: 24, autocomplete: 'off' });
  roomInput.classList.add('ew-p2p-input');
  roomInput.setAttribute('aria-label', 'Código da sala online');
  const roomForm = el('form', { class: 'ew-p2p-form' });
  const joinBtn = button('Entrar na sala', () => undefined, { class: 'ew-btn--small' });
  joinBtn.type = 'submit';
  roomForm.append(roomInput, joinBtn);
  roomForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const next = roomInput.value.trim();
    if (!next) return;
    roomInput.value = '';
    void multiplayer.switchRoom(next);
  });

  const p2pTop = el('div', { class: 'ew-p2p-top' });
  p2pBar.append(p2pTop, roomForm);

  const renderP2pBar = (state: MultiplayerState = multiplayer.state) => {
    const isRoomMode = state.mode === 'cloudflare' || state.mode === 'p2p';
    p2pBar.hidden = !isRoomMode;
    clearNode(p2pTop);
    if (!isRoomMode) return;

    const code = state.roomCode ?? 'vila-publica';
    const modeLabel =
      state.mode === 'cloudflare' ? `ONLINE WS · Cloudflare · Sala: ${code}` : `ONLINE P2P · Sala: ${code}`;
    roomInput.placeholder = `Trocar sala (atual: ${code})`;
    p2pTop.append(
      el('span', { class: 'ew-pill ew-pill--ok', text: modeLabel }),
      el('span', {
        class: 'ew-small ew-muted',
        text: `${state.online} aqui · ${state.totalInRoom ?? state.online} na sala`,
      }),
      button('Copiar convite', async () => {
        const url = multiplayer.inviteUrl();
        if (!url) return;
        try {
          await navigator.clipboard.writeText(url);
          toast('Link da sala copiado! Envie para seus colegas entrarem juntos.', 'success');
        } catch {
          toast(`Convite: ${url}`, 'info', 6000);
        }
      }, { class: 'ew-btn--primary ew-btn--small' }),
    );
  };

  const renderStatus = (state: MultiplayerState = multiplayer.state) => {
    clearNode(status);
    const dot = el('span', { class: `ew-dot ew-dot--${state.status === 'online' ? 'online' : state.status === 'connecting' ? 'connecting' : 'offline'}` });
    status.append(dot, el('span', { text: `${state.detail}${state.status === 'online' ? ` · ${state.online} jogador(es) por perto` : ''}` }));
    input.disabled = state.status !== 'online';
    send.disabled = state.status !== 'online';
    log.dataset.status = state.status;
    renderP2pBar(state);
  };

  const renderLog = () => {
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    clearNode(log);
    if (!lines.length) {
      log.append(el('p', { class: 'ew-empty', text: 'Nenhuma mensagem ainda. Diga olá para a sua equipe.' }));
    } else {
      for (const line of lines) {
        if (line.kind === 'system') {
          const item = el('div', { class: 'ew-chat-msg ew-chat-msg--system' });
          item.append(el('span', { text: line.text }));
          log.append(item);
          continue;
        }
        const item = el('div', { class: `ew-chat-msg ${line.mine ? 'ew-chat-msg--mine' : ''}` });
        item.append(
          el('b', { text: `${line.author} · ${channelLabel(line.channel)}` }),
          document.createTextNode(` ${line.text} `),
          el('span', { class: 'ew-small ew-muted', text: timeLabel(line.at) }),
        );
        log.append(item);
      }
    }
    if (nearBottom) log.scrollTop = log.scrollHeight;
  };

  const refresh = () => {
    renderStatus();
    renderLog();
  };

  listeners.add(refresh);
  const offStatus = multiplayer.onStatus((s) => renderStatus(s));
  const originalClose = modal.close.bind(modal);
  modal.close = () => {
    listeners.delete(refresh);
    offStatus();
    originalClose();
  };

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const ok = multiplayer.sendChat(text, channel);
    if (ok) {
      input.value = '';
      input.focus();
    } else {
      renderStatus();
    }
  });

  const retry = button('Tentar conectar de novo', () => opts.onRetry?.(), { class: 'ew-btn--small' });
  retry.hidden = multiplayer.state.status === 'online';

  modal.body.append(p2pBar, status, channelBar, log, form, retry);
  form.append(input, send);
  modal.footer.append(
    el('p', { class: 'ew-small ew-muted ew-pc-only', text: 'Espaço abre o chat · Esc fecha' }),
    button('Fechar', () => modal.close(), { class: 'ew-btn--ghost' }),
  );

  refresh();
  queueMicrotask(() => input.focus());
  return modal;
}
