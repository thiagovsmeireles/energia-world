import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

export const SHOT_DIR = process.env.SHOT_DIR ?? path.join(__dirname, '.screenshots');

export interface WorldState {
  scene: string;
  region: string;
  interior: { id: string; label: string; kind: string } | null;
  player: {
    x: number;
    y: number;
    dir: string;
    moving: boolean;
    vehicleId: string | null;
    vehicleTelemetry?: {
      id: string;
      kmh: number;
      gear: string;
      angle: number;
      reversing: boolean;
      braking: boolean;
      slip: number;
      surface: string;
    } | null;
  };
  target: { kind: string; id: string; label: string; verb: string } | null;
  npcs: { id: string; name: string; x: number; y: number }[];
  camera: { scrollX: number; scrollY: number; zoom: number; width: number; height: number; midX: number; midY: number };
  inputLocked: boolean;
  time: number;
}

/** Abre o sandbox (DEV) e espera o mundo estar pronto. */
export async function openWorld(page: Page, query = ''): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(`/?sandbox=1${query}`);
  try {
    await page.waitForFunction(() => (window as unknown as { __ENERGIA__?: { state(): { scene: string } } }).__ENERGIA__?.state().scene === 'world', null, { timeout: 60_000 });
  } catch (err) {
    throw new Error(`O mundo não iniciou. Erros do navegador: ${errors.join(' | ') || 'nenhum registrado'}`, { cause: err });
  }
  await page.waitForTimeout(800); // fade-in
  (page as unknown as { __errors: string[] }).__errors = errors;
}

export const state = (page: Page) => page.evaluate(() => (window as unknown as { __ENERGIA__: { state(): unknown } }).__ENERGIA__.state()) as Promise<WorldState>;

export async function shot(page: Page, name: string) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const file = path.join(SHOT_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  return file;
}

export const events = (page: Page) => page.evaluate(() => (window as unknown as { __ENERGIA__: { events: { name: string; payload: unknown }[] } }).__ENERGIA__.events.map((e) => ({ name: e.name, payload: e.payload })));
