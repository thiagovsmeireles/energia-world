'use client';

import type { ValidationIssue } from '@energia/missions';
import type { Dispatch } from 'react';
import { Icon } from '../../components/Icon';
import type { EditorAction } from '../../lib/missionEditor';

/** Resultado da validação ao vivo: erros bloqueiam o salvamento, avisos orientam o autor. */
export function ValidationPanel({ issues, dispatch }: { issues: ValidationIssue[]; dispatch: Dispatch<EditorAction> }) {
  const errors = issues.filter((i) => i.level === 'erro');
  const warnings = issues.length - errors.length;
  return (
    <section aria-label="Validação da missão" data-testid="validation-panel" aria-live="polite">
      <p className="validation__summary">
        {errors.length === 0 ? (
          <span className="ok-text">
            <Icon name="check" size={15} /> Nenhum erro de validação.
          </span>
        ) : (
          <span className="danger-text">
            <Icon name="alert" size={15} /> {errors.length} erro{errors.length > 1 ? 's' : ''} impede{errors.length > 1 ? 'm' : ''} o salvamento.
          </span>
        )}{' '}
        <span className="muted">{warnings ? `${warnings} aviso${warnings > 1 ? 's' : ''}.` : 'Sem avisos.'}</span>
      </p>
      {issues.length ? (
        <ul className="validation__list">
          {issues.map((i, idx) => (
            <li key={`${i.level}-${i.nodeId ?? ''}-${idx}`} className={`validation__item validation__item--${i.level}`} data-level={i.level}>
              <strong>{i.level === 'erro' ? 'Erro' : 'Aviso'}</strong>
              {i.nodeId ? (
                <>
                  {' '}
                  em{' '}
                  <button type="button" className="ew-btn ew-btn--link mono" onClick={() => dispatch({ type: 'select', nodeId: i.nodeId! })}>
                    {i.nodeId}
                  </button>
                </>
              ) : null}
              : {i.message}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
