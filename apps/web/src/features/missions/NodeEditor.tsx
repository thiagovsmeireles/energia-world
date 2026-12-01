'use client';

import type { Choice, Mission, MissionNode, SafetyClass, WorldActionKind } from '@energia/missions';
import { COMPETENCIES, type Competency } from '@energia/shared';
import { useEffect, useState, type Dispatch } from 'react';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { applySafety, NODE_TYPE_LABELS, renameNodeError, SAFETY_LABELS, type EditorAction, type NodeType } from '../../lib/missionEditor';
import { ACTION_LABELS } from '../../lib/missionPreview';

const NODE_TYPES = Object.keys(NODE_TYPE_LABELS) as NodeType[];
const ACTION_KINDS = Object.keys(ACTION_LABELS) as WorldActionKind[];
const SAFETIES = Object.keys(SAFETY_LABELS) as SafetyClass[];

/** Campo de identificador do nó: confirma o renomeio ao sair do campo ou com Enter. */
function NodeIdField({ mission, nodeId, dispatch }: { mission: Mission; nodeId: string; dispatch: Dispatch<EditorAction> }) {
  const [draft, setDraft] = useState(nodeId);
  useEffect(() => setDraft(nodeId), [nodeId]);
  const error = draft === nodeId ? null : renameNodeError(mission, nodeId, draft);
  const commit = () => {
    if (draft === nodeId) return;
    if (renameNodeError(mission, nodeId, draft) === null) dispatch({ type: 'renameNode', from: nodeId, to: draft });
    else setDraft(nodeId);
  };
  return (
    <Field label="Identificador do nó" error={error ?? undefined} hint="Referências de outros nós são atualizadas automaticamente.">
      <input
        className="ew-input mono"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
      />
    </Field>
  );
}

function NextSelect({ mission, value, onChange, label = 'Próximo nó', disabled }: { mission: Mission; value: string; onChange: (v: string) => void; label?: string; disabled?: boolean }) {
  return (
    <Field label={label}>
      <select className="ew-select" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">— selecione —</option>
        {Object.keys(mission.nodes).map((id) => (
          <option key={id} value={id}>
            {id}
          </option>
        ))}
        {value && !mission.nodes[value] ? <option value={value}>{value} (inexistente)</option> : null}
      </select>
    </Field>
  );
}

function ChoiceEditor({
  mission,
  nodeId,
  choice,
  index,
  count,
  docOptions,
  dispatch,
}: {
  mission: Mission;
  nodeId: string;
  choice: Choice;
  index: number;
  count: number;
  docOptions: { id: string; title: string }[] | null;
  dispatch: Dispatch<EditorAction>;
}) {
  const update = (patch: Partial<Choice>) => dispatch({ type: 'updateChoice', nodeId, index, choice: { ...choice, ...patch } });
  return (
    <div className="choice" data-testid={`choice-${choice.id}`}>
      <div className="choice__head">
        <strong>Opção {index + 1}</strong>
        <div className="row">
          <button type="button" className="ew-btn ew-btn--sm ew-btn--icon" aria-label="Mover opção para cima" disabled={index === 0} onClick={() => dispatch({ type: 'moveChoice', nodeId, index, direction: -1 })}>
            <Icon name="up" size={14} />
          </button>
          <button type="button" className="ew-btn ew-btn--sm ew-btn--icon" aria-label="Mover opção para baixo" disabled={index === count - 1} onClick={() => dispatch({ type: 'moveChoice', nodeId, index, direction: 1 })}>
            <Icon name="down" size={14} />
          </button>
          <button type="button" className="ew-btn ew-btn--sm ew-btn--danger" onClick={() => dispatch({ type: 'removeChoice', nodeId, index })}>
            <Icon name="trash" size={14} />
            Remover opção
          </button>
        </div>
      </div>
      <div className="form-grid">
        <Field label="Texto da opção" required className="span-2">
          <textarea className="ew-textarea" rows={2} value={choice.text} onChange={(e) => update({ text: e.target.value })} />
        </Field>
        <Field label="Identificador da opção">
          <input className="ew-input mono" value={choice.id} onChange={(e) => update({ id: e.target.value.trim() })} />
        </Field>
        <Field label="Classificação de segurança">
          <select className="ew-select" value={choice.safety} onChange={(e) => dispatch({ type: 'updateChoice', nodeId, index, choice: applySafety(choice, e.target.value as SafetyClass) })}>
            {SAFETIES.map((s) => (
              <option key={s} value={s}>
                {SAFETY_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pontos educacionais" hint="Nunca dependem de velocidade. Opção insegura vale 0.">
          <input
            className="ew-input"
            type="number"
            min={0}
            step={1}
            value={Number.isFinite(choice.points) ? choice.points : ''}
            disabled={choice.safety === 'insegura'}
            onChange={(e) => update({ points: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
          />
        </Field>
        <Field label="Competência (opcional)">
          <select className="ew-select" value={choice.competency ?? ''} onChange={(e) => update({ competency: (e.target.value || undefined) as Competency | undefined })}>
            <option value="">Nenhuma</option>
            {COMPETENCIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Feedback educativo" required className="span-2" hint="Explique por que a decisão é segura, neutra ou insegura.">
          <textarea className="ew-textarea" rows={2} value={choice.feedback} onChange={(e) => update({ feedback: e.target.value })} />
        </Field>
        <NextSelect mission={mission} value={choice.next} disabled={!!choice.interrupt} onChange={(v) => update({ next: v })} />
        {docOptions ? (
          <Field label="Documento de referência">
            <select className="ew-select" value={choice.reference ?? ''} onChange={(e) => update({ reference: e.target.value || undefined })}>
              <option value="">Nenhum</option>
              {docOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
              {choice.reference && !docOptions.some((d) => d.id === choice.reference) ? <option value={choice.reference}>{choice.reference}</option> : null}
            </select>
          </Field>
        ) : (
          <Field label="Documento de referência">
            <input className="ew-input" value={choice.reference ?? ''} onChange={(e) => update({ reference: e.target.value || undefined })} />
          </Field>
        )}
        <label className="check span-2">
          <input
            type="checkbox"
            checked={!!choice.interrupt}
            onChange={(e) => update(e.target.checked ? { interrupt: true, next: '' } : { interrupt: undefined })}
          />
          Interrompe a simulação (a execução termina explicando o risco)
        </label>
      </div>
    </div>
  );
}

/** Editor dos nós de conteúdo e ramificação da missão. */
export function NodeEditor({
  mission,
  node,
  docOptions,
  dispatch,
}: {
  mission: Mission;
  node: MissionNode;
  docOptions: { id: string; title: string }[] | null;
  dispatch: Dispatch<EditorAction>;
}) {
  const update = (next: MissionNode) => dispatch({ type: 'updateNode', nodeId: node.id, node: next });
  const isStart = mission.start === node.id;

  return (
    <div className="stack" data-testid="node-editor">
      <div className="row row--between">
        <h3>
          {NODE_TYPE_LABELS[node.type]} <span className="mono muted">{node.id}</span>
          {isStart ? <span className="chip">Início</span> : null}
        </h3>
        {!isStart ? (
          <button type="button" className="ew-btn ew-btn--sm" onClick={() => dispatch({ type: 'setStart', nodeId: node.id })}>
            Definir como início
          </button>
        ) : null}
      </div>
      <div className="form-grid">
        <NodeIdField mission={mission} nodeId={node.id} dispatch={dispatch} />
        <Field label="Tipo do nó">
          <select className="ew-select" value={node.type} onChange={(e) => dispatch({ type: 'changeNodeType', nodeId: node.id, nodeType: e.target.value as NodeType })}>
            {NODE_TYPES.map((t) => (
              <option key={t} value={t}>
                {NODE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>

        {node.type === 'dialogo' ? (
          <>
            <Field label="Quem fala" required>
              <input className="ew-input" value={node.speaker} onChange={(e) => update({ ...node, speaker: e.target.value })} />
            </Field>
            <NextSelect mission={mission} value={node.next} onChange={(v) => update({ ...node, next: v })} />
            <Field label="Fala" required className="span-2">
              <textarea className="ew-textarea" rows={3} value={node.text} onChange={(e) => update({ ...node, text: e.target.value })} />
            </Field>
          </>
        ) : null}

        {node.type === 'objetivo' ? (
          <>
            <Field label="Descrição do objetivo" required className="span-2">
              <textarea className="ew-textarea" rows={2} value={node.text} onChange={(e) => update({ ...node, text: e.target.value })} />
            </Field>
            <Field label="Ação exigida">
              <select className="ew-select" value={node.action.kind} onChange={(e) => update({ ...node, action: { ...node.action, kind: e.target.value as WorldActionKind } })}>
                {ACTION_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {ACTION_LABELS[k]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Alvo da ação" required hint="Identificador do local, NPC, objeto ou documento.">
              <input className="ew-input mono" value={node.action.target} onChange={(e) => update({ ...node, action: { ...node.action, target: e.target.value } })} />
            </Field>
            <Field label="Dica (opcional)">
              <input className="ew-input" value={node.hint ?? ''} onChange={(e) => update({ ...node, hint: e.target.value })} />
            </Field>
            <NextSelect mission={mission} value={node.next} onChange={(v) => update({ ...node, next: v })} />
          </>
        ) : null}

        {node.type === 'decisao' ? (
          <>
            <Field label="Quem apresenta (opcional)">
              <input className="ew-input" value={node.speaker ?? ''} onChange={(e) => update({ ...node, speaker: e.target.value })} />
            </Field>
            <span />
            <Field label="Enunciado da decisão" required className="span-2">
              <textarea className="ew-textarea" rows={3} value={node.prompt} onChange={(e) => update({ ...node, prompt: e.target.value })} />
            </Field>
          </>
        ) : null}

        {node.type === 'checklist' ? (
          <>
            <Field label="Descrição do checklist" required className="span-2">
              <textarea className="ew-textarea" rows={2} value={node.text} onChange={(e) => update({ ...node, text: e.target.value })} />
            </Field>
            <Field label="Itens (um por linha)" required className="span-2" hint="Cada linha vira um alvo visitável. Use identificador | descrição | alvo.">
              <textarea className="ew-textarea mono" rows={5} value={node.items.map((item) => `${item.id} | ${item.text} | ${item.action.target}`).join('\n')} onChange={(e) => {
                const items = e.target.value.split('\n').filter(Boolean).map((line, i) => {
                  const [id, text, target] = line.split('|').map((part) => part.trim());
                  return { id: id || `item${i + 1}`, text: text || '', action: { kind: 'visit' as const, target: target || '' } };
                });
                update({ ...node, items });
              }} />
            </Field>
            <Field label="Mínimo necessário" hint="Vazio exige todos os itens.">
              <input className="ew-input" type="number" min={1} max={node.items.length || 1} value={node.required ?? ''} onChange={(e) => update({ ...node, required: e.target.value ? Number(e.target.value) : undefined })} />
            </Field>
            <Field label="Dica (opcional)"><input className="ew-input" value={node.hint ?? ''} onChange={(e) => update({ ...node, hint: e.target.value })} /></Field>
            <NextSelect mission={mission} value={node.next} onChange={(v) => update({ ...node, next: v })} />
          </>
        ) : null}

        {node.type === 'quiz' ? (
          <>
            <Field label="Quem apresenta (opcional)"><input className="ew-input" value={node.speaker ?? ''} onChange={(e) => update({ ...node, speaker: e.target.value })} /></Field>
            <Field label="Pontos"><input className="ew-input" type="number" min={0} value={node.points} onChange={(e) => update({ ...node, points: Number(e.target.value) })} /></Field>
            <Field label="Pergunta" required className="span-2"><textarea className="ew-textarea" rows={3} value={node.prompt} onChange={(e) => update({ ...node, prompt: e.target.value })} /></Field>
            <Field label="Alternativas (uma por linha; prefixe a correta com *)" required className="span-2">
              <textarea className="ew-textarea" rows={4} value={node.options.map((option) => `${option.id === node.answer ? '* ' : ''}${option.id} | ${option.text}`).join('\n')} onChange={(e) => {
                const parsed = e.target.value.split('\n').filter(Boolean).map((line, i) => {
                  const correct = line.trimStart().startsWith('*');
                  const [id, text] = line.replace(/^\s*\*\s*/, '').split('|').map((part) => part.trim());
                  return { option: { id: id || String.fromCharCode(97 + i), text: text || '' }, correct };
                });
                update({ ...node, options: parsed.map((p) => p.option), answer: parsed.find((p) => p.correct)?.option.id ?? parsed[0]?.option.id ?? '' });
              }} />
            </Field>
            <Field label="Explicação" required className="span-2"><textarea className="ew-textarea" rows={2} value={node.explanation} onChange={(e) => update({ ...node, explanation: e.target.value })} /></Field>
            <Field label="Competência"><select className="ew-select" value={node.competency ?? ''} onChange={(e) => update({ ...node, competency: (e.target.value || undefined) as Competency | undefined })}><option value="">Nenhuma</option>{COMPETENCIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
            <Field label="Documento de referência"><input className="ew-input" value={node.reference ?? ''} onChange={(e) => update({ ...node, reference: e.target.value || undefined })} /></Field>
            <NextSelect mission={mission} value={node.next} onChange={(v) => update({ ...node, next: v })} />
          </>
        ) : null}

        {node.type === 'ramo' ? (
          <>
            <Field label="Casos (um por linha)" className="span-2" hint="flag | próximo nó | absent (opcional). O primeiro caso correspondente vence.">
              <textarea className="ew-textarea mono" rows={4} value={node.cases.map((c) => `${c.flag} | ${c.next} | ${c.absent ? 'absent' : ''}`).join('\n')} onChange={(e) => update({ ...node, cases: e.target.value.split('\n').filter(Boolean).map((line) => { const [flag, next, absent] = line.split('|').map((part) => part.trim()); return { flag: flag || '', next: next || '', ...(absent === 'absent' ? { absent: true } : {}) }; }) })} />
            </Field>
            <NextSelect mission={mission} value={node.next} label="Próximo nó padrão" onChange={(v) => update({ ...node, next: v })} />
          </>
        ) : null}

        {node.type === 'fim' ? (
          <>
            <Field label="Desfecho">
              <select className="ew-select" value={node.outcome} onChange={(e) => update({ ...node, outcome: e.target.value as 'SUCESSO' | 'PARCIAL' })}>
                <option value="SUCESSO">Sucesso</option>
                <option value="PARCIAL">Parcial</option>
              </select>
            </Field>
            <span />
            <Field label="Mensagem final" className="span-2">
              <textarea className="ew-textarea" rows={3} value={node.text} onChange={(e) => update({ ...node, text: e.target.value })} />
            </Field>
          </>
        ) : null}
      </div>

      {node.type === 'decisao' ? (
        <div className="stack">
          <div className="row row--between">
            <h4>Opções ({node.choices.length})</h4>
            <button type="button" className="ew-btn ew-btn--sm" onClick={() => dispatch({ type: 'addChoice', nodeId: node.id })}>
              <Icon name="plus" size={14} />
              Adicionar opção
            </button>
          </div>
          {node.choices.map((c, i) => (
            <ChoiceEditor key={i} mission={mission} nodeId={node.id} choice={c} index={i} count={node.choices.length} docOptions={docOptions} dispatch={dispatch} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
