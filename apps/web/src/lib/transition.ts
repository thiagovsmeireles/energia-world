import type { TransitionRequest } from '@energia/contracts';
import type { ContentStatus } from '@energia/shared';
import { fromDateInput } from './format';

/** Valores do formulário de transição de status de um documento. */
export interface TransitionFormValues {
  note: string;
  technicalOwner: string;
  /** AAAA-MM-DD (campo date). */
  reviewDue: string;
}

export type TransitionErrors = Partial<Record<keyof TransitionFormValues, string>>;

/** Regras do cliente: aprovar exige responsável técnico e data de revisão futura; devolver exige motivo. */
export function validateTransition(to: ContentStatus, v: TransitionFormValues, now: number = Date.now()): TransitionErrors {
  const e: TransitionErrors = {};
  if (to === 'APROVADO') {
    if (v.technicalOwner.trim().length < 3) e.technicalOwner = 'A aprovação exige o responsável técnico designado.';
    const iso = fromDateInput(v.reviewDue);
    if (!iso) e.reviewDue = 'Informe a data da próxima revisão.';
    else if (Date.parse(iso) <= now) e.reviewDue = 'A data de revisão deve estar no futuro.';
  }
  if (to === 'RASCUNHO' && !v.note.trim()) e.note = 'Informe o motivo da devolução.';
  return e;
}

export function toTransitionRequest(to: ContentStatus, v: TransitionFormValues): TransitionRequest {
  const req: TransitionRequest = { to };
  if (v.note.trim()) req.note = v.note.trim();
  if (to === 'APROVADO') {
    req.technicalOwner = v.technicalOwner.trim();
    const iso = fromDateInput(v.reviewDue);
    if (iso) req.reviewDueAt = iso;
  }
  return req;
}
