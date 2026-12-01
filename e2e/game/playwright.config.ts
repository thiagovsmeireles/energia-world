import { defineConfig, devices } from '@playwright/test';

/**
 * E2E do cliente do jogo (Phaser + Vite em modo desenvolvimento, porta 5174).
 * Execute da raiz:  npx playwright test -c e2e/game/playwright.config.ts
 * O Vite dev é necessário porque o sandbox (?sandbox=1) e os ganchos window.__ENERGIA__ existem em DEV.
 */
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: 'list',
  outputDir: './.results',
  use: {
    baseURL: 'http://127.0.0.1:5174',
    viewport: { width: 1280, height: 720 },
    launchOptions: { channel: 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } }],
  webServer: {
    command: 'npm run dev -w @energia/game -- --port 5174',
    cwd: '../..',
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
