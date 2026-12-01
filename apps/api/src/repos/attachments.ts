import { API, type DocAttachment, type DocumentFileRow } from '@energia/contracts';
import type { Queryable } from '../db';
import type { AllowedMime } from '../lib/files';
import { iso } from '../lib/sql';

export interface AttachmentRow {
  id: string;
  doc_id: string;
  filename: string;
  mime: AllowedMime;
  kind: 'pdf' | 'imagem';
  size_bytes: number;
  storage_key: string;
  uploaded_by: string | null;
  uploaded_at: Date;
}

const COLS = 'id, doc_id, filename, mime, kind, size_bytes, storage_key, uploaded_by, uploaded_at';

export function toDocAttachment(a: AttachmentRow): DocAttachment {
  return { id: a.id, kind: a.kind, filename: a.filename, url: API.library.file(a.id), sizeBytes: a.size_bytes };
}

export async function insertAttachment(q: Queryable, a: Omit<AttachmentRow, 'uploaded_at'>): Promise<AttachmentRow> {
  const r = await q.query<AttachmentRow>(
    `INSERT INTO attachments (id, doc_id, filename, mime, kind, size_bytes, storage_key, uploaded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLS}`,
    [a.id, a.doc_id, a.filename, a.mime, a.kind, a.size_bytes, a.storage_key, a.uploaded_by],
  );
  return r.rows[0]!;
}

export async function listAttachments(q: Queryable, docId: string): Promise<AttachmentRow[]> {
  return (await q.query<AttachmentRow>(`SELECT ${COLS} FROM attachments WHERE doc_id = $1 ORDER BY uploaded_at, id`, [docId])).rows;
}

export async function attachmentCounts(q: Queryable): Promise<Map<string, number>> {
  const r = await q.query<{ doc_id: string; n: number }>('SELECT doc_id, count(*)::int AS n FROM attachments GROUP BY doc_id');
  return new Map(r.rows.map((x) => [x.doc_id, x.n]));
}

export async function findAttachment(q: Queryable, id: string): Promise<AttachmentRow | null> {
  return (await q.query<AttachmentRow>(`SELECT ${COLS} FROM attachments WHERE id = $1`, [id])).rows[0] ?? null;
}

export async function deleteAttachment(q: Queryable, id: string): Promise<void> {
  await q.query('DELETE FROM attachments WHERE id = $1', [id]);
}

export async function listDocumentFiles(q: Queryable): Promise<DocumentFileRow[]> {
  const r = await q.query<AttachmentRow & { doc_title: string; uploader_name: string | null }>(
    `SELECT a.id, a.doc_id, a.filename, a.mime, a.kind, a.size_bytes, a.storage_key, a.uploaded_by, a.uploaded_at,
            d.data->>'title' AS doc_title, u.name AS uploader_name
     FROM attachments a JOIN docs d ON d.id = a.doc_id LEFT JOIN users u ON u.id = a.uploaded_by
     ORDER BY a.uploaded_at DESC, a.id`,
  );
  return r.rows.map((a) => ({
    fileId: a.id,
    docId: a.doc_id,
    docTitle: a.doc_title,
    filename: a.filename,
    kind: a.kind,
    sizeBytes: a.size_bytes,
    uploadedAt: iso(a.uploaded_at),
    uploadedBy: a.uploader_name ?? 'Usuário removido',
  }));
}
