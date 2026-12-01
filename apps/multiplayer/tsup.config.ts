import { defineConfig } from 'tsup';

/**
 * Bundle ESM do servidor. Os pacotes do monorepo (@energia/*) exportam TypeScript fonte e são
 * embutidos; bibliotecas de runtime (colyseus, ws, fast-jwt...) ficam externas (node_modules).
 */
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: [/^@energia\//],
  external: ['@colyseus/ws-transport', 'ws'],
});
