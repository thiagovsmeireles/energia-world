import type { Page } from '@playwright/test';
import path from 'node:path';
import { createDb, installMockApi, seedSession, type MockDb } from './mockApi';
import type { Role } from '@energia/shared';

export const SHOTS = path.resolve(__dirname, '..', 'screenshots');

export function shot(name: string): { path: string; fullPage: boolean } {
  return { path: path.join(SHOTS, `${name}.png`), fullPage: false };
}

/** Prepara API mockada + sessão já autenticada com o perfil pedido. */
export async function openAs(page: Page, role: Role, url: string): Promise<MockDb> {
  const db = createDb();
  await installMockApi(page, db);
  await seedSession(page, db, role);
  await page.goto(url);
  return db;
}
