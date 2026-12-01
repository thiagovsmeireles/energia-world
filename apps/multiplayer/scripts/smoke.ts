/**
 * SMOKE REAL do servidor multiplayer: conecta 2 clientes colyseus.js a um servidor JÁ EM EXECUÇÃO
 * (padrão ws://127.0.0.1:2567) e confere /health, visibilidade mútua, movimento, correção e chat.
 *
 * Uso: npx tsx apps/multiplayer/scripts/smoke.ts [url-http]
 * Usa o JWT_SECRET de desenvolvimento (ou o da variável de ambiente JWT_SECRET).
 */
import { Client } from 'colyseus.js';
import { createSigner } from 'fast-jwt';
import { MSG, ROOMS } from '@energia/shared';
import { DEV_JWT_SECRET } from '../src/config';

const base = process.argv[2] ?? 'http://127.0.0.1:2567';
const wsBase = base.replace(/^http/, 'ws');
const sign = createSigner({ key: process.env.JWT_SECRET ?? DEV_JWT_SECRET, algorithm: 'HS256', expiresIn: 60_000 });

function tokenFor(sub: string, nick: string, role: string): string {
  return sign({ sub, nick, role, teamId: 'equipe-smoke' });
}

let failures = 0;
function check(name: string, ok: boolean, detail = ''): void {
  console.info(`${ok ? 'OK   ' : 'FALHA'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
}

function waitFor<T>(fn: () => T | undefined | false, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tick = () => {
      const v = fn();
      if (v) return resolve(v as T);
      if (Date.now() - t0 > timeoutMs) return reject(new Error('tempo esgotado'));
      setTimeout(tick, 25);
    };
    tick();
  });
}

async function main(): Promise<void> {
  const health = (await (await fetch(`${base}/health`)).json()) as { ok: boolean; service: string; presence: string };
  check('GET /health', health.ok && health.service === 'multiplayer', JSON.stringify(health));

  const a = new Client(wsBase);
  const b = new Client(wsBase);
  const roomA = await a.joinOrCreate(ROOMS.region, { token: tokenFor('smoke-a', 'Ana', 'COLABORADOR'), region: 'vila' });
  const roomB = await b.joinOrCreate(ROOMS.region, { token: tokenFor('smoke-b', 'Beto', 'INSTRUTOR'), region: 'vila' });
  check('2 clientes na mesma sala', roomA.roomId === roomB.roomId, roomA.roomId);

  const stateA = roomA.state as { players: Map<string, { x: number; y: number; nickname: string }> };
  const stateB = roomB.state as { players: Map<string, { x: number; y: number; nickname: string }> };
  await waitFor(() => stateA.players.size === 2 && stateB.players.size === 2);
  check('se veem mutuamente', true, `A vê ${[...stateA.players.values()].map((p) => p.nickname).join(',')}`);

  const me = stateA.players.get(roomA.sessionId)!;
  const x0 = me.x;
  const y0 = me.y;
  roomA.send(MSG.move, { x: x0 + 10, y: y0, dir: 'right', moving: true, seq: 1 });
  await waitFor(() => stateB.players.get(roomA.sessionId)?.x === x0 + 10);
  check('movimento válido sincroniza', true);

  const corrections: Array<{ x: number; y: number; seq: number }> = [];
  roomA.onMessage(MSG.correction, (m) => corrections.push(m));
  roomA.send(MSG.move, { x: x0 + 2000, y: y0, dir: 'right', moving: true, seq: 2 });
  await waitFor(() => corrections.length > 0);
  check('speed-hack corrigido', corrections[0].x === x0 + 10 && corrections[0].seq === 2);

  const received: Array<{ text: string; fromName: string }> = [];
  roomB.onMessage(MSG.chat, (m) => received.push(m));
  roomA.send(MSG.chat, { channel: 'sala', text: 'Bom dia, equipe!' });
  await waitFor(() => received.length > 0);
  check('chat de sala chega ao outro cliente', received[0].text === 'Bom dia, equipe!' && received[0].fromName === 'Ana');

  let rejected = false;
  try {
    await new Client(wsBase).joinOrCreate(ROOMS.region, { token: 'invalido', region: 'vila' });
  } catch {
    rejected = true;
  }
  check('token inválido rejeitado', rejected);

  await roomA.leave();
  await roomB.leave();
}

main()
  .catch((err: unknown) => {
    console.error('Erro no smoke:', (err as Error).message);
    failures++;
  })
  .finally(() => {
    console.info(failures === 0 ? 'SMOKE OK' : `SMOKE COM ${failures} FALHA(S)`);
    process.exit(failures === 0 ? 0 : 1);
  });
