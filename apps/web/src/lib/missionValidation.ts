import { validateMission, type Mission, type ValidationIssue } from '@energia/missions';
import { MISSION_ID_PATTERN, NODE_ID_PATTERN } from './missionEditor';

export interface ValidationContext {
  isNew: boolean;
  /** Ids das demais missões existentes (detecta duplicidade e pré-requisitos inválidos). */
  existingIds: readonly string[];
  /** Ids dos documentos da biblioteca; null quando a lista não está disponível. */
  docIds: readonly string[] | null;
}

/**
 * Validação AO VIVO do editor: regras oficiais de @energia/missions (validateMission)
 * somadas a verificações de autoria do painel. Erros bloqueiam o salvamento.
 */
export function editorIssues(mission: Mission, ctx: ValidationContext): ValidationIssue[] {
  const issues: ValidationIssue[] = [...validateMission(mission)];
  const err = (message: string, nodeId?: string) => issues.push({ level: 'erro', message, nodeId });
  const warn = (message: string, nodeId?: string) => issues.push({ level: 'aviso', message, nodeId });

  if (mission.id.trim() && !MISSION_ID_PATTERN.test(mission.id)) {
    err('Identificador deve ter de 3 a 64 caracteres: letras minúsculas, números e hífens.');
  }
  if (ctx.isNew && ctx.existingIds.includes(mission.id)) err(`Já existe uma missão com o identificador "${mission.id}".`);
  if (!mission.description.trim()) warn('Missão sem descrição.');
  if (!mission.giverNpc.trim()) warn('Missão sem NPC responsável.');
  if (!mission.competencies.length) warn('Nenhuma competência vinculada.');
  if (!Number.isInteger(mission.xp)) err('XP deve ser um número inteiro.');
  if (mission.coop && !(mission.coop.minPlayers >= 2)) err('Missão cooperativa exige no mínimo 2 jogadores.');

  for (const req of mission.prerequisites.missions ?? []) {
    if (req === mission.id) err('A missão não pode ser pré-requisito de si mesma.');
    else if (!ctx.existingIds.includes(req)) warn(`Pré-requisito "${req}" não corresponde a nenhuma missão cadastrada.`);
  }
  if (ctx.docIds) {
    for (const ref of mission.references) if (!ctx.docIds.includes(ref)) warn(`Referência "${ref}" não encontrada na biblioteca.`);
  }

  for (const [key, node] of Object.entries(mission.nodes)) {
    if (!NODE_ID_PATTERN.test(key)) err('Identificador de nó inválido.', key);
    switch (node.type) {
      case 'dialogo':
        if (!node.text.trim()) err('Diálogo sem texto.', key);
        if (!node.speaker.trim()) warn('Diálogo sem personagem (quem fala).', key);
        break;
      case 'objetivo':
        if (!node.text.trim()) err('Objetivo sem descrição.', key);
        if (!node.action.target.trim()) err('Objetivo sem alvo da ação.', key);
        break;
      case 'decisao': {
        if (!node.prompt.trim()) err('Decisão sem enunciado.', key);
        const ids = node.choices.map((c) => c.id);
        if (new Set(ids).size !== ids.length) err('Há opções com identificador repetido.', key);
        node.choices.forEach((c, i) => {
          if (!c.id.trim()) err(`Opção ${i + 1} sem identificador.`, key);
          if (!c.text.trim()) err(`Opção "${c.id || i + 1}" sem texto.`, key);
          if (!Number.isFinite(c.points)) err(`Opção "${c.id || i + 1}" com pontos inválidos.`, key);
          else if (c.points < 0) warn(`Opção "${c.id || i + 1}" com pontos negativos (não são somados).`, key);
          if (c.interrupt && c.safety !== 'insegura') warn(`Opção "${c.id || i + 1}" interrompe a simulação sem ser insegura.`, key);
          if (ctx.docIds && c.reference && !ctx.docIds.includes(c.reference)) warn(`Opção "${c.id}" referencia documento inexistente "${c.reference}".`, key);
        });
        break;
      }
      case 'fim':
        if (!node.text.trim()) warn('Nó final sem mensagem de desfecho.', key);
        break;
    }
  }

  // Erros primeiro; remove duplicatas exatas.
  const seen = new Set<string>();
  return issues
    .filter((i) => {
      const k = `${i.level}|${i.nodeId ?? ''}|${i.message}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => (a.level === b.level ? 0 : a.level === 'erro' ? -1 : 1));
}

export function hasErrors(issues: readonly ValidationIssue[]): boolean {
  return issues.some((i) => i.level === 'erro');
}

/** Agrupa problemas por nó; os sem nó ficam em `global`. */
export function groupIssues(issues: readonly ValidationIssue[]): { global: ValidationIssue[]; byNode: Map<string, ValidationIssue[]> } {
  const global: ValidationIssue[] = [];
  const byNode = new Map<string, ValidationIssue[]>();
  for (const i of issues) {
    if (!i.nodeId) global.push(i);
    else byNode.set(i.nodeId, [...(byNode.get(i.nodeId) ?? []), i]);
  }
  return { global, byNode };
}
