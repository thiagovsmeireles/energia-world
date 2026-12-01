'use client';

import type { Mission } from '@energia/missions';
import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/States';
import { formatNumber } from '../../lib/format';
import { SAFETY_LABELS } from '../../lib/missionEditor';
import { ACTION_LABELS, OUTCOME_LABELS, previewNode, startPreview, stepPreview, type PreviewState, type PreviewStep } from '../../lib/missionPreview';

/**
 * Pré-visualização jogável LOCAL: usa o motor de @energia/missions no navegador.
 * É apenas uma simulação de teste do autor — nada é enviado nem gravado e o XP exibido não é concedido a ninguém.
 */
export function PreviewDialog({ mission, onClose }: { mission: Mission; onClose: () => void }) {
  const [state, setState] = useState<PreviewState | null>(() => {
    try {
      return startPreview(mission);
    } catch {
      return null;
    }
  });
  const [failed, setFailed] = useState(state === null);

  const step = (s: PreviewStep) => {
    if (!state) return;
    try {
      setState(stepPreview(state, s));
    } catch {
      setFailed(true);
    }
  };
  const restart = () => {
    try {
      setState(startPreview(mission));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  const node = state && state.run.status === 'ATIVA' ? previewNode(state) : null;

  return (
    <Modal open title={`Pré-visualização: ${mission.name || mission.id}`} onClose={onClose} size="lg" footer={
      <>
        <button type="button" className="ew-btn" onClick={restart}>
          Reiniciar
        </button>
        <button type="button" className="ew-btn ew-btn--primary" onClick={onClose}>
          Fechar
        </button>
      </>
    }>
      <div className="stack" data-testid="mission-preview">
        <Alert tone="info">Simulação de teste do painel: nenhum resultado, XP ou progresso é gravado. O resultado oficial só existe quando o servidor executa a missão para um jogador.</Alert>
        {failed || !state ? (
          <Alert tone="danger">Não foi possível simular esta missão. Corrija os erros de validação e tente novamente.</Alert>
        ) : node ? (
          <div className="preview__card">
            {node.type === 'dialogo' ? (
              <>
                <p className="preview__speaker">{node.speaker || 'Personagem'}</p>
                <p>{node.text}</p>
                <button type="button" className="ew-btn ew-btn--primary" onClick={() => step({ type: 'advance' })}>
                  Continuar
                </button>
              </>
            ) : null}
            {node.type === 'objetivo' ? (
              <>
                <p className="preview__speaker">Objetivo</p>
                <p>{node.text}</p>
                {node.hint ? <p className="muted small">Dica: {node.hint}</p> : null}
                <button type="button" className="ew-btn ew-btn--primary" onClick={() => step({ type: 'complete-objective' })}>
                  Simular: {ACTION_LABELS[node.action.kind].toLowerCase()} “{node.action.target}”
                </button>
              </>
            ) : null}
            {node.type === 'decisao' ? (
              <>
                <p className="preview__speaker">{node.speaker || 'Decisão'}</p>
                <p>{node.prompt}</p>
                <div className="stack">
                  {node.choices.map((c) => (
                    <button key={c.id} type="button" className="ew-btn preview__choice" onClick={() => step({ type: 'choose', choiceId: c.id })}>
                      {c.text}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {state.lastLog ? (
              <p className="muted small">
                Última decisão: {SAFETY_LABELS[state.lastLog.safety]} · {state.lastLog.feedback}
              </p>
            ) : null}
          </div>
        ) : state.outcome ? (
          <div className="preview__card" data-testid="preview-outcome">
            <h3>{OUTCOME_LABELS[state.outcome.outcome]}</h3>
            <p>
              Pontuação educacional: {formatNumber(state.outcome.score)} de {formatNumber(state.outcome.maxScore)} · XP simulado: {formatNumber(state.outcome.xp)}
            </p>
            {state.run.interruption ? <Alert tone="warning">{state.run.interruption.reason}</Alert> : null}
            {state.outcome.feedback.length ? (
              <ul>
                {state.outcome.feedback.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
