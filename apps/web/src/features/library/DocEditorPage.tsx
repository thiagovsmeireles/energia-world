'use client';

import { CATEGORIES, type KnowledgeDoc } from '@energia/knowledge';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { RequirePermission } from '../../components/shell/RequirePermission';
import { Field } from '../../components/Field';
import { Card, PageHeader } from '../../components/Layout';
import { Alert, AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import {
  docToForm,
  EMPTY_DOC_FORM,
  toCreateRequest,
  toUpdateRequest,
  validateDocForm,
  type DocFormErrors,
  type DocFormValues,
} from '../../lib/docForm';
import { errorMessage } from '../../lib/http';
import { hasFieldErrors } from '../../lib/validators';

/** Cria (rota /novo) ou edita (rota /[id]/editar) um documento. Edição gera nova versão e devolve a RASCUNHO. */
export function DocEditorPage() {
  const params = useParams<{ id?: string }>();
  const id = params?.id ? decodeURIComponent(params.id) : null;
  return (
    <RequirePermission permission="library:edit">{id ? <EditLoader id={id} /> : <DocForm mode="create" initial={EMPTY_DOC_FORM} />}</RequirePermission>
  );
}

function EditLoader({ id }: { id: string }) {
  const state = useResource(() => api.library.doc(id), [id]);
  return (
    <AsyncView state={state} loadingLabel="Carregando documento…">
      {(doc) => <DocForm mode="edit" doc={doc} initial={docToForm(doc)} />}
    </AsyncView>
  );
}

function DocForm({ mode, doc, initial }: { mode: 'create' | 'edit'; doc?: KnowledgeDoc; initial: DocFormValues }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<DocFormValues>(initial);
  const [errors, setErrors] = useState<DocFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof DocFormValues>(k: K, v: DocFormValues[K]) => setValues((s) => ({ ...s, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateDocForm(values, { requireNote: mode === 'edit' });
    setErrors(found);
    setFormError(null);
    if (hasFieldErrors(found)) return;
    setBusy(true);
    try {
      const saved = mode === 'create' ? await api.library.createDoc(toCreateRequest(values)) : await api.library.updateDoc(doc!.id, toUpdateRequest(values));
      toast.success(mode === 'create' ? 'Documento criado como rascunho.' : `Nova versão (v${saved.version}) salva. O documento voltou para rascunho.`);
      router.push(`/admin/biblioteca/${encodeURIComponent(saved.id)}`);
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
    }
  };

  const backHref = doc ? `/admin/biblioteca/${encodeURIComponent(doc.id)}` : '/admin/biblioteca';

  return (
    <>
      <PageHeader
        title={mode === 'create' ? 'Novo documento' : `Editar: ${doc?.title ?? ''}`}
        description="Todo documento exige fonte/procedência. O conteúdo só chega aos jogadores após revisão técnica, aprovação e publicação."
        actions={
          <Link href={backHref} className="ew-btn">
            Cancelar
          </Link>
        }
      />
      <form className="form" onSubmit={submit} noValidate aria-label={mode === 'create' ? 'Novo documento' : 'Editar documento'}>
        <Card>
          <div className="stack">
            {mode === 'edit' ? (
              <Alert tone="info">Salvar cria uma nova versão e devolve o documento ao status “Rascunho”: será preciso nova revisão e aprovação.</Alert>
            ) : null}
            {formError ? <Alert tone="danger">{formError}</Alert> : null}
            <div className="form-grid">
              <Field label="Título" required error={errors.title} className="span-2">
                <input className="ew-input" value={values.title} onChange={(e) => set('title', e.target.value)} maxLength={200} />
              </Field>
              <Field label="Categoria" required error={errors.category}>
                <select className="ew-select" value={values.category} onChange={(e) => set('category', e.target.value as DocFormValues['category'])}>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Fonte / procedência" required error={errors.source} hint="Norma, manual, treinamento ou documento interno de origem. Obrigatório.">
                <input className="ew-input" value={values.source} onChange={(e) => set('source', e.target.value)} />
              </Field>
              <Field label="Resumo" required error={errors.summary} className="span-2">
                <textarea className="ew-textarea" rows={2} value={values.summary} onChange={(e) => set('summary', e.target.value)} />
              </Field>
              <Field label="Conteúdo" required error={errors.body} className="span-2" hint="Texto simples. Não inclua parâmetros ou procedimentos que não tenham sido validados por responsável técnico.">
                <textarea className="ew-textarea" rows={12} value={values.body} onChange={(e) => set('body', e.target.value)} />
              </Field>
              <Field label="Tags" error={errors.tags} hint="Separe por vírgulas.">
                <input className="ew-input" value={values.tags} onChange={(e) => set('tags', e.target.value)} />
              </Field>
              <Field label="Missões relacionadas" hint="Identificadores separados por vírgulas.">
                <input className="ew-input" value={values.relatedMissions} onChange={(e) => set('relatedMissions', e.target.value)} />
              </Field>
              <Field label="Materiais relacionados" hint="Identificadores separados por vírgulas." className="span-2">
                <input className="ew-input" value={values.relatedMaterials} onChange={(e) => set('relatedMaterials', e.target.value)} />
              </Field>
              {mode === 'edit' ? (
                <Field label="O que mudou nesta versão" required error={errors.note} className="span-2">
                  <input className="ew-input" value={values.note} onChange={(e) => set('note', e.target.value)} />
                </Field>
              ) : null}
              <label className="check span-2">
                <input type="checkbox" checked={values.demo} onChange={(e) => set('demo', e.target.checked)} />
                Conteúdo demonstrativo (exibe o selo “conteúdo demonstrativo” até a homologação por responsável técnico)
              </label>
            </div>
          </div>
        </Card>
        <div className="row">
          <button type="submit" className="ew-btn ew-btn--primary" disabled={busy}>
            {busy ? 'Salvando…' : mode === 'create' ? 'Criar documento' : 'Salvar nova versão'}
          </button>
          <Link href={backHref} className="ew-btn">
            Cancelar
          </Link>
        </div>
      </form>
    </>
  );
}
