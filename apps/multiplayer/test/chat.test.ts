import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIMITS, MSG } from '@energia/shared';
import { connect, leaveAll, sleep, startTestServer, waitFor, type TestPlayer, type TestServer } from './helpers';

let server: TestServer;
const players: TestPlayer[] = [];

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await leaveAll(players);
  await server.stop();
});

async function join(userId: string, o: Parameters<typeof connect>[2] = {}): Promise<TestPlayer> {
  const p = await connect(server, userId, o);
  players.push(p);
  await waitFor(() => p.me(), 3000, `estado de ${userId}`);
  return p;
}

describe('chat de sala moderado', () => {
  it('mensagem limpa chega a todos (e ao autor) com id, autor e horário do servidor', async () => {
    const a = await join('c-a', { region: 'vila', nick: 'Ana' });
    const b = await join('c-b', { region: 'vila', nick: 'Beto' });
    const before = Date.now();
    a.room.send(MSG.chat, { channel: 'sala', text: 'Bom dia, equipe!' });
    await waitFor(() => b.chat.length > 0 && a.chat.length > 0, 3000, 'mensagem entregue');
    expect(b.chat[0]).toMatchObject({ channel: 'sala', from: 'c-a', fromName: 'Ana', text: 'Bom dia, equipe!' });
    expect(b.chat[0].id).toMatch(/[0-9a-f-]{36}/);
    expect(b.chat[0].at).toBeGreaterThanOrEqual(before);
    expect(a.chat[0].id).toBe(b.chat[0].id);
  });

  it('não confia no remetente informado pelo cliente', async () => {
    const a = await join('c-spoof-a', { region: 'rede', nick: 'Real' });
    const b = await join('c-spoof-b', { region: 'rede' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'oi', from: 'admin', fromName: 'Administrador', at: 1 });
    await waitFor(() => b.chat.length > 0, 3000);
    expect(b.chat[0]).toMatchObject({ from: 'c-spoof-a', fromName: 'Real' });
    expect(b.chat[0].at).toBeGreaterThan(1000);
  });

  it('palavrão isolado em frase longa é mascarado e o autor é avisado', async () => {
    const a = await join('c-mask-a', { region: 'campo' });
    const b = await join('c-mask-b', { region: 'campo' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'Verifiquem o painel da subestacao com muito cuidado para nao ocorrer nenhuma merda hoje' });
    await waitFor(() => b.chat.length > 0, 3000, 'mensagem mascarada');
    expect(b.chat[0].masked).toBe(true);
    expect(b.chat[0].text.toLowerCase()).not.toContain('merda');
    expect(a.system.some((m) => m.kind === 'info')).toBe(true);
  });

  it('ofensa pesada é bloqueada: ninguém recebe e o autor recebe MSG.system', async () => {
    const a = await join('c-block-a', { region: 'subestacao' });
    const b = await join('c-block-b', { region: 'subestacao' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'idiota imbecil babaca' });
    await waitFor(() => a.system.length > 0, 3000, 'aviso ao autor');
    expect(a.system[0].kind).toBe('aviso');
    await sleep(150);
    expect(b.chat).toHaveLength(0);
    expect(a.chat).toHaveLength(0);
  });

  it('links externos são bloqueados', async () => {
    const a = await join('c-link-a', { region: 'cidade' });
    const b = await join('c-link-b', { region: 'cidade' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'veja https://site-malicioso.example/promo' });
    await waitFor(() => a.system.length > 0, 3000);
    await sleep(100);
    expect(b.chat).toHaveLength(0);
  });

  it('spam é limitado por frequência', async () => {
    const a = await join('c-spam-a', { region: 'vila', nick: 'Spammer' });
    const b = await join('c-spam-b', { region: 'vila' });
    for (let i = 0; i < 9; i++) a.room.send(MSG.chat, { channel: 'sala', text: `mensagem numero ${i} diferente` });
    await waitFor(() => a.system.some((m) => /Muitas mensagens/i.test(m.text)), 3000, 'aviso de limite');
    await sleep(200);
    expect(b.chat.filter((m) => m.from === 'c-spam-a').length).toBe(LIMITS.chatMessagesPerWindow);
  });

  it('mensagem acima do limite de caracteres é recusada', async () => {
    const a = await join('c-long-a', { region: 'rede' });
    const b = await join('c-long-b', { region: 'rede' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'a'.repeat(LIMITS.chatMaxLength + 1) });
    await waitFor(() => a.system.length > 0, 3000);
    expect(a.system[0].text).toMatch(/caracteres/);
    await sleep(100);
    expect(b.chat).toHaveLength(0);
  });

  it('entradas de chat inválidas são ignoradas', async () => {
    const a = await join('c-bad-a', { region: 'campo' });
    const b = await join('c-bad-b', { region: 'campo' });
    for (const bad of [null, 7, 'oi', { channel: 'sala' }, { channel: 'sala', text: 5 }, { channel: 'inexistente', text: 'oi' }, { channel: 'privado', text: 'oi' }, { channel: 'sala', text: 'x'.repeat(3500) }]) {
      a.room.send(MSG.chat, bad);
    }
    await sleep(200);
    expect(b.chat).toHaveLength(0);
    a.room.send(MSG.chat, { channel: 'sala', text: 'ainda funciona' });
    await waitFor(() => b.chat.length === 1, 3000);
  });

  it('histórico volátil da sala é entregue a quem entra (nada persistido)', async () => {
    const a = await join('c-vol-a', { region: 'subestacao' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'mensagem volatil' });
    await waitFor(() => a.chat.length > 0, 3000);
    const late = await join('c-vol-late', { region: 'subestacao' });
    await waitFor(() => late.history.length > 0, 3000, 'histórico volátil ao entrar');
    expect(late.history[0].map((m) => m.text)).toContain('mensagem volatil');
  });

  it('silenciamento vindo da API impede o envio', async () => {
    const until = new Date(Date.now() + 3_600_000).toISOString();
    server.api.set({ userId: 'c-muted', muted: true, mutedUntil: until });
    const a = await join('c-muted', { region: 'cidade' });
    const b = await join('c-muted-peer', { region: 'cidade' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'alguem me ouve?' });
    await waitFor(() => a.system.length > 0, 3000);
    expect(a.system[0].text).toMatch(/silenciado/i);
    await sleep(100);
    expect(b.chat).toHaveLength(0);
  });

  it('auto-silenciamento local (ChatModerator) impede o envio', async () => {
    const a = await join('c-auto', { region: 'vila' });
    server.ctx.moderator.mute('c-auto', 60_000);
    a.room.send(MSG.chat, { channel: 'sala', text: 'teste' });
    await waitFor(() => a.system.length > 0, 3000);
    expect(a.system[0].text).toMatch(/silenciado/i);
    server.ctx.moderator.unmute('c-auto');
  });
});
