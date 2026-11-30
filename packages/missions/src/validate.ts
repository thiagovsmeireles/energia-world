import type { Mission } from './types';

export interface ValidationIssue { level: 'erro' | 'aviso'; message: string; nodeId?: string }

/** Validação usada pelo editor de missões do painel administrativo. */
export function validateMission(m: Mission): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!m.id?.trim()) issues.push({ level: 'erro', message: 'Missão sem identificador' });
  if (!m.name?.trim()) issues.push({ level: 'erro', message: 'Missão sem nome' });
  if (!m.nodes[m.start]) issues.push({ level: 'erro', message: `Nó inicial "${m.start}" inexistente` });
  if (!(m.xp >= 0)) issues.push({ level: 'erro', message: 'XP inválido' });
  if (!m.references?.length) issues.push({ level: 'aviso', message: 'Missão sem referências técnicas vinculadas' });

  const reachable = new Set<string>();
  const stack = [m.start];
  while (stack.length) {
    const id = stack.pop()!;
    if (reachable.has(id)) continue;
    const n = m.nodes[id];
    if (!n) continue;
    reachable.add(id);
    if (n.type === 'decisao') n.choices.forEach((c) => !c.interrupt && stack.push(c.next));
    else if (n.type !== 'fim') stack.push(n.next);
  }

  let hasEnd = false;
  for (const [key, n] of Object.entries(m.nodes)) {
    if (key !== n.id) issues.push({ level: 'erro', message: `Chave "${key}" difere do id do nó "${n.id}"`, nodeId: key });
    if (!reachable.has(key)) issues.push({ level: 'aviso', message: 'Nó inalcançável', nodeId: key });
    if (n.type === 'fim') { if (reachable.has(key)) hasEnd = true; continue; }
    if (n.type === 'decisao') {
      if (n.choices.length < 2) issues.push({ level: 'erro', message: 'Decisão precisa de ao menos 2 opções', nodeId: key });
      if (!n.choices.some((c) => c.safety === 'segura')) issues.push({ level: 'erro', message: 'Decisão sem nenhuma opção segura', nodeId: key });
      for (const c of n.choices) {
        if (!c.feedback?.trim()) issues.push({ level: 'erro', message: `Opção "${c.id}" sem justificativa educacional`, nodeId: key });
        if (!c.interrupt && !m.nodes[c.next]) issues.push({ level: 'erro', message: `Opção "${c.id}" aponta para nó inexistente "${c.next}"`, nodeId: key });
        if (c.safety === 'insegura' && c.points > 0) issues.push({ level: 'erro', message: `Opção insegura "${c.id}" não pode conceder pontos`, nodeId: key });
        if (c.safety === 'insegura' && !c.interrupt) issues.push({ level: 'aviso', message: `Opção insegura "${c.id}" não interrompe a simulação`, nodeId: key });
      }
    } else if (!m.nodes[n.next]) {
      issues.push({ level: 'erro', message: `Próximo nó "${n.next}" inexistente`, nodeId: key });
    }
  }
  if (!hasEnd) issues.push({ level: 'erro', message: 'Nenhum nó final alcançável' });
  return issues;
}

export function isMissionValid(m: Mission): boolean {
  return !validateMission(m).some((i) => i.level === 'erro');
}
