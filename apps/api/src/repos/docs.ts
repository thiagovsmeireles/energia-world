import type { KnowledgeDoc } from '@energia/knowledge';
import type { ContentStatus } from '@energia/shared';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

interface Row {
  id: string;
  data: KnowledgeDoc;
  status: ContentStatus;
}

/** Anexos vivem na tabela attachments; o JSON guarda o documento sem eles. */
const toDoc = (r: Row): KnowledgeDoc => ({ ...r.data, id: r.id, status: r.status, attachments: [] });

export async function listDocs(q: Queryable, onlyPublished: boolean): Promise<KnowledgeDoc[]> {
  const r = await q.query<Row>(`SELECT id, data, status FROM docs ${onlyPublished ? `WHERE status = 'PUBLICADO'` : ''} ORDER BY id`);
  return r.rows.map(toDoc);
}

export async function getDoc(q: Queryable, id: string, forUpdate = false): Promise<KnowledgeDoc | null> {
  const r = await q.query<Row>(`SELECT id, data, status FROM docs WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  return r.rows[0] ? toDoc(r.rows[0]) : null;
}

export async function insertDocIfAbsent(q: Queryable, doc: KnowledgeDoc): Promise<boolean> {
  const r = await q.query(
    `INSERT INTO docs (id, data, status, category, created_at, updated_at) VALUES ($1, $2::jsonb, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
    [doc.id, json({ ...doc, attachments: [] }), doc.status, doc.category, doc.createdAt, doc.updatedAt],
  );
  return r.rowCount > 0;
}

export async function saveDoc(q: Queryable, doc: KnowledgeDoc): Promise<void> {
  await q.query(`UPDATE docs SET data = $2::jsonb, status = $3, category = $4, updated_at = $5 WHERE id = $1`, [
    doc.id,
    json({ ...doc, attachments: [] }),
    doc.status,
    doc.category,
    doc.updatedAt,
  ]);
}

export async function publishedDocIds(q: Queryable): Promise<Set<string>> {
  const r = await q.query<{ id: string }>(`SELECT id FROM docs WHERE status = 'PUBLICADO'`);
  return new Set(r.rows.map((x) => x.id));
}

export async function existingDocIds(q: Queryable, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const r = await q.query<{ id: string }>(`SELECT id FROM docs WHERE id IN (SELECT jsonb_array_elements_text($1::jsonb))`, [json(ids)]);
  return new Set(r.rows.map((x) => x.id));
}

export async function countDocsByStatus(q: Queryable, status: ContentStatus): Promise<number> {
  const r = await q.query<{ n: number }>('SELECT count(*)::int AS n FROM docs WHERE status = $1', [status]);
  return r.rows[0]?.n ?? 0;
}

// ── Leituras (doc_reads) ──

export async function registerRead(q: Queryable, userId: string, docId: string): Promise<void> {
  await q.query(
    `INSERT INTO doc_reads (user_id, doc_id) VALUES ($1, $2)
     ON CONFLICT (user_id, doc_id) DO UPDATE SET last_at = now(), read_count = doc_reads.read_count + 1`,
    [userId, docId],
  );
}

export async function hasRead(q: Queryable, userId: string, docId: string): Promise<boolean> {
  const r = await q.query('SELECT 1 FROM doc_reads WHERE user_id = $1 AND doc_id = $2', [userId, docId]);
  return r.rows.length > 0;
}

export async function topDocs(q: Queryable, limit = 5): Promise<{ docId: string; title: string; reads: number }[]> {
  const r = await q.query<{ doc_id: string; title: string; reads: number }>(
    `SELECT r.doc_id, d.data->>'title' AS title, sum(r.read_count)::int AS reads
     FROM doc_reads r JOIN docs d ON d.id = r.doc_id
     GROUP BY r.doc_id, d.data->>'title' ORDER BY reads DESC, r.doc_id LIMIT $1`,
    [limit],
  );
  return r.rows.map((x) => ({ docId: x.doc_id, title: x.title, reads: x.reads }));
}
