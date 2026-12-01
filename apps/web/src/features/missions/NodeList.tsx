'use client';

import type { Mission, ValidationIssue } from '@energia/missions';
import type { Dispatch } from 'react';
import { Icon } from '../../components/Icon';
import { NODE_TYPE_LABELS, type EditorAction, type NodeType } from '../../lib/missionEditor';

const ADD_TYPES: NodeType[] = ['dialogo', 'objetivo', 'decisao', 'checklist', 'quiz', 'ramo', 'fim'];

function summary(mission: Mission, id: string): string {
  const n = mission.nodes[id]!;
  const text = n.type === 'decisao' || n.type === 'quiz' ? n.prompt : n.type === 'ramo' ? n.cases.map((c) => c.flag).join(', ') : n.text;
  return text.trim() ? (text.length > 48 ? `${text.slice(0, 47)}…` : text) : 'sem texto';
}

/** Lista ordenada de nós: selecionar, reordenar, remover e adicionar. */
export function NodeList({
  mission,
  selected,
  byNode,
  dispatch,
  readOnly = false,
}: {
  mission: Mission;
  selected: string | null;
  byNode: Map<string, ValidationIssue[]>;
  dispatch: Dispatch<EditorAction>;
  readOnly?: boolean;
}) {
  const ids = Object.keys(mission.nodes);
  return (
    <div className="stack">
      <ol className="node-list" aria-label="Nós da missão">
        {ids.map((id, i) => {
          const node = mission.nodes[id]!;
          const issues = byNode.get(id) ?? [];
          const errors = issues.filter((x) => x.level === 'erro').length;
          const warnings = issues.length - errors;
          return (
            <li key={id} className="node-list__item" data-selected={selected === id} data-testid={`node-${id}`}>
              <button type="button" className="node-list__main" onClick={() => dispatch({ type: 'select', nodeId: id })} aria-current={selected === id ? 'true' : undefined}>
                <span className="node-list__title">
                  <span className="mono">{id}</span>
                  <span className="chip">{NODE_TYPE_LABELS[node.type]}</span>
                  {mission.start === id ? <span className="chip chip--accent">Início</span> : null}
                  {errors ? (
                    <span className="chip chip--danger" title={`${errors} erro(s)`}>
                      {errors} erro{errors > 1 ? 's' : ''}
                    </span>
                  ) : null}
                  {warnings ? (
                    <span className="chip chip--warn" title={`${warnings} aviso(s)`}>
                      {warnings} aviso{warnings > 1 ? 's' : ''}
                    </span>
                  ) : null}
                </span>
                <span className="muted small">{summary(mission, id)}</span>
              </button>
              {readOnly ? null : (
              <span className="node-list__actions">
                <button type="button" className="ew-btn ew-btn--sm ew-btn--icon ew-btn--ghost" aria-label={`Mover ${id} para cima`} disabled={i === 0} onClick={() => dispatch({ type: 'moveNode', nodeId: id, direction: -1 })}>
                  <Icon name="up" size={14} />
                </button>
                <button type="button" className="ew-btn ew-btn--sm ew-btn--icon ew-btn--ghost" aria-label={`Mover ${id} para baixo`} disabled={i === ids.length - 1} onClick={() => dispatch({ type: 'moveNode', nodeId: id, direction: 1 })}>
                  <Icon name="down" size={14} />
                </button>
                <button type="button" className="ew-btn ew-btn--sm ew-btn--icon ew-btn--ghost" aria-label={`Remover ${id}`} disabled={ids.length <= 1} onClick={() => dispatch({ type: 'removeNode', nodeId: id })}>
                  <Icon name="trash" size={14} />
                </button>
              </span>
              )}
            </li>
          );
        })}
      </ol>
      {readOnly ? null : (
      <div className="row">
        <span className="muted small">Adicionar nó:</span>
        {ADD_TYPES.map((t) => (
          <button key={t} type="button" className="ew-btn ew-btn--sm" onClick={() => dispatch({ type: 'addNode', nodeType: t, after: selected ?? undefined })}>
            <Icon name="plus" size={13} />
            {NODE_TYPE_LABELS[t]}
          </button>
        ))}
      </div>
      )}
    </div>
  );
}
