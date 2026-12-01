import { describe, expect, it } from 'vitest';
import { MISSIONS, isMissionValid, type Choice, type Mission } from '@energia/missions';
import {
  applySafety,
  blankMission,
  convertNode,
  editorReducer,
  initEditor,
  moveKey,
  nextChoiceId,
  nextNodeId,
  prepareForSave,
  renameNodeError,
  type EditorState,
} from './missionEditor';

const sample = (): Mission => structuredClone(MISSIONS[0]!);
const run = (state: EditorState, ...actions: Parameters<typeof editorReducer>[1][]) => actions.reduce(editorReducer, state);

describe('reducer do editor de missões', () => {
  it('carrega sem alterações pendentes e seleciona o primeiro nó', () => {
    const s = initEditor(sample(), false);
    expect(s.dirty).toBe(false);
    expect(s.selected).toBe('n1');
  });

  it('altera metadados e bloqueia troca de id de missão existente', () => {
    const s = run(initEditor(sample(), false), { type: 'setMeta', patch: { name: 'Novo nome', id: 'outro-id' } });
    expect(s.mission.name).toBe('Novo nome');
    expect(s.mission.id).toBe('m01-boas-vindas');
    expect(s.dirty).toBe(true);
    const n = run(initEditor(blankMission(), true), { type: 'setMeta', patch: { id: 'm99-teste' } });
    expect(n.mission.id).toBe('m99-teste');
  });

  it('adiciona nó com id único após o nó indicado e o seleciona', () => {
    const s = run(initEditor(sample(), false), { type: 'addNode', nodeType: 'decisao', after: 'n2' });
    const keys = Object.keys(s.mission.nodes);
    expect(keys.indexOf('n6')).toBe(keys.indexOf('n2') + 1);
    expect(s.mission.nodes.n6?.type).toBe('decisao');
    expect(s.selected).toBe('n6');
  });

  it('remove nó e realoca o início quando necessário', () => {
    const s = run(initEditor(sample(), false), { type: 'removeNode', nodeId: 'n1' });
    expect(s.mission.nodes.n1).toBeUndefined();
    expect(s.mission.start).toBe('n2');
  });

  it('reordena nós para cima e para baixo, ignorando extremidades', () => {
    const s = run(initEditor(sample(), false), { type: 'moveNode', nodeId: 'n3', direction: -1 });
    expect(Object.keys(s.mission.nodes).slice(0, 4)).toEqual(['n1', 'n3', 'n2', 'n4']);
    const same = run(s, { type: 'moveNode', nodeId: 'n1', direction: -1 });
    expect(Object.keys(same.mission.nodes)[0]).toBe('n1');
    expect(Object.keys(moveKey({ a: 1, b: 2 }, 'b', 1))).toEqual(['a', 'b']);
  });

  it('renomeia nó atualizando referências e início', () => {
    const s = run(initEditor(sample(), false), { type: 'renameNode', from: 'n1', to: 'inicio' }, { type: 'renameNode', from: 'fim', to: 'encerramento' });
    expect(s.mission.start).toBe('inicio');
    expect(s.mission.nodes.inicio?.id).toBe('inicio');
    const dec = s.mission.nodes.n5;
    expect(dec?.type === 'decisao' && dec.choices[0]?.next).toBe('encerramento');
    expect(Object.keys(s.mission.nodes)[0]).toBe('inicio');
    expect(isMissionValid(s.mission)).toBe(true);
  });

  it('recusa renomear para id inválido ou duplicado', () => {
    const m = sample();
    expect(renameNodeError(m, 'n1', 'n2')).toMatch(/Já existe/);
    expect(renameNodeError(m, 'n1', 'com espaço')).toMatch(/letras/);
    const s = run(initEditor(m, false), { type: 'renameNode', from: 'n1', to: 'n2' });
    expect(s.dirty).toBe(false);
  });

  it('gerencia opções de decisão: adicionar, mover, atualizar e remover', () => {
    let s = run(initEditor(sample(), false), { type: 'addChoice', nodeId: 'n5' });
    const dec = () => {
      const n = s.mission.nodes.n5;
      if (n?.type !== 'decisao') throw new Error('esperava decisão');
      return n;
    };
    expect(dec().choices.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
    s = run(s, { type: 'moveChoice', nodeId: 'n5', index: 3, direction: -1 });
    expect(dec().choices.map((c) => c.id)).toEqual(['a', 'b', 'd', 'c']);
    const updated: Choice = { ...dec().choices[2]!, text: 'Nova opção', next: 'fim', feedback: 'Justificativa' };
    s = run(s, { type: 'updateChoice', nodeId: 'n5', index: 2, choice: updated });
    expect(dec().choices[2]?.text).toBe('Nova opção');
    s = run(s, { type: 'removeChoice', nodeId: 'n5', index: 0 });
    expect(dec().choices.map((c) => c.id)).toEqual(['b', 'd', 'c']);
    // Ações de opção sobre nó que não é decisão são ignoradas.
    expect(run(s, { type: 'addChoice', nodeId: 'n1' })).toBe(s);
  });

  it('opção insegura zera pontos e interrompe; voltar a segura remove interrupção', () => {
    const base: Choice = { id: 'a', text: 't', next: 'n2', safety: 'segura', points: 10, feedback: 'f' };
    const unsafe = applySafety(base, 'insegura');
    expect(unsafe).toMatchObject({ safety: 'insegura', points: 0, interrupt: true, next: '' });
    const back = applySafety(unsafe, 'segura');
    expect(back.interrupt).toBeUndefined();
    expect(back.safety).toBe('segura');
  });

  it('converte tipo de nó preservando texto e próximo', () => {
    const n = convertNode({ id: 'x', type: 'dialogo', speaker: 'Ana', text: 'Olá', next: 'y' }, 'decisao');
    expect(n.type === 'decisao' && n.prompt).toBe('Olá');
    expect(n.type === 'decisao' && n.choices.every((c) => c.next === 'y')).toBe(true);
    const f = convertNode(n, 'fim');
    expect(f).toMatchObject({ id: 'x', type: 'fim', text: 'Olá', outcome: 'SUCESSO' });
  });

  it('gera ids sequenciais de nós e opções', () => {
    expect(nextNodeId({})).toBe('n1');
    expect(nextNodeId(sample().nodes)).toBe('n6');
    expect(nextChoiceId([])).toBe('a');
    expect(nextChoiceId([{ id: 'a' } as Choice, { id: 'c' } as Choice])).toBe('b');
  });

  it('coop e pré-requisitos são normalizados', () => {
    let s = run(initEditor(blankMission(), true), { type: 'setCoop', minPlayers: 3 }, { type: 'setPrerequisites', patch: { missions: ['a', 'a'], minLevel: 0 } });
    expect(s.mission.coop).toEqual({ minPlayers: 3 });
    expect(s.mission.prerequisites).toEqual({ missions: ['a'] });
    s = run(s, { type: 'setCoop', minPlayers: null });
    expect('coop' in s.mission).toBe(false);
  });

  it('prepara para salvar removendo campos opcionais vazios', () => {
    const m = blankMission();
    m.id = ' m50-x ';
    m.references = ['doc-a', ' doc-a ', ''];
    m.nodes.n3 = { id: 'n3', type: 'objetivo', text: 'Ir', action: { kind: 'visit', target: 'almox' }, hint: '  ', next: 'n2' };
    m.nodes.n4 = {
      id: 'n4', type: 'decisao', speaker: '', prompt: 'P', choices: [
        { id: 'a', text: 'x', next: 'n2', safety: 'segura', points: 5, feedback: 'ok', reference: '' },
        { id: 'b', text: 'y', next: 'n2', safety: 'insegura', points: 0, feedback: 'risco', interrupt: true },
      ],
    };
    const out = prepareForSave(m);
    expect(out.id).toBe('m50-x');
    expect(out.references).toEqual(['doc-a']);
    expect('hint' in out.nodes.n3!).toBe(false);
    const dec = out.nodes.n4!;
    expect(dec.type === 'decisao' && 'speaker' in dec).toBe(false);
    expect(dec.type === 'decisao' && dec.choices[1]).toMatchObject({ interrupt: true, next: '' });
    expect(dec.type === 'decisao' && 'reference' in dec.choices[0]!).toBe(false);
  });
});
