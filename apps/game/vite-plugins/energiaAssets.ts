import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/**
 * Plugin Vite "energia-assets".
 *
 * - Serve a pasta `assets/` da raiz do monorepo em `/game-assets/*` (dev e build).
 * - Expõe o módulo virtual `virtual:energia-assets` com a LISTA de arquivos existentes,
 *   para que o jogo saiba quais artes/mapas/áudios foram substituídos sem gerar 404.
 * - No build, copia os arquivos para `dist/game-assets/`.
 * - Em dev, qualquer arquivo adicionado/alterado/removido em `assets/` força recarga completa.
 */
export const VIRTUAL_ID = 'virtual:energia-assets';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
export const ASSET_URL_PREFIX = '/game-assets/';
const ALLOWED_EXT = /\.(png|json|ogg|mp3|wav|m4a|webm)$/i;

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
};

/** Lista recursiva de arquivos permitidos, em caminhos relativos com "/". */
export function listAssetFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (abs: string, rel: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const childAbs = path.join(abs, e.name);
      const childRel = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(childAbs, childRel);
      else if (e.isFile() && ALLOWED_EXT.test(e.name)) out.push(childRel);
    }
  };
  walk(dir, '');
  return out.sort();
}

/** Resolve um caminho de URL para dentro de `root`, recusando travessia de diretório. */
function safeResolve(root: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0] ?? '');
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const abs = path.resolve(root, '.' + path.posix.normalize('/' + decoded));
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (!abs.startsWith(rootWithSep)) return null;
  if (!ALLOWED_EXT.test(abs)) return null;
  return abs;
}

export function energiaAssets(assetsDir: string): Plugin {
  const root = path.resolve(assetsDir);
  let outDir = '';
  let isBuild = false;
  let base = '/';

  return {
    name: 'energia-assets',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      isBuild = config.command === 'build';
      base = config.base;
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      const files = listAssetFiles(root);
      const assetBase = `${base.endsWith('/') ? base : `${base}/`}game-assets/`;
      return `export const ASSET_FILES = ${JSON.stringify(files)};\nexport const ASSET_BASE = ${JSON.stringify(assetBase)};\n`;
    },
    configureServer(server) {
      server.watcher.add(root);
      const onFsChange = (file: string) => {
        if (!path.resolve(file).startsWith(root)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', onFsChange);
      server.watcher.on('unlink', onFsChange);
      server.watcher.on('change', onFsChange);

      server.middlewares.use(ASSET_URL_PREFIX, (req, res, next) => {
        const abs = safeResolve(root, req.url ?? '');
        if (!abs || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', MIME[path.extname(abs).toLowerCase()] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(abs).pipe(res);
      });
    },
    closeBundle() {
      // O dev server também dispara closeBundle ao encerrar: só copia em build.
      if (!isBuild || !outDir) return;
      const target = path.join(outDir, ASSET_URL_PREFIX.replace(/\//g, ''));
      for (const rel of listAssetFiles(root)) {
        const dst = path.join(target, ...rel.split('/'));
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(path.join(root, ...rel.split('/')), dst);
      }
    },
  };
}
