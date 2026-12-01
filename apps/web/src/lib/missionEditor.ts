import type { Choice, Mission, MissionNode, SafetyClass } from '@energia/missions';

/**
 * Estado e reducer do EDITOR DE MISSÕES (lógica pura, testada com Vitest).
 * A ordem dos nós é a ordem das chaves de `mission.nodes`.
 */

export type NodeType = MissionNode['type'];

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  dialogo: 'Diálogo',
  objetivo: 'Objetivo',
  decisao: 'Decisão',
  checklist: 'Checklist',
  quiz: 'Quiz',
  ramo: 'Ramificação',
  fim: 'Fim',
};

export const SAFETY_LABELS: Record<SafetyClass, string> = {
  segura: 'Segura',
  neutra: 'Neutra',
  insegura: 'Insegura',
};

export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
export const MISSION_ID_PATTERN = /^[a-z0-9][a-z0-9-]{2,63}$/;

export type MissionMeta = Pick<
  Mission,
  'id' | 'name' | 'description' | 'category' | 'difficulty' | 'region' | 'giverNpc' | 'xp' | 'references' | 'competencies' | 'demo'
>;

export interface EditorState {
  mission: Mission;
  isNew: boolean;
  dirty: boolean;
  selected: string | null;
}

export type EditorAction =
  | { type: 'load'; mission: Mission; isNew: boolean }
  | { type: 'setMeta'; patch: Partial<MissionMeta> }
  | { type: 'setPrerequisites'; patch: Partial<Mission['prerequisites']> }
  | { type: 'setCoop'; minPlayers: number | null }
  | { type: 'addNode'; nodeType: NodeType; after?: string }
  | { type: 'removeNode'; nodeId: string }
  | { type: 'moveNode'; nodeId: string; direction: -1 | 1 }
  | { type: 'renameNode'; from: string; to: string }
  | { type: 'updateNode'; nodeId: string; node: MissionNode }
  | { type: 'changeNodeType'; nodeId: string; nodeType: NodeType }
  | { type: 'setStart'; nodeId: string }
  | { type: 'addChoice'; nodeId: string }
  | { type: 'removeChoice'; nodeId: string; index: number }
  | { type: 'moveChoice'; nodeId: string; index: number; direction: -1 | 1 }
  | { type: 'updateChoice'; nodeId: string; index: number; choice: Choice }
  | { type: 'select'; nodeId: string | null }
  | { type: 'markSaved'; mission: Mission }
  | { type: 'setStatus'; status: Mission['status'] };

// ───────────────────────── Fábricas ─────────────────────────

export function nextNodeId(nodes: Record<string, MissionNode>): string {
  let max = 0;
  for (const key of Object.keys(nodes)) {
    const m = /^n(\d+)$/.exec(key);
    if (m) max = Math.max(max, Number(m[1]));
  }
  let i = max + 1;
  while (nodes[`n${i}`]) i++;
  return `n${i}`;
}

export function nextChoiceId(choices: readonly Choice[]): string {
  const used = new Set(choices.map((c) => c.id));
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') if (!used.has(letter)) return letter;
  let i = choices.length + 1;
  while (used.has(`op${i}`)) i++;
  return `op${i}`;
}

export function createChoice(id: string): Choice {
  return { id, text: '', next: '', safety: 'segura', points: 10, feedback: '' };
}

export function createNode(type: NodeType, id: string): MissionNode {
  switch (type) {
    case 'dialogo':
      return { id, type, speaker: '', text: '', next: '' };
    case 'objetivo':
      return { id, type, text: '', action: { kind: 'visit', target: '' }, next: '' };
    case 'decisao':
      return { id, type, prompt: '', choices: [createChoice('a'), createChoice('b')] };
    case 'checklist':
      return { id, type, text: '', items: [{ id: 'item1', text: '', action: { kind: 'visit', target: '' } }], next: '' };
    case 'quiz':
      return { id, type, prompt: '', options: [{ id: 'a', text: '' }, { id: 'b', text: '' }], answer: 'a', explanation: '', points: 10, next: '' };
    case 'ramo':
      return { id, type, cases: [{ flag: '', next: '' }], next: '' };
    case 'fim':
      return { id, type, outcome: 'SUCESSO', text: '' };
  }
}

/** Missão nova em branco: começa em RASCUNHO e marcada como conteúdo demonstrativo. */
export function blankMission(): Mission {
  return {
    id: '',
    name: '',
    description: '',
    category: 'exploracao',
    difficulty: 1,
    region: 'vila',
    giverNpc: '',
    prerequisites: {},
    start: 'n1',
    nodes: {
      n1: { id: 'n1', type: 'dialogo', speaker: '', text: '', next: 'n2' },
      n2: { id: 'n2', type: 'fim', outcome: 'SUCESSO', text: '' },
    },
    xp: 100,
    references: [],
    competencies: [],
    status: 'RASCUNHO',
    demo: true,
  };
}

/** Ajusta a opção ao mudar a classificação de segurança (insegura = 0 pontos e interrompe). */
export function applySafety(choice: Choice, safety: SafetyClass): Choice {
  if (safety === 'insegura') return { ...choice, safety, points: 0, interrupt: true, next: '' };
  const { interrupt: _drop, ...rest } = choice;
  return { ...rest, safety };
}

function nodeText(n: MissionNode): string {
  if (n.type === 'decisao' || n.type === 'quiz') return n.prompt;
  if (n.type === 'ramo') return n.cases.map((c) => c.flag).join(', ');
  return n.text;
}

function nodeNext(n: MissionNode): string {
  if (n.type === 'dialogo' || n.type === 'objetivo' || n.type === 'checklist' || n.type === 'quiz' || n.type === 'ramo') return n.next;
  if (n.type === 'decisao') return n.choices.find((c) => !c.interrupt)?.next ?? '';
  return '';
}

/** Converte o tipo de um nó preservando id, texto e próximo nó quando possível. */
export function convertNode(node: MissionNode, type: NodeType): MissionNode {
  if (node.type === type) return node;
  const base = createNode(type, node.id);
  const text = nodeText(node);
  const next = nodeNext(node);
  switch (base.type) {
    case 'dialogo':
      return { ...base, speaker: node.type === 'decisao' ? (node.speaker ?? '') : '', text, next };
    case 'objetivo':
      return { ...base, text, next };
    case 'decisao':
      return { ...base, prompt: text, speaker: node.type === 'dialogo' ? node.speaker : undefined, choices: base.choices.map((c) => ({ ...c, next })) };
    case 'checklist':
      return { ...base, text, next, items: node.type === 'checklist' ? node.items : base.items };
    case 'quiz':
      return { ...base, prompt: text, next, options: node.type === 'quiz' ? node.options : base.options, answer: node.type === 'quiz' ? node.answer : base.answer, explanation: node.type === 'quiz' ? node.explanation : '', points: node.type === 'quiz' ? node.points : base.points };
    case 'ramo':
      return { ...base, next, cases: node.type === 'ramo' ? node.cases : base.cases };
    case 'fim':
      return { ...base, text };
  }
}

// ───────────────────────── Operações sobre o grafo ─────────────────────────

export function renameNodeError(mission: Mission, from: string, to: string): string | null {
  if (from === to) return null;
  if (!mission.nodes[from]) return `Nó "${from}" não existe.`;
  if (!NODE_ID_PATTERN.test(to)) return 'Use de 1 a 40 caracteres: letras, números, "-" ou "_".';
  if (mission.nodes[to]) return `Já existe um nó "${to}".`;
  return null;
}

function retarget(node: MissionNode, from: string, to: string): MissionNode {
  if (node.type === 'dialogo' || node.type === 'objetivo' || node.type === 'checklist' || node.type === 'quiz' || node.type === 'ramo') return { ...node, next: node.next === from ? to : node.next, ...(node.type === 'ramo' ? { cases: node.cases.map((c) => c.next === from ? { ...c, next: to } : c) } : {}) } as MissionNode;
  if (node.type === 'decisao' && node.choices.some((c) => c.next === from)) {
    return { ...node, choices: node.choices.map((c) => (c.next === from ? { ...c, next: to } : c)) };
  }
  return node;
}

/** Renomeia um nó mantendo a posição e atualizando todas as referências (next, opções e início). */
export function renameNode(mission: Mission, from: string, to: string): Mission {
  if (renameNodeError(mission, from, to) !== null || from === to) return mission;
  const nodes: Record<string, MissionNode> = {};
  for (const [key, node] of Object.entries(mission.nodes)) {
    const renamed = key === from ? { ...node, id: to } : node;
    nodes[key === from ? to : key] = retarget(renamed, from, to);
  }
  return { ...mission, nodes, start: mission.start === from ? to : mission.start };
}

function insertAfter(nodes: Record<string, MissionNode>, node: MissionNode, after?: string): Record<string, MissionNode> {
  if (!after || !nodes[after]) return { ...nodes, [node.id]: node };
  const out: Record<string, MissionNode> = {};
  for (const [k, v] of Object.entries(nodes)) {
    out[k] = v;
    if (k === after) out[node.id] = node;
  }
  return out;
}

export function moveKey<T>(record: Record<string, T>, key: string, direction: -1 | 1): Record<string, T> {
  const keys = Object.keys(record);
  const i = keys.indexOf(key);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= keys.length) return record;
  [keys[i], keys[j]] = [keys[j]!, keys[i]!];
  const out: Record<string, T> = {};
  for (const k of keys) out[k] = record[k]!;
  return out;
}

export function moveItem<T>(list: readonly T[], index: number, direction: -1 | 1): T[] {
  const j = index + direction;
  if (index < 0 || index >= list.length || j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[index], out[j]] = [out[j]!, out[index]!];
  return out;
}

function normalizePrerequisites(p: Mission['prerequisites']): Mission['prerequisites'] {
  const out: Mission['prerequisites'] = {};
  if (p.missions && p.missions.length) out.missions = [...new Set(p.missions)];
  if (p.minLevel && p.minLevel > 0) out.minLevel = Math.floor(p.minLevel);
  if (p.track) out.track = p.track;
  return out;
}

function withDecision(state: EditorState, nodeId: string, fn: (n: Extract<MissionNode, { type: 'decisao' }>) => MissionNode): EditorState {
  const node = state.mission.nodes[nodeId];
  if (!node || node.type !== 'decisao') return state;
  return touch(state, { ...state.mission, nodes: { ...state.mission.nodes, [nodeId]: fn(node) } });
}

function touch(state: EditorState, mission: Mission, extra: Partial<EditorState> = {}): EditorState {
  return { ...state, ...extra, mission, dirty: true };
}

export function initEditor(mission: Mission, isNew: boolean): EditorState {
  return { mission, isNew, dirty: false, selected: Object.keys(mission.nodes)[0] ?? null };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const m = state.mission;
  switch (action.type) {
    case 'load':
      return initEditor(action.mission, action.isNew);
    case 'setMeta': {
      const patch = { ...action.patch };
      if (!state.isNew) delete patch.id; // id de missão existente é imutável (rota PUT /missions/:id)
      return touch(state, { ...m, ...patch });
    }
    case 'setPrerequisites':
      return touch(state, { ...m, prerequisites: normalizePrerequisites({ ...m.prerequisites, ...action.patch }) });
    case 'setCoop': {
      const { coop: _drop, ...rest } = m;
      return touch(state, action.minPlayers === null ? rest : { ...rest, coop: { minPlayers: Math.floor(action.minPlayers) } });
    }
    case 'addNode': {
      const id = nextNodeId(m.nodes);
      const node = createNode(action.nodeType, id);
      return touch(state, { ...m, nodes: insertAfter(m.nodes, node, action.after) }, { selected: id });
    }
    case 'removeNode': {
      if (!m.nodes[action.nodeId]) return state;
      const { [action.nodeId]: _removed, ...nodes } = m.nodes;
      const keys = Object.keys(nodes);
      const start = m.start === action.nodeId ? (keys[0] ?? '') : m.start;
      const selected = state.selected === action.nodeId ? (keys[0] ?? null) : state.selected;
      return touch(state, { ...m, nodes, start }, { selected });
    }
    case 'moveNode':
      return touch(state, { ...m, nodes: moveKey(m.nodes, action.nodeId, action.direction) });
    case 'renameNode': {
      if (renameNodeError(m, action.from, action.to) !== null || action.from === action.to) return state;
      return touch(state, renameNode(m, action.from, action.to), { selected: state.selected === action.from ? action.to : state.selected });
    }
    case 'updateNode': {
      if (!m.nodes[action.nodeId] || action.node.id !== action.nodeId) return state;
      return touch(state, { ...m, nodes: { ...m.nodes, [action.nodeId]: action.node } });
    }
    case 'changeNodeType': {
      const node = m.nodes[action.nodeId];
      if (!node) return state;
      return touch(state, { ...m, nodes: { ...m.nodes, [action.nodeId]: convertNode(node, action.nodeType) } });
    }
    case 'setStart':
      return m.nodes[action.nodeId] ? touch(state, { ...m, start: action.nodeId }) : state;
    case 'addChoice':
      return withDecision(state, action.nodeId, (n) => ({ ...n, choices: [...n.choices, createChoice(nextChoiceId(n.choices))] }));
    case 'removeChoice':
      return withDecision(state, action.nodeId, (n) => ({ ...n, choices: n.choices.filter((_, i) => i !== action.index) }));
    case 'moveChoice':
      return withDecision(state, action.nodeId, (n) => ({ ...n, choices: moveItem(n.choices, action.index, action.direction) }));
    case 'updateChoice':
      return withDecision(state, action.nodeId, (n) =>
        action.index < 0 || action.index >= n.choices.length ? n : { ...n, choices: n.choices.map((c, i) => (i === action.index ? action.choice : c)) },
      );
    case 'select':
      return { ...state, selected: action.nodeId };
    case 'markSaved':
      return { ...state, mission: action.mission, isNew: false, dirty: false };
    case 'setStatus':
      return { ...state, mission: { ...m, status: action.status } };
  }
}

/** Limpa campos opcionais vazios antes de enviar à API. */
export function prepareForSave(mission: Mission): Mission {
  const nodes: Record<string, MissionNode> = {};
  for (const [key, node] of Object.entries(mission.nodes)) {
    if (node.type === 'objetivo') {
      const { hint, ...rest } = node;
      nodes[key] = hint && hint.trim() ? { ...rest, hint: hint.trim() } : rest;
    } else if (node.type === 'decisao') {
      const { speaker, ...rest } = node;
      const choices = node.choices.map((c) => {
        const { reference, competency, interrupt, ...core } = c;
        const out: Choice = { ...core, next: interrupt ? '' : c.next };
        if (interrupt) out.interrupt = true;
        if (competency) out.competency = competency;
        if (reference && reference.trim()) out.reference = reference.trim();
        return out;
      });
      nodes[key] = speaker && speaker.trim() ? { ...rest, speaker: speaker.trim(), choices } : { ...rest, choices };
    } else {
      nodes[key] = node;
    }
  }
  return {
    ...mission,
    id: mission.id.trim(),
    name: mission.name.trim(),
    giverNpc: mission.giverNpc.trim(),
    prerequisites: normalizePrerequisites(mission.prerequisites),
    references: [...new Set(mission.references.map((r) => r.trim()).filter(Boolean))],
    nodes,
  };
}
