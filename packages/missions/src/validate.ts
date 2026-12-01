import type { Mission, WorldActionKind } from './types';

export interface ValidationIssue { level: 'erro' | 'aviso'; message: string; nodeId?: string }

/** Alvos existentes no mundo/biblioteca, por tipo de ação (fornecido pelo chamador: game-core + knowledge). */
export type WorldTargets = Record<WorldActionKind, ReadonlySet<string>>;

export interface ValidateOptions {
  /** Quando informado, alvos de objetivo inexistentes viram aviso. */
  world?: WorldTargets;
}

/** Validação usada pelo editor de missões do painel administrativo e pelo servidor. */
export function validateMission(m: Mission, opts: ValidateOptions = {}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (message: string, nodeId?: string) => issues.push({ level: 'erro', message, nodeId });
  const warn = (message: string, nodeId?: string) => issues.push({ level: 'aviso', message, nodeId });

  if (!m.id?.trim()) err('Missão sem identificador');
  if (!m.name?.trim()) err('Missão sem nome');
  if (!m.nodes[m.start]) err(`Nó inicial "${m.start}" inexistente`);
  if (!(m.xp >= 0)) err('XP inválido');
  if (!m.references?.length) warn('Missão sem referências técnicas vinculadas');

  // Pistas e flags declaradas
  const clueIds = new Map<string, string>();
  const setFlags = new Set<string>();
  const usedFlags = new Set<string>();
  const registerClue = (id: string, nodeId: string) => {
    if (clueIds.has(id)) err(`Pista "${id}" duplicada`, nodeId);
    clueIds.set(id, nodeId);
  };
  for (const [key, n] of Object.entries(m.nodes)) {
    if (n.type === 'objetivo' && n.clue) registerClue(n.clue.id, key);
    if (n.type === 'checklist') for (const i of n.items) if (i.clue) registerClue(i.clue.id, key);
    if (n.type === 'decisao') for (const c of n.choices) for (const f of c.setFlags ?? []) setFlags.add(f);
  }

  const reachable = new Set<string>();
  const stack = [m.start];
  while (stack.length) {
    const id = stack.pop()!;
    if (reachable.has(id)) continue;
    const n = m.nodes[id];
    if (!n) continue;
    reachable.add(id);
    if (n.type === 'decisao') n.choices.forEach((c) => !c.interrupt && stack.push(c.next));
    else if (n.type === 'ramo') { n.cases.forEach((c) => stack.push(c.next)); stack.push(n.next); }
    else if (n.type !== 'fim') stack.push(n.next);
  }

  const checkTarget = (kind: WorldActionKind, target: string, nodeId: string) => {
    if (!target?.trim()) { err('Objetivo sem alvo', nodeId); return; }
    if (opts.world && !opts.world[kind].has(target)) warn(`Alvo "${target}" (${kind}) não existe no mundo/biblioteca`, nodeId);
  };

  let hasEnd = false;
  for (const [key, n] of Object.entries(m.nodes)) {
    if (key !== n.id) err(`Chave "${key}" difere do id do nó "${n.id}"`, key);
    if (!reachable.has(key)) warn('Nó inalcançável', key);
    if (n.type === 'fim') { if (reachable.has(key)) hasEnd = true; continue; }
    if (n.type === 'decisao') {
      if (n.choices.length < 2) err('Decisão precisa de ao menos 2 opções', key);
      if (!n.choices.some((c) => c.safety === 'segura' && !c.requiresClue && !c.requiresFlag)) err('Decisão sem nenhuma opção segura livre de requisitos', key);
      for (const c of n.choices) {
        if (!c.feedback?.trim()) err(`Opção "${c.id}" sem justificativa educacional`, key);
        if (!c.interrupt && !m.nodes[c.next]) err(`Opção "${c.id}" aponta para nó inexistente "${c.next}"`, key);
        if (c.safety === 'insegura' && c.points > 0) err(`Opção insegura "${c.id}" não pode conceder pontos`, key);
        if (c.safety === 'insegura' && !c.interrupt) warn(`Opção insegura "${c.id}" não interrompe a simulação`, key);
        if (c.safety === 'insegura' && (c.requiresClue || c.requiresFlag)) warn(`Opção insegura "${c.id}" não deveria exigir pista/flag`, key);
        if (c.requiresClue) {
          if (!clueIds.has(c.requiresClue)) err(`Opção "${c.id}" exige a pista inexistente "${c.requiresClue}"`, key);
        }
        if (c.requiresFlag) {
          usedFlags.add(c.requiresFlag);
          if (!setFlags.has(c.requiresFlag)) warn(`Opção "${c.id}" exige a flag "${c.requiresFlag}", que nenhuma decisão ativa`, key);
        }
      }
    } else if (n.type === 'checklist') {
      if (!n.items.length) err('Checklist sem itens', key);
      const ids = new Set<string>();
      for (const i of n.items) {
        if (ids.has(i.id)) err(`Item "${i.id}" duplicado no checklist`, key);
        ids.add(i.id);
        if (!i.text?.trim()) err(`Item "${i.id}" sem texto`, key);
        checkTarget(i.action.kind, i.action.target, key);
      }
      if (n.required !== undefined && (!Number.isInteger(n.required) || n.required < 1 || n.required > n.items.length)) {
        err(`"required" deve estar entre 1 e ${n.items.length}`, key);
      }
      if (!m.nodes[n.next]) err(`Próximo nó "${n.next}" inexistente`, key);
    } else if (n.type === 'quiz') {
      if (n.options.length < 2) err('Quiz precisa de ao menos 2 opções', key);
      if (new Set(n.options.map((o) => o.id)).size !== n.options.length) err('Quiz com opções de id repetido', key);
      if (!n.options.some((o) => o.id === n.answer)) err('A resposta do quiz não é uma das opções', key);
      if (!n.explanation?.trim()) err('Quiz sem explicação', key);
      if (!(n.points >= 0)) err('Pontos do quiz inválidos', key);
      if (!m.nodes[n.next]) err(`Próximo nó "${n.next}" inexistente`, key);
    } else if (n.type === 'ramo') {
      if (!n.cases.length) warn('Ramo sem casos', key);
      for (const c of n.cases) {
        usedFlags.add(c.flag);
        if (!setFlags.has(c.flag)) warn(`Ramo usa a flag "${c.flag}", que nenhuma decisão ativa`, key);
        if (!m.nodes[c.next]) err(`Caso "${c.flag}" aponta para nó inexistente "${c.next}"`, key);
      }
      if (!m.nodes[n.next]) err(`Próximo nó padrão "${n.next}" inexistente`, key);
    } else {
      if (n.type === 'objetivo') checkTarget(n.action.kind, n.action.target, key);
      if (n.type === 'dialogo') for (const w of n.when ?? []) usedFlags.add(w.flag);
      if (!m.nodes[n.next]) err(`Próximo nó "${n.next}" inexistente`, key);
    }
  }
  for (const f of setFlags) if (!usedFlags.has(f)) warn(`A flag "${f}" é ativada mas nunca usada`);
  if (!hasEnd) err('Nenhum nó final alcançável');
  return issues;
}

export function isMissionValid(m: Mission, opts: ValidateOptions = {}): boolean {
  return !validateMission(m, opts).some((i) => i.level === 'erro');
}
