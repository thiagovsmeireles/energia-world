'use client';

import { API } from '@energia/contracts';
import type { DocAttachment, KnowledgeDoc } from '@energia/knowledge';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/Icon';
import { Alert } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { api } from '../../lib/api';
import { formatBytes } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import { attachmentPath, signatureMatches, UPLOAD_ACCEPT, UPLOAD_MAX_LABEL, validateUpload } from '../../lib/upload';

/** Baixa um arquivo autenticado via Blob e dispara o download no navegador. */
export async function downloadAttachment(att: DocAttachment): Promise<void> {
  const blob = await api.library.fileBlob(attachmentPath(att, API.library.file));
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = att.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/** Anexos de um documento: enviar (PDF/imagem), listar, baixar e remover. */
export function AttachmentsPanel({ doc, canEdit, onChange }: { doc: KnowledgeDoc; canEdit: boolean; onChange: (doc: KnowledgeDoc) => void }) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<DocAttachment | null>(null);

  const upload = async (file: File) => {
    setError(null);
    const check = validateUpload(file);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    // Confere a assinatura real do arquivo (a API valida novamente).
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!signatureMatches(head, check.mime)) {
      setError('O conteúdo do arquivo não corresponde ao tipo informado. Envie um PDF, PNG, JPEG ou WEBP válido.');
      return;
    }
    setUploading(true);
    try {
      const att = await api.library.uploadAttachment(doc.id, file);
      onChange({ ...doc, attachments: [...doc.attachments, att] });
      toast.success(`Anexo “${att.filename}” enviado.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const download = async (att: DocAttachment) => {
    setDownloading(att.id);
    try {
      await downloadAttachment(att);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDownloading(null);
    }
  };

  const remove = async () => {
    if (!toRemove) return;
    await api.library.removeAttachment(doc.id, toRemove.id);
    onChange({ ...doc, attachments: doc.attachments.filter((a) => a.id !== toRemove.id) });
    toast.success(`Anexo “${toRemove.filename}” removido.`);
    setToRemove(null);
  };

  return (
    <div className="stack">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {canEdit ? (
        <div className="row">
          <input
            ref={inputRef}
            id="anexo-arquivo"
            className="sr-only"
            type="file"
            accept={UPLOAD_ACCEPT}
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
            }}
          />
          <label htmlFor="anexo-arquivo" className="ew-btn" aria-disabled={uploading}>
            <Icon name="upload" size={15} />
            {uploading ? 'Enviando…' : 'Enviar anexo'}
          </label>
          <span className="muted small">PDF, PNG, JPEG ou WEBP · até {UPLOAD_MAX_LABEL}</span>
        </div>
      ) : null}
      {doc.attachments.length ? (
        <div className="table-wrap">
          <table className="ew-table">
            <caption className="sr-only">Anexos do documento</caption>
            <thead>
              <tr>
                <th scope="col">Arquivo</th>
                <th scope="col">Tipo</th>
                <th scope="col" className="num">
                  Tamanho
                </th>
                <th scope="col">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {doc.attachments.map((a) => (
                <tr key={a.id}>
                  <td>{a.filename}</td>
                  <td>{a.kind === 'pdf' ? 'PDF' : 'Imagem'}</td>
                  <td className="num">{formatBytes(a.sizeBytes)}</td>
                  <td className="actions">
                    <button type="button" className="ew-btn ew-btn--sm" onClick={() => void download(a)} disabled={downloading === a.id}>
                      <Icon name="download" size={14} />
                      {downloading === a.id ? 'Baixando…' : 'Baixar'}
                    </button>{' '}
                    {canEdit ? (
                      <button type="button" className="ew-btn ew-btn--sm ew-btn--danger" onClick={() => setToRemove(a)}>
                        <Icon name="trash" size={14} />
                        Remover
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Nenhum anexo neste documento.</p>
      )}
      <ConfirmDialog
        open={toRemove !== null}
        title="Remover anexo"
        tone="danger"
        confirmLabel="Remover"
        onCancel={() => setToRemove(null)}
        onConfirm={remove}
      >
        <p>
          Remover o arquivo <strong>{toRemove?.filename}</strong> deste documento? Esta ação não pode ser desfeita.
        </p>
      </ConfirmDialog>
    </div>
  );
}
