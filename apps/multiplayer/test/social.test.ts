import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MSG } from '@energia/shared';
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

const texts = (p: TestPlayer) => p.chat.map((m) => m.text);

describe('canais de chat', () => {
  it('equipe: chega à mesma equipe em QUALQUER sala e não a outras equipes ou sem equipe', async () => {
    const a = await join('t-a', { region: 'vila', teamId: 'eq-1', nick: 'Ana' });
    const sameTeamOtherRoom = await join('t-b', { region: 'campo', teamId: 'eq-1' });
    const otherTeamSameRoom = await join('t-c', { region: 'vila', teamId: 'eq-2' });
    const noTeam = await join('t-d', { region: 'vila', teamId: null });
    a.room.send(MSG.chat, { channel: 'equipe', text: 'reuniao da equipe as oito' });
    await waitFor(() => sameTeamOtherRoom.chat.length > 0, 3000, 'colega de equipe em outra sala');
    expect(sameTeamOtherRoom.chat[0]).toMatchObject({ channel: 'equipe', from: 't-a', text: 'reuniao da equipe as oito' });
    await sleep(200);
    expect(texts(otherTeamSameRoom)).toEqual([]);
    expect(texts(noTeam)).toEqual([]);
    expect(texts(a)).toEqual(['reuniao da equipe as oito']); // autor vê o próprio envio
  });

  it('equipe sem pertencer a uma equipe é recusado com aviso', async () => {
    const a = await join('t-solo', { region: 'rede', teamId: null });
    a.room.send(MSG.chat, { channel: 'equipe', text: 'alguem?' });
    await waitFor(() => a.system.length > 0, 3000);
    expect(a.system[0].text).toMatch(/equipe/i);
  });

  it('global: chega a todas as salas', async () => {
    const a = await join('g-a', { region: 'vila', nick: 'Ana' });
    const b = await join('g-b', { region: 'campo' });
    const c = await join('g-c', { region: 'subestacao' });
    a.room.send(MSG.chat, { channel: 'global', text: 'aviso geral de seguranca' });
    await waitFor(() => b.chat.length > 0 && c.chat.length > 0, 3000, 'entrega global');
    expect(b.chat[0]).toMatchObject({ channel: 'global', from: 'g-a', fromName: 'Ana' });
    expect(c.chat[0].text).toBe('aviso geral de seguranca');
  });

  it('privado: só o destinatário (e o autor) recebem, mesmo em outra sala', async () => {
    const a = await join('p-a', { region: 'vila' });
    const b = await join('p-b', { region: 'cidade' });
    const spy = await join('p-spy', { region: 'cidade' });
    a.room.send(MSG.chat, { channel: 'privado', to: 'p-b', text: 'so entre nos' });
    await waitFor(() => b.chat.length > 0, 3000, 'destinatário');
    expect(b.chat[0]).toMatchObject({ channel: 'privado', from: 'p-a', to: 'p-b', text: 'so entre nos' });
    await sleep(200);
    expect(texts(spy)).toEqual([]);
    expect(texts(a)).toEqual(['so entre nos']);
  });

  it('privado para jogador offline, para si mesmo ou sem destinatário é recusado', async () => {
    const a = await join('p2-a', { region: 'vila' });
    a.room.send(MSG.chat, { channel: 'privado', to: 'ninguem-online', text: 'oi' });
    await waitFor(() => a.system.length > 0, 3000);
    expect(a.system[0].text).toMatch(/online/i);
    a.room.send(MSG.chat, { channel: 'privado', to: 'p2-a', text: 'oi eu' });
    await waitFor(() => a.system.length > 1, 3000);
    expect(a.system[1].text).toMatch(/inválido/i);
    expect(a.chat).toHaveLength(0);
  });

  it('chat de sala NÃO vaza para outras salas', async () => {
    const a = await join('s-a', { region: 'rede' });
    const sameRoom = await join('s-b', { region: 'rede' });
    const other = await join('s-c', { region: 'cidade' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'so da sala' });
    await waitFor(() => sameRoom.chat.length > 0, 3000);
    await sleep(200);
    expect(texts(other)).toEqual([]);
  });

  it('mensagens de canais compartilhados continuam passando pela moderação', async () => {
    const a = await join('m-a', { region: 'vila' });
    const b = await join('m-b', { region: 'campo' });
    a.room.send(MSG.chat, { channel: 'global', text: 'idiota imbecil babaca' });
    await waitFor(() => a.system.length > 0, 3000);
    await sleep(150);
    expect(texts(b)).toEqual([]);
  });
});

describe('bloqueios', () => {
  it('quem bloqueou não recebe em nenhum canal; desbloquear restaura', async () => {
    const author = await join('b-author', { region: 'vila', teamId: 'eq-b' });
    const blocker = await join('b-blocker', { region: 'vila', teamId: 'eq-b' });
    const other = await join('b-other', { region: 'campo', teamId: 'eq-b' });
    blocker.room.send(MSG.block, { userId: 'b-author', blocked: true });
    await sleep(100);
    author.room.send(MSG.chat, { channel: 'sala', text: 'mensagem sala 1' });
    await sleep(120);
    author.room.send(MSG.chat, { channel: 'global', text: 'mensagem global 2' });
    await sleep(120);
    author.room.send(MSG.chat, { channel: 'equipe', text: 'mensagem equipe 3' });
    await sleep(120);
    author.room.send(MSG.chat, { channel: 'privado', to: 'b-blocker', text: 'mensagem privada 4' });
    await waitFor(() => other.chat.length >= 2, 3000, 'terceiro recebe global e equipe');
    await sleep(200);
    expect(texts(blocker)).toEqual([]);
    expect(texts(other)).toEqual(expect.arrayContaining(['mensagem global 2', 'mensagem equipe 3']));

    blocker.room.send(MSG.block, { userId: 'b-author', blocked: false });
    await sleep(100);
    author.room.send(MSG.chat, { channel: 'sala', text: 'depois de desbloquear' });
    await waitFor(() => blocker.chat.length > 0, 3000, 'volta a receber');
    expect(texts(blocker)).toEqual(['depois de desbloquear']);
  });

  it('bloqueios persistidos na API são aplicados no login', async () => {
    server.api.set({ userId: 'bp-blocker', blocked: ['bp-author'] });
    const author = await join('bp-author', { region: 'rede' });
    const blocker = await join('bp-blocker', { region: 'rede' });
    const other = await join('bp-other', { region: 'rede' });
    author.room.send(MSG.chat, { channel: 'sala', text: 'oi pessoal' });
    await waitFor(() => other.chat.length > 0, 3000);
    await sleep(150);
    expect(texts(blocker)).toEqual([]);
  });

  it('histórico entregue a quem entra omite autores bloqueados', async () => {
    const author = await join('bh-author', { region: 'subestacao' });
    author.room.send(MSG.chat, { channel: 'sala', text: 'dito antes' });
    await waitFor(() => author.chat.length > 0, 3000);
    server.api.set({ userId: 'bh-reader', blocked: ['bh-author'] });
    const reader = await join('bh-reader', { region: 'subestacao' });
    await waitFor(() => reader.history.length > 0, 3000, 'histórico');
    expect(reader.history[0].some((m) => m.from === 'bh-author' || m.text === 'dito antes')).toBe(false);
  });

  it('bloqueios inválidos são ignorados', async () => {
    const a = await join('bi-a', { region: 'cidade' });
    const b = await join('bi-b', { region: 'cidade' });
    for (const bad of [null, 'x', { userId: 5, blocked: true }, { userId: 'bi-b' }, { userId: 'bi-a', blocked: true }]) a.room.send(MSG.block, bad);
    await sleep(100);
    b.room.send(MSG.chat, { channel: 'sala', text: 'ainda recebo?' });
    await waitFor(() => a.chat.length > 0, 3000);
  });
});

describe('denúncias', () => {
  it('captura autor e trecho do histórico do SERVIDOR (ignora o que o cliente alega)', async () => {
    const offender = await join('d-offender', { region: 'vila', nick: 'Ofensor' });
    const victim = await join('d-victim', { region: 'vila' });
    const innocent = await join('d-innocent', { region: 'vila' });
    offender.room.send(MSG.chat, { channel: 'sala', text: 'conversa sobre o servico de hoje' });
    await waitFor(() => victim.chat.length > 0, 3000);
    const messageId = victim.chat[0].id;
    victim.room.send(MSG.report, { messageId, targetUserId: 'd-offender', reason: 'comportamento inadequado', excerpt: 'TEXTO FORJADO', reporterId: 'outro' });
    await waitFor(() => server.api.reports.length > 0, 3000, 'denúncia enviada à API');
    expect(server.api.reports[0]).toEqual({
      reporterId: 'd-victim',
      targetUserId: 'd-offender',
      messageId,
      excerpt: 'conversa sobre o servico de hoje',
      reason: 'comportamento inadequado',
    });
    await waitFor(() => victim.system.some((m) => m.kind === 'info'), 3000, 'confirmação ao denunciante');
    expect(innocent.system).toHaveLength(0);
  });

  it('por targetSessionId usa a mensagem mais recente do autor; duplicada é recusada', async () => {
    const before = server.api.reports.length;
    const offender = await join('d2-offender', { region: 'campo' });
    const victim = await join('d2-victim', { region: 'campo' });
    offender.room.send(MSG.chat, { channel: 'sala', text: 'primeira fala' });
    await waitFor(() => victim.chat.length > 0, 3000);
    await sleep(60);
    offender.room.send(MSG.chat, { channel: 'sala', text: 'segunda fala' });
    await waitFor(() => victim.chat.length > 1, 3000);
    victim.room.send(MSG.report, { targetSessionId: offender.room.sessionId, reason: 'assedio' });
    await waitFor(() => server.api.reports.length > before, 3000);
    expect(server.api.reports.at(-1)).toMatchObject({ targetUserId: 'd2-offender', excerpt: 'segunda fala' });
    victim.room.send(MSG.report, { targetSessionId: offender.room.sessionId, reason: 'assedio' });
    await waitFor(() => victim.system.filter((m) => /já denunciou/i.test(m.text)).length > 0, 3000);
    expect(server.api.reports.length).toBe(before + 1);
  });

  it('recusa denunciar a si mesmo, mensagem inexistente e autor divergente', async () => {
    const before = server.api.reports.length;
    const a = await join('d3-a', { region: 'rede' });
    const b = await join('d3-b', { region: 'rede' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'minha mensagem' });
    await waitFor(() => b.chat.length > 0, 3000);
    const id = a.chat[0].id;
    a.room.send(MSG.report, { messageId: id, reason: 'teste proprio' });
    b.room.send(MSG.report, { messageId: 'id-inexistente', reason: 'nao existe' });
    b.room.send(MSG.report, { messageId: id, targetUserId: 'outra-pessoa', reason: 'autor errado' });
    await waitFor(() => a.system.length > 0 && b.system.length > 1, 3000);
    expect(a.system[0].text).toMatch(/a si mesmo/i);
    await sleep(100);
    expect(server.api.reports.length).toBe(before);
  });

  it('não permite denunciar mensagem privada que o denunciante não viu', async () => {
    const before = server.api.reports.length;
    const a = await join('d4-a', { region: 'vila' });
    const b = await join('d4-b', { region: 'vila' });
    const c = await join('d4-c', { region: 'vila' });
    a.room.send(MSG.chat, { channel: 'privado', to: 'd4-b', text: 'segredo' });
    await waitFor(() => b.chat.length > 0, 3000);
    c.room.send(MSG.report, { messageId: b.chat[0].id, reason: 'tentando ver' });
    await waitFor(() => c.system.length > 0, 3000);
    expect(c.system[0].kind).toBe('aviso');
    expect(server.api.reports.length).toBe(before);
    // o destinatário pode denunciar
    b.room.send(MSG.report, { messageId: b.chat[0].id, reason: 'conteudo improprio' });
    await waitFor(() => server.api.reports.length === before + 1, 3000);
    expect(server.api.reports.at(-1)).toMatchObject({ reporterId: 'd4-b', targetUserId: 'd4-a', excerpt: 'segredo' });
  });

  it('API fora do ar: avisa o denunciante e permite tentar de novo depois', async () => {
    const before = server.api.reports.length;
    const a = await join('d5-a', { region: 'cidade' });
    const b = await join('d5-b', { region: 'cidade' });
    a.room.send(MSG.chat, { channel: 'sala', text: 'fala ofensiva' });
    await waitFor(() => b.chat.length > 0, 3000);
    const messageId = b.chat[0].id;
    server.api.down = true;
    b.room.send(MSG.report, { messageId, reason: 'ofensa' });
    await waitFor(() => b.system.some((m) => m.kind === 'erro'), 3000, 'aviso de falha');
    server.api.down = false;
    b.room.send(MSG.report, { messageId, reason: 'ofensa' });
    await waitFor(() => server.api.reports.length === before + 1, 3000, 'reenvio');
  });
});

describe('presença', () => {
  it('MSG.presence devolve os usuários online com região, tipo de sala e equipe; atualiza ao sair', async () => {
    const a = await join('o-a', { region: 'vila', nick: 'Alice', teamId: 'eq-o' });
    const b = await join('o-b', { region: 'campo', nick: 'Bruno', teamId: 'eq-o' });
    a.room.send(MSG.presence, {});
    await waitFor(() => a.presence.length > 0, 3000, 'lista inicial');
    const list = a.presence.at(-1)!;
    expect(list.find((u) => u.userId === 'o-b')).toEqual({ userId: 'o-b', nickname: 'Bruno', region: 'campo', roomKind: 'regiao', teamId: 'eq-o' });
    expect(list.find((u) => u.userId === 'o-a')).toMatchObject({ nickname: 'Alice', region: 'vila' });
    // sem dados além dos previstos
    expect(Object.keys(list[0]).sort()).toEqual(['nickname', 'region', 'roomKind', 'teamId', 'userId']);

    await b.room.leave();
    await waitFor(() => !a.presence.at(-1)!.some((u) => u.userId === 'o-b'), 4000, 'atualização após sair');
  });

  it('pedidos em excesso são limitados', async () => {
    const a = await join('o-rate', { region: 'rede' });
    for (let i = 0; i < 20; i++) a.room.send(MSG.presence, {});
    await sleep(400);
    expect(a.presence.length).toBeLessThanOrEqual(4);
  });
});
