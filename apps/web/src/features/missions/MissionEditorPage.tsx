'use client';

import type { Mission } from '@energia/missions';
import { STATUS_LABELS } from '@energia/knowledge';
import type { ContentStatus } from '@energia/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useReducer, useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { StatusBadge } from '../../components/Badges';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { DemoSeal } from '../../components/Notices';
import { Alert, AsyncView, ErrorState } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/http';
import { blankMission, editorReducer, initEditor, prepareForSave } from '../../lib/missionEditor';
import { editorIssues, groupIssues, hasErrors } from '../../lib/missionValidation';
import { allowedMissionTransitions, transitionLabel } from '../../lib/workflow';
import { RequirePermission } from '../../components/shell/RequirePermission';
import { MetaForm } from './MetaForm';
import { NodeEditor } from './NodeEditor';
import { NodeList } from './NodeList';
import { PreviewDialog } from './PreviewDialog';
import { ValidationPanel } from './ValidationPanel';

interface EditorData {
  missions: Mission[];
  /** null quando a biblioteca não pôde ser consultada (ex.: perfil sem acesso). */
  docs: { id: string; title: string }[] | null;
}

async function loadEditorData(): Promise<EditorData> {
  const [missions, docs] = await Promise.all([api.admin.missions(), api.library.docs().catch(() => null)]);
  return { missions, docs: docs ? docs.map((d) => ({ id: d.id, title: d.title })) : null };
}

export function MissionEditorPage() {
  const params = useParams<{ id?: string }>();
  const id = params?.id ? decodeURIComponent(params.id) : null;
  const state = useResource(loadEditorData, []);
  return (
    <RequirePermission permission="missions:view">
      <AsyncView state={state} loadingLabel="Carregando missão…">
        {(data) => {
          if (!id) return <RequirePermission permission="missions:edit"><Editor key="nova" initial={blankMission()} isNew data={data} /></RequirePermission>;
          const found = data.missions.find((m) => m.id === id);
          return found ? <Editor key={found.id} initial={found} isNew={false} data={data} /> : <ErrorState message={`Missão “${id}” não encontrada.`} />;
        }}
      </AsyncView>
    </RequirePermission>
  );
}

function Editor({ initial, isNew, data }: { initial: Mission; isNew: boolean; data: EditorData }) {
  const router = useRouter();
  const toast = useToast();
  const { can, role } = useAuth();
  const canEdit = can('missions:edit');
  const [state, dispatch] = useReducer(editorReducer, undefined, () => initEditor(initial, isNew));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ContentStatus | null>(null);

  const { mission } = state;
  const others = useMemo(() => data.missions.filter((m) => m.id !== mission.id).map((m) => ({ id: m.id, name: m.name })), [data.missions, mission.id]);
  const issues = useMemo(
    () => editorIssues(mission, { isNew: state.isNew, existingIds: data.missions.map((m) => m.id), docIds: data.docs ? data.docs.map((d) => d.id) : null }),
    [mission, state.isNew, data],
  );
  const { byNode } = useMemo(() => groupIssues(issues), [issues]);
  const blocked = hasErrors(issues);
  const selectedNode = state.selected ? mission.nodes[state.selected] : undefined;
  const transitions = state.isNew ? [] : allowedMissionTransitions(mission.status, role);

  const save = async () => {
    if (blocked || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const body = prepareForSave(mission);
      const res = state.isNew ? await api.admin.createMission(body) : await api.admin.saveMission(body);
      dispatch({ type: 'markSaved', mission: res.mission });
      toast.success(state.isNew ? 'Missão criada como rascunho.' : 'Missão salva. Ela voltou para o status de rascunho.');
      if (state.isNew) router.replace(`/admin/missoes/${encodeURIComponent(res.mission.id)}`);
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title={state.isNew ? 'Nova missão' : mission.name || mission.id}
        description={
          <span className="row">
            {state.isNew ? <span>Rascunho não salvo</span> : <StatusBadge status={mission.status} />}
            {mission.demo ? <DemoSeal /> : null}
            {state.dirty ? <span className="chip chip--warn">Alterações não salvas</span> : null}
          </span>
        }
        actions={
          <>
            <Link href="/admin/missoes" className="ew-btn">
              Voltar
            </Link>
            <button type="button" className="ew-btn" onClick={() => setPreviewing(true)} disabled={blocked} title={blocked ? 'Corrija os erros de validação para pré-visualizar' : undefined}>
              <Icon name="play" size={14} />
              Pré-visualizar
            </button>
            {canEdit ? (
              <button type="button" className="ew-btn ew-btn--primary" onClick={() => void save()} disabled={blocked || saving || (!state.dirty && !state.isNew)} title={blocked ? 'Corrija os erros de validação para salvar' : undefined}>
                <Icon name="save" size={14} />
                {saving ? 'Salvando…' : 'Salvar'}
              </button>
            ) : null}
            {transitions.map((to) => (
              <button key={to} type="button" className="ew-btn" disabled={state.dirty} title={state.dirty ? 'Salve as alterações antes de mudar o status' : undefined} onClick={() => setStatusTarget(to)}>
                {transitionLabel(mission.status, to)}
              </button>
            ))}
          </>
        }
      />

      <div className="stack stack--lg">
        {saveError ? <Alert tone="danger">{saveError}</Alert> : null}
        {!canEdit ? <Alert tone="info">Seu perfil pode consultar e pré-visualizar missões, mas não editá-las.</Alert> : null}
        {!state.isNew && mission.status === 'PUBLICADO' && canEdit ? (
          <Alert tone="warning">Esta missão está publicada. Salvar alterações a devolve ao status de rascunho, e será preciso aprová-la e publicá-la novamente.</Alert>
        ) : null}

        <Card title="Metadados">
          <fieldset className="editor-fieldset" disabled={!canEdit}>
            <MetaForm mission={mission} isNew={state.isNew} otherMissions={others} docOptions={data.docs} dispatch={dispatch} />
          </fieldset>
        </Card>

        <Card title="Fluxo da missão" extra={`${Object.keys(mission.nodes).length} nós`}>
          <div className="editor-split">
            <NodeList mission={mission} selected={state.selected} byNode={byNode} dispatch={dispatch} readOnly={!canEdit} />
            <fieldset className="editor-fieldset" disabled={!canEdit}>
              {selectedNode ? <NodeEditor key={selectedNode.id} mission={mission} node={selectedNode} docOptions={data.docs} dispatch={dispatch} /> : <p className="muted">Selecione um nó para editar.</p>}
            </fieldset>
          </div>
        </Card>

        <Card title="Validação ao vivo">
          <ValidationPanel issues={issues} dispatch={dispatch} />
        </Card>
      </div>

      {previewing ? <PreviewDialog mission={mission} onClose={() => setPreviewing(false)} /> : null}
      {statusTarget ? (
        <StatusDialog
          mission={mission}
          to={statusTarget}
          onClose={() => setStatusTarget(null)}
          onDone={(updated) => {
            dispatch({ type: 'setStatus', status: updated.status });
            setStatusTarget(null);
            toast.success(`Status atualizado para “${STATUS_LABELS[updated.status]}”.`);
          }}
        />
      ) : null}
    </>
  );
}

function StatusDialog({ mission, to, onClose, onDone }: { mission: Mission; to: ContentStatus; onClose: () => void; onDone: (m: Mission) => void }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = transitionLabel(mission.status, to);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone(await api.admin.missionStatus(mission.id, { to, note: note.trim() || undefined }));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      title={label}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Aguarde…' : label}
          </button>
        </>
      }
    >
      <div className="stack">
        <p>
          <strong>{mission.name}</strong> — {STATUS_LABELS[mission.status]} → <strong>{STATUS_LABELS[to]}</strong>
        </p>
        {mission.demo && (to === 'APROVADO' || to === 'PUBLICADO') ? <Alert tone="warning">Esta missão é demonstrativa: o selo continuará visível aos jogadores até a homologação por responsável técnico.</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Field label="Observação (opcional)">
          <textarea className="ew-textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} data-autofocus />
        </Field>
      </div>
    </Modal>
  );
}
