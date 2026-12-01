import { defineConfig } from 'tsup';

/**
 * Bundle ESM do servidor. Pacotes do monorepo (@energia/*) exportam TypeScript fonte e por isso são
 * incorporados ao bundle; dependências de terceiros permanecem externas (instaladas via node_modules).
 */
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: [/^@energia\//],
});
