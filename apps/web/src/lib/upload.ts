import { UPLOAD_LIMITS } from '@energia/contracts';
import type { DocAttachment } from '@energia/knowledge';

/**
 * Validação de anexos no cliente (antecipa o erro para o usuário).
 * A API continua sendo a autoridade: verifica tipo, tamanho e assinatura do conteúdo.
 */
export type AllowedMime = (typeof UPLOAD_LIMITS.mimeTypes)[number];

const EXTENSIONS: Record<AllowedMime, readonly string[]> = {
  'application/pdf': ['pdf'],
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/webp': ['webp'],
};

export interface UploadCandidate {
  name: string;
  type: string;
  size: number;
}

export type UploadCheck = { ok: true; mime: AllowedMime; kind: DocAttachment['kind'] } | { ok: false; error: string };

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

function isAllowedMime(t: string): t is AllowedMime {
  return (UPLOAD_LIMITS.mimeTypes as readonly string[]).includes(t);
}

function mimeFromExtension(ext: string): AllowedMime | null {
  for (const [mime, exts] of Object.entries(EXTENSIONS) as [AllowedMime, readonly string[]][]) {
    if (exts.includes(ext)) return mime;
  }
  return null;
}

export function kindOf(mime: AllowedMime): DocAttachment['kind'] {
  return mime === 'application/pdf' ? 'pdf' : 'imagem';
}

export const UPLOAD_ACCEPT = [...UPLOAD_LIMITS.mimeTypes, '.pdf', '.png', '.jpg', '.jpeg', '.webp'].join(',');
export const UPLOAD_MAX_LABEL = `${UPLOAD_LIMITS.maxBytes / (1024 * 1024)} MB`;

export function validateUpload(file: UploadCandidate): UploadCheck {
  if (!file.name.trim()) return { ok: false, error: 'Arquivo sem nome.' };
  if (file.size <= 0) return { ok: false, error: 'O arquivo está vazio.' };
  if (file.size > UPLOAD_LIMITS.maxBytes) return { ok: false, error: `O arquivo excede o limite de ${UPLOAD_MAX_LABEL}.` };
  const ext = extensionOf(file.name);
  const declared = file.type.toLowerCase();
  // Alguns navegadores não informam o tipo: infere pela extensão.
  const mime = declared ? (isAllowedMime(declared) ? declared : null) : mimeFromExtension(ext);
  if (!mime) return { ok: false, error: 'Tipo de arquivo não permitido. Envie PDF, PNG, JPEG ou WEBP.' };
  if (!EXTENSIONS[mime].includes(ext)) return { ok: false, error: 'A extensão do arquivo não corresponde ao tipo informado.' };
  return { ok: true, mime, kind: kindOf(mime) };
}

/** Detecta o tipo real pelos primeiros bytes (assinatura). */
export function detectSignature(bytes: Uint8Array): AllowedMime | null {
  const startsWith = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // %PDF-
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp'; // RIFF....WEBP
  return null;
}

/** Confere se a assinatura do conteúdo corresponde ao tipo validado pelo nome/tipo. */
export function signatureMatches(bytes: Uint8Array, expected: AllowedMime): boolean {
  return detectSignature(bytes) === expected;
}

/** Caminho autenticado para baixar um anexo (usa a URL declarada pela API quando for do próprio serviço). */
export function attachmentPath(att: Pick<DocAttachment, 'id' | 'url'>, filePath: (id: string) => string): string {
  return att.url && att.url.startsWith('/api/') ? att.url : filePath(att.id);
}
