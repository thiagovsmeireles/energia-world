/** Aviso exibido antes de qualquer dado individual: o acesso é registrado em auditoria. */
export function IndividualAccessNotice() {
  return (
    <div className="alert alert--warning" role="note" data-testid="audit-notice" style={{ marginBottom: 14 }}>
      <div>
        <strong>Acesso auditado.</strong> Os dados desta aba identificam pessoas. Cada consulta é registrada na auditoria (quem acessou e quando). Use apenas para
        acompanhamento pedagógico e não compartilhe os dados fora dessa finalidade (LGPD).
      </div>
    </div>
  );
}
