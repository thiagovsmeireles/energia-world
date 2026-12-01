import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

/**
 * E2E do portal/painel (apps/web). A API é MOCKADA com page.route (ver support/mockApi.ts):
 * nenhum outro servidor precisa estar no ar. O Next sobe na porta 3000 (127.0.0.1).
 */
const webDir = path.resolve(__dirname, '../../apps/web');

export default defineConfig({
  testDir: __dirname,
  testMatch: '**/*.spec.ts',
  outputDir: path.resolve(__dirname, '../../test-results/web'),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  // O modo dev compila cada rota na primeira visita (pode levar vários segundos).
  expect: { timeout: 30_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    viewport: { width: 1360, height: 860 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 860 } } }],
  webServer: {
    command: process.env.WEB_E2E_PROD ? 'npx next start -p 3000 -H 127.0.0.1' : 'npx next dev -p 3000 -H 127.0.0.1',
    cwd: webDir,
    url: 'http://127.0.0.1:3000/login',
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
