import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@energia/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
      '@energia/moderation': path.resolve(__dirname, 'packages/moderation/src/index.ts'),
      '@energia/knowledge': path.resolve(__dirname, 'packages/knowledge/src/index.ts'),
      '@energia/missions': path.resolve(__dirname, 'packages/missions/src/index.ts'),
      '@energia/game-core': path.resolve(__dirname, 'packages/game-core/src/index.ts'),
      '@energia/ui': path.resolve(__dirname, 'packages/ui/src/index.ts'),
      '@energia/contracts': path.resolve(__dirname, 'packages/contracts/src/index.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/.next/**', 'e2e/**'],
    testTimeout: 20_000,
  },
});
