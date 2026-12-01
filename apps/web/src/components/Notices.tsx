import { DEMO_CONTENT_SEAL, SAFETY_DISCLAIMER } from '@energia/shared';

/** Selo obrigatório em conteúdo técnico ainda não homologado. */
export function DemoSeal() {
  return <span className="ew-demo-seal">{DEMO_CONTENT_SEAL}</span>;
}

/** Aviso de que o jogo não substitui normas, treinamentos ou autorização profissional. */
export function SafetyDisclaimer({ className }: { className?: string }) {
  return <p className={`ew-disclaimer ${className ?? ''}`}>{SAFETY_DISCLAIMER}</p>;
}
