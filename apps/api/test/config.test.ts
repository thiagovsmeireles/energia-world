import { describe, expect, it } from 'vitest';
import { ConfigError, DEV_INTERNAL_API_KEY, DEV_JWT_SECRET, insecureDefaultsInUse, loadConfig } from '../src/config';

describe('configuração', () => {
  it('desenvolvimento usa os defaults compartilhados com o multiplayer e avisa que são inseguros', () => {
    const c = loadConfig({ NODE_ENV: 'development' });
    expect(c).toMatchObject({ port: 3333, host: '127.0.0.1', jwtSecret: DEV_JWT_SECRET, internalApiKey: DEV_INTERNAL_API_KEY, seedDemo: true });
    expect(insecureDefaultsInUse(c)).toEqual(expect.arrayContaining(['JWT_SECRET', 'INTERNAL_API_KEY']));
  });

  it('produção recusa segredos ausentes, padrões de desenvolvimento e curtos', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(ConfigError);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: DEV_JWT_SECRET, INTERNAL_API_KEY: DEV_INTERNAL_API_KEY })).toThrow(/padrão de desenvolvimento/);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'curto', INTERNAL_API_KEY: 'x'.repeat(40) })).toThrow(/32 caracteres/);
  });

  it('produção válida desliga o seed demo por padrão e exige senha própria quando ligado', () => {
    const ok = { NODE_ENV: 'production', JWT_SECRET: 'j'.repeat(40), INTERNAL_API_KEY: 'k'.repeat(40) };
    expect(loadConfig(ok).seedDemo).toBe(false);
    expect(() => loadConfig({ ...ok, SEED_DEMO: 'true' })).toThrow(/SEED_DEMO_PASSWORD/);
    expect(loadConfig({ ...ok, SEED_DEMO: 'true', SEED_DEMO_PASSWORD: 'senha-propria-longa' }).seedDemo).toBe(true);
  });

  it('valida porta, CORS e DATABASE_URL', () => {
    expect(() => loadConfig({ PORT_API: '99999' })).toThrow(ConfigError);
    expect(() => loadConfig({ CORS_ORIGINS: 'não-é-origem' })).toThrow(/CORS_ORIGINS/);
    expect(() => loadConfig({ DATABASE_URL: 'mysql://x' })).toThrow(ConfigError);
    expect(loadConfig({ DATABASE_URL: 'postgres://u:p@h:5432/db' }).databaseUrl).toBe('postgres://u:p@h:5432/db');
  });
});
