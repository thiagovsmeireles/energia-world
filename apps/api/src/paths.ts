import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Raiz do app da API (apps/api): primeiro diretório acima deste módulo que contém
 * package.json e migrations/. Funciona tanto em src/ (tsx, vitest) quanto em dist/ (bundle tsup).
 */
export function findAppRoot(start = path.dirname(fileURLToPath(import.meta.url))): string {
  let dir = start;
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(dir, 'migrations')) && existsSync(path.join(dir, 'package.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Não foi possível localizar a raiz do app da API (pasta migrations/).');
}

export function migrationsDir(appRoot = findAppRoot()): string {
  return path.join(appRoot, 'migrations');
}
