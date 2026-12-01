import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { energiaAssets } from './vite-plugins/energiaAssets';

const here = path.dirname(fileURLToPath(import.meta.url));
/** Pasta `assets/` na raiz do monorepo: artes, mapas e áudios substituíveis. */
const assetsDir = path.resolve(here, '../../assets');

export default defineConfig({
  root: here,
  // Pages de projeto publica em /<repo>/; desenvolvimento local mantém a raiz.
  base: process.env.VITE_BASE_PATH ?? '/',
  // Os arquivos públicos vêm de assets/ (via plugin), não de apps/game/public.
  publicDir: false,
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    // "assets" fica reservado para as substituições servidas em /game-assets.
    assetsDir: 'bundle',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: { manualChunks: { phaser: ['phaser'] } },
    },
  },
  plugins: [energiaAssets(assetsDir)],
});
