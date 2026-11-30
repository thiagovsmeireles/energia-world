import { describe, expect, it } from 'vitest';
import { checkLinks, checkProfanity } from './filter';
import { ChatModerator } from './moderator';

describe('checkProfanity', () => {
  it('detecta palavrão simples e com acento/maiúsculas', () => {
    expect(checkProfanity('que PORRA é essa').clean).toBe(false);
    expect(checkProfanity('Bom dia equipe, vamos ao trabalho').clean).toBe(true);
  });
  it('detecta variações ortográficas e leet-speak', () => {
    expect(checkProfanity('p0rr4').clean).toBe(false);
    expect(checkProfanity('karalhoooo').clean).toBe(false);
    expect(checkProfanity('m3rd@').clean).toBe(false);
  });
  it('detecta evasão por separação', () => {
    expect(checkProfanity('p o r r a').clean).toBe(false);
    expect(checkProfanity('m.e.r.d.a').clean).toBe(false);
  });
  it('não gera falso positivo em termos técnicos', () => {
    expect(checkProfanity('verifique o curto circuito no computador').clean).toBe(true);
    expect(checkProfanity('pegue o macaco hidráulico no almoxarifado').clean).toBe(true);
    expect(checkProfanity('documento do curso de reputação').clean).toBe(true);
  });
  it('mascara a palavra ofensiva', () => {
    const r = checkProfanity('isso é uma merda mesmo');
    expect(r.masked).not.toContain('merda');
    expect(r.masked).toContain('isso');
  });
});

describe('checkLinks', () => {
  it('bloqueia encurtadores e domínios externos', () => {
    expect(checkLinks('veja bit.ly/abc').suspicious.length).toBe(1);
    expect(checkLinks('acesse http://premio-gratis.xyz').suspicious.length).toBe(1);
  });
  it('permite domínio autorizado', () => {
    const r = checkLinks('https://intranet.construtoraenergia.com.br/doc', ['construtoraenergia.com.br']);
    expect(r.suspicious.length).toBe(0);
    expect(r.allowed.length).toBe(1);
  });
  it('compara encurtadores por domínio completo, não por substring', () => {
    // "intranet.co..." contém "t.co" mas não é o encurtador t.co
    expect(checkLinks('https://intranet.construtoraenergia.com.br', ['construtoraenergia.com.br']).allowed.length).toBe(1);
    // encurtador real continua bloqueado mesmo se alguém o colocar na lista de permitidos
    expect(checkLinks('https://t.co/xyz', ['t.co']).suspicious.length).toBe(1);
  });
  it('não é enganado por query, fragmento ou credenciais embutidas', () => {
    const allow = ['construtoraenergia.com.br'];
    expect(checkLinks('https://evil.com?x=.construtoraenergia.com.br', allow).allowed.length).toBe(0);
    expect(checkLinks('https://evil.com#.construtoraenergia.com.br', allow).allowed.length).toBe(0);
    expect(checkLinks('https://construtoraenergia.com.br@evil.com/x', allow).allowed.length).toBe(0);
    expect(checkLinks('https://www.construtoraenergia.com.br:8443/doc', allow).allowed.length).toBe(1);
  });
  it('hospedagens públicas não são permitidas por padrão', () => {
    const m = new ChatModerator();
    const v = m.evaluate('u1', 'olha isso https://qualquer.github.io/premio');
    expect(v.action).not.toBe('allow');
  });
});

describe('ChatModerator', () => {
  it('aplica limite de frequência', () => {
    const m = new ChatModerator({ messagesPerWindow: 2, windowMs: 1000 });
    expect(m.evaluate('u', 'oi 1', 0).action).toBe('allow');
    expect(m.evaluate('u', 'oi 2', 1).action).toBe('allow');
    expect(m.evaluate('u', 'oi 3', 2).action).toBe('block');
    expect(m.evaluate('u', 'oi 4', 2000).action).toBe('allow');
  });
  it('detecta spam repetido', () => {
    const m = new ChatModerator({ messagesPerWindow: 50 });
    m.evaluate('u', 'compre agora', 0);
    m.evaluate('u', 'compre agora', 1);
    expect(m.evaluate('u', 'compre agora', 2).action).toBe('block');
  });
  it('silencia automaticamente por reincidência', () => {
    const m = new ChatModerator({ messagesPerWindow: 50, autoMuteThreshold: 3 });
    m.evaluate('u', 'merda', 0);
    m.evaluate('u', 'porra', 10);
    m.evaluate('u', 'bosta', 20);
    expect(m.isMuted('u', 30)).toBe(true);
    expect(m.evaluate('u', 'bom dia', 40).action).toBe('block');
  });
  it('mascara ofensa isolada em frase longa (contexto)', () => {
    const m = new ChatModerator();
    const v = m.evaluate('x', 'cara essa chuva atrapalhou demais o serviço que merda hoje', 0);
    expect(v.action).toBe('mask');
  });
});
