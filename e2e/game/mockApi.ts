import type { Page } from '@playwright/test';
import type { MeResponse } from '@energia/contracts';
import { DEFAULT_APPEARANCE } from '@energia/game-core';
import type { SectorId } from '@energia/shared';

/**
 * Mock tipado da API para E2E do cliente (sem servidor). Autentica uma conta fictícia
 * com token no localStorage e responde /api/auth/me, /api/profile e rotas vazias.
 */
export const TOKEN_KEY = 'energia.world.token.v1';

export function fakeMe(sector: SectorId | null): MeResponse {
  return {
    user: { id: 'u1', username: 'teste.visual', email: 'teste@energia.demo', name: 'Teste Visual', nickname: 'Teste', role: 'COLABORADOR', teamId: null, active: true } as MeResponse['user'],
    profile: {
      id: 'u1', name: 'Teste Visual', nickname: 'Teste', track: null, sector,
      characterCreatedAt: sector ? '2026-12-01T00:00:00.000Z' : null,
      appearance: { ...DEFAULT_APPEARANCE },
    },
    progress: {
      userId: 'u1', xp: 120, level: 2, completedMissions: [], results: [], achievements: [], competencies: {},
      consultedDocs: [], inventory: [], coins: 85, unlocks: [], upgrades: {},
      levelInfo: { level: 2, current: 40, needed: 150, ratio: 0.27 }, recommendations: [], weakCompetencies: [],
    },
    permissions: [],
  };
}

export interface MockHandle { profile: MeResponse['profile']; saves: unknown[] }

export async function mockAuthenticated(page: Page, sector: SectorId | null = 'ELETRICISTA'): Promise<MockHandle> {
  const me = fakeMe(sector);
  const handle: MockHandle = { profile: me.profile, saves: [] };
  await page.addInitScript(([key]) => { try { localStorage.setItem(key!, 'mock-token'); } catch { /* ignore */ } }, [TOKEN_KEY]);
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (url.pathname === '/api/auth/me') return json({ ...me, profile: handle.profile });
    if (url.pathname === '/api/profile' && req.method() === 'PUT') {
      const body = req.postDataJSON() as { sector?: SectorId; nickname?: string; appearance?: typeof me.profile.appearance };
      handle.saves.push(body);
      handle.profile = { ...handle.profile, sector: body.sector ?? handle.profile.sector, nickname: body.nickname ?? handle.profile.nickname, appearance: body.appearance ?? handle.profile.appearance, characterCreatedAt: '2026-12-01T00:00:00.000Z' };
      return json(handle.profile);
    }
    if (url.pathname === '/api/runs/active') return json({ runs: [] });
    if (url.pathname === '/api/missions') return json([]);
    if (url.pathname === '/api/library/structures') return json([]);
    return json({ error: 'not_found', message: 'mock' }, 404);
  });
  return handle;
}
