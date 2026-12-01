import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, loginAs, makeEnv, registerPlayer, upload, type TestEnv } from './helpers';

let env: TestEnv;
let instrutor: Client;
let tst: Client;
let admin: Client;
let colab: Client;
beforeAll(async () => {
  env = await makeEnv();
  instrutor = await loginAs(env.app, 'instrutor@energia.demo');
  tst = await loginAs(env.app, 'tst@energia.demo');
  admin = await loginAs(env.app, 'admin@energia.demo');
  colab = await loginAs(env.app, 'colaborador@energia.demo');
});
afterAll(async () => {
  await env.close();
});

const newDoc = (over: Record<string, unknown> = {}) => ({
  category: 'seguranca',
  title: 'Documento de teste do fluxo editorial',
  summary: 'Resumo curto do documento de teste.',
  body: 'Conteúdo conceitual de teste, sem parâmetros técnicos.',
  tags: ['teste', 'fluxo'],
  source: 'Fonte interna de teste (ficticia)',
  ...over,
});

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);

describe('fluxo editorial da biblioteca', () => {
  it('criar exige permissão e fonte; PUT gera nova versão e volta a RASCUNHO', async () => {
    expect((await colab.post('/api/library/docs', newDoc())).status).toBe(403);
    const noSource = await instrutor.post('/api/library/docs', newDoc({ source: '   ' }));
    expect(noSource.status).toBe(422);
    expect((await instrutor.post('/api/library/docs', { ...newDoc(), source: undefined })).status).toBe(422);
    expect((await instrutor.post('/api/library/docs', newDoc({ category: 'xyz' }))).status).toBe(400);

    const created = await instrutor.post('/api/library/docs', newDoc());
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'RASCUNHO', version: 1, technicalOwner: null });
    const id: string = created.body.id;

    const edited = await instrutor.put(`/api/library/docs/${id}`, { title: 'Título revisado do documento', note: 'ajuste de título' });
    expect(edited.status).toBe(200);
    expect(edited.body).toMatchObject({ version: 2, status: 'RASCUNHO', title: 'Título revisado do documento' });
    expect(edited.body.versions).toHaveLength(2);
    expect((await colab.put(`/api/library/docs/${id}`, { title: 'Hackeado' })).status).toBe(403);
    expect((await instrutor.put(`/api/library/docs/${id}`, { source: '' })).status).toBe(422);
    expect((await instrutor.put('/api/library/docs/nao-existe', { title: 'Qualquer título' })).status).toBe(404);
  });

  it('RASCUNHO → REVISÃO → APROVADO (responsável técnico) → PUBLICADO com RBAC por destino e auditoria', async () => {
    const id: string = (await instrutor.post('/api/library/docs', newDoc({ title: 'Doc para publicar no fluxo' }))).body.id;
    const t = (c: Client, to: string, extra: object = {}) => c.post(`/api/library/docs/${id}/transition`, { to, ...extra });

    // Transição inválida (pula etapas) = 422.
    expect((await t(tst, 'PUBLICADO')).status).toBe(422);
    expect((await t(instrutor, 'REVISAO_TECNICA')).body.status).toBe('REVISAO_TECNICA');
    // Instrutor não aprova nem publica.
    expect((await t(instrutor, 'APROVADO', { technicalOwner: 'Eng. Fictício' })).status).toBe(403);
    // Aprovação sem responsável técnico = 422.
    const noOwner = await t(tst, 'APROVADO');
    expect(noOwner.status).toBe(422);
    expect(noOwner.body.message).toContain('responsável técnico');
    const approved = await t(tst, 'APROVADO', { technicalOwner: 'Eng. Fictício de Teste', note: 'ok' });
    expect(approved.status).toBe(200);
    expect(approved.body).toMatchObject({ status: 'APROVADO', technicalOwner: 'Eng. Fictício de Teste' });
    expect(approved.body.approvedAt).toBeTruthy();
    expect((await t(instrutor, 'PUBLICADO')).status).toBe(403);
    // Ainda invisível para jogadores.
    expect((await colab.get(`/api/library/docs/${id}`)).status).toBe(404);

    const published = await t(tst, 'PUBLICADO');
    expect(published.status).toBe(200);
    expect(published.body.status).toBe('PUBLICADO');
    const visible = await colab.get(`/api/library/docs/${id}`);
    expect(visible.status).toBe(200);
    expect(visible.body.history).toEqual([]);
    expect((await colab.get('/api/library/docs')).body.some((d: any) => d.id === id)).toBe(true);

    // Editar um publicado volta a RASCUNHO e tira dos jogadores.
    expect((await instrutor.put(`/api/library/docs/${id}`, { summary: 'Resumo alterado após publicação.' })).body.status).toBe('RASCUNHO');
    expect((await colab.get(`/api/library/docs/${id}`)).status).toBe(404);

    // Arquivar exige library:review.
    expect((await t(tst, 'REVISAO_TECNICA')).status).toBe(200);
    const audit = await admin.get('/api/admin/audit?action=library');
    expect(audit.status).toBe(200);
    const actions = audit.body.map((a: any) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['library.create', 'library.edit', 'library.transition']));
    expect(audit.body.find((a: any) => a.action === 'library.transition' && a.target === `doc:${id}`)).toMatchObject({ actorRole: expect.any(String) });
  });

  it('listagem all=1 e filtro de status para editores', async () => {
    const all = await instrutor.get('/api/library/docs?all=1');
    expect(all.status).toBe(200);
    expect(all.body.some((d: any) => d.status !== 'PUBLICADO')).toBe(true);
    const drafts = await instrutor.get('/api/library/docs?all=1&status=RASCUNHO');
    expect(drafts.body.length).toBeGreaterThan(0);
    expect(drafts.body.every((d: any) => d.status === 'RASCUNHO')).toBe(true);
  });
});

describe('anexos', () => {
  let docId: string;
  beforeAll(async () => {
    docId = (await instrutor.post('/api/library/docs', newDoc({ title: 'Doc com anexos de teste' }))).body.id;
  });

  it('aceita PDF válido, grava com nome aleatório e sanitiza o nome de exibição', async () => {
    const r = await upload(env.app, instrutor.token!, docId, '../../etc/Manual Técnico?.pdf', 'application/pdf', PDF);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ kind: 'pdf', sizeBytes: PDF.length });
    expect(r.body.filename).toBe('Manual Técnico_.pdf');
    expect(r.body.url).toBe(`/api/library/files/${r.body.id}`);
    const files = readdirSync(env.uploadDir);
    expect(files.length).toBeGreaterThan(0);
    expect(files.every((f) => /^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(f))).toBe(true);
    expect(existsSync(path.join(env.uploadDir, 'Manual Técnico_.pdf'))).toBe(false);
  });

  it('rejeita PDF falso, divergência entre MIME declarado e conteúdo, tipo não permitido e arquivo vazio', async () => {
    const fake = await upload(env.app, instrutor.token!, docId, 'falso.pdf', 'application/pdf', Buffer.from('isto nao e um pdf'));
    expect(fake.status).toBe(422);
    expect(fake.body.error).toBe('invalid_file');
    expect((await upload(env.app, instrutor.token!, docId, 'a.jpg', 'image/jpeg', PNG)).status).toBe(422);
    expect((await upload(env.app, instrutor.token!, docId, 'a.html', 'text/html', Buffer.from('<script>alert(1)</script>'))).status).toBe(422);
    expect((await upload(env.app, instrutor.token!, docId, 'a.png', 'image/png', Buffer.alloc(0))).status).toBe(422);
    const before = readdirSync(env.uploadDir).length;
    await upload(env.app, instrutor.token!, docId, 'falso2.pdf', 'application/pdf', Buffer.from('MZ executavel'));
    expect(readdirSync(env.uploadDir).length).toBe(before);
  });

  it('aceita PNG; limita a 10 MB (413); exige library:edit e documento existente', async () => {
    expect((await upload(env.app, instrutor.token!, docId, 'foto.png', 'image/png', PNG)).body).toMatchObject({ kind: 'imagem' });
    const big = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024 + 10, 0x20)]);
    expect((await upload(env.app, instrutor.token!, docId, 'grande.pdf', 'application/pdf', big)).status).toBe(413);
    expect((await upload(env.app, colab.token!, docId, 'x.pdf', 'application/pdf', PDF)).status).toBe(403);
    expect((await upload(env.app, instrutor.token!, 'nao-existe', 'x.pdf', 'application/pdf', PDF)).status).toBe(404);
  });

  it('download autenticado com Content-Type correto, nosniff e Content-Disposition; anexo de não publicado só para editores', async () => {
    const att = (await upload(env.app, instrutor.token!, docId, 'relatorio.pdf', 'application/pdf', PDF)).body;
    const anon = await new Client(env.app).get(att.url);
    expect(anon.status).toBe(401);
    const ok = await instrutor.get(att.url);
    expect(ok.status).toBe(200);
    expect(ok.headers['content-type']).toBe('application/pdf');
    expect(ok.headers['x-content-type-options']).toBe('nosniff');
    expect(String(ok.headers['content-disposition'])).toContain('relatorio.pdf');
    expect(ok.raw.equals(PDF)).toBe(true);
    // Documento ainda é rascunho: jogador não acessa.
    expect((await colab.get(att.url)).status).toBe(404);

    // Publica e libera o download para jogadores.
    await instrutor.post(`/api/library/docs/${docId}/transition`, { to: 'REVISAO_TECNICA' });
    await tst.post(`/api/library/docs/${docId}/transition`, { to: 'APROVADO', technicalOwner: 'Resp. Técnico Fictício' });
    await tst.post(`/api/library/docs/${docId}/transition`, { to: 'PUBLICADO' });
    expect((await colab.get(att.url)).status).toBe(200);
    const doc = await colab.get(`/api/library/docs/${docId}`);
    expect(doc.body.attachments.length).toBeGreaterThanOrEqual(3);
    const summary = (await colab.get('/api/library/docs')).body.find((d: any) => d.id === docId);
    expect(summary.attachmentCount).toBe(doc.body.attachments.length);
    expect((await colab.get('/api/library/files/not-a-uuid')).status).toBe(404);
  });

  it('administração lista os arquivos; remover apaga registro e arquivo e audita', async () => {
    const list = await instrutor.get('/api/admin/documents');
    expect(list.status).toBe(200);
    expect(list.body.length).toBeGreaterThanOrEqual(3);
    expect(list.body[0]).toEqual(expect.objectContaining({ fileId: expect.any(String), docId: docId, docTitle: expect.any(String), filename: expect.any(String) }));
    expect((await colab.get('/api/admin/documents')).status).toBe(403);

    const target = list.body[0];
    const before = readdirSync(env.uploadDir).length;
    expect((await colab.del(`/api/library/docs/${docId}/attachments/${target.fileId}`)).status).toBe(403);
    expect((await instrutor.del(`/api/library/docs/outro-doc/attachments/${target.fileId}`)).status).toBe(404);
    expect((await instrutor.del(`/api/library/docs/${docId}/attachments/${target.fileId}`)).body).toEqual({ ok: true });
    expect(readdirSync(env.uploadDir).length).toBe(before - 1);
    expect((await instrutor.get(`/api/library/files/${target.fileId}`)).status).toBe(404);
    const audit = await admin.get('/api/admin/audit?action=library.attachment');
    expect(audit.body.map((a: any) => a.action)).toEqual(expect.arrayContaining(['library.attachment.add', 'library.attachment.remove']));
    // Nenhum nome de arquivo enviado pelo usuário vai para a auditoria.
    expect(JSON.stringify(audit.body)).not.toContain('relatorio.pdf');
  });

  it('jogador registrado sem permissão também não anexa', async () => {
    const p = await registerPlayer(env.app, 'anexo');
    expect((await upload(env.app, p.client.token!, docId, 'x.pdf', 'application/pdf', PDF)).status).toBe(403);
  });
});
