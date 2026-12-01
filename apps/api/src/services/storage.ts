import { randomBytes } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const KEY_RE = /^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/;

/**
 * Armazenamento de arquivos enviados à biblioteca. O nome em disco é SEMPRE uma chave aleatória
 * gerada aqui (o nome enviado pelo usuário nunca participa do caminho).
 */
export class UploadStore {
  constructor(private readonly dir: string) {}

  async init(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
  }

  newKey(ext: string): string {
    return `${randomBytes(16).toString('hex')}${ext}`;
  }

  private pathOf(key: string): string {
    if (!KEY_RE.test(key)) throw new Error('Chave de armazenamento inválida');
    return path.join(this.dir, key);
  }

  async save(key: string, data: Buffer): Promise<void> {
    await writeFile(this.pathOf(key), data, { flag: 'wx' });
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await stat(this.pathOf(key))).isFile();
    } catch {
      return false;
    }
  }

  open(key: string): ReadStream {
    return createReadStream(this.pathOf(key));
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }
}
