import path from 'node:path';
import { UPLOAD_LIMITS } from '@energia/contracts';

export type AllowedMime = (typeof UPLOAD_LIMITS.mimeTypes)[number];

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export const MIME_EXTENSION: Record<AllowedMime, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export function isAllowedMime(m: string): m is AllowedMime {
  return (UPLOAD_LIMITS.mimeTypes as readonly string[]).includes(m);
}

/** Detecta o tipo real pelo conteúdo (assinatura mágica). Retorna null se não for um tipo aceito. */
export function detectMime(buf: Buffer): AllowedMime | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIGNATURE)) return 'image/png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function kindOf(mime: AllowedMime): 'pdf' | 'imagem' {
  return mime === 'application/pdf' ? 'pdf' : 'imagem';
}

/**
 * Nome para EXIBIÇÃO apenas (o arquivo em disco usa chave aleatória).
 * Remove diretórios, caracteres de controle e reservados; limita o tamanho; garante a extensão do tipo real.
 */
export function sanitizeDisplayName(original: string | undefined, mime: AllowedMime): string {
  const ext = MIME_EXTENSION[mime];
  const base = path.posix.basename(String(original ?? '').replace(/\\/g, '/'));
  let name = base
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+/, '');
  const currentExt = path.extname(name).toLowerCase();
  let stem = currentExt ? name.slice(0, -currentExt.length) : name;
  stem = stem.slice(0, 120).replace(/[.\s]+$/, '');
  if (!stem) stem = 'arquivo';
  name = `${stem}${ext}`;
  return name;
}

/** Content-Disposition com fallback ASCII e filename* em UTF-8 (RFC 6266/5987). */
export function contentDisposition(filename: string, disposition: 'inline' | 'attachment' = 'inline'): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
