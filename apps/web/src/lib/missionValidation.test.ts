import { describe, expect, it } from 'vitest';
import { MISSIONS, type Mission } from '@energia/missions';
import { blankMission } from './missionEditor';
import { editorIssues, groupIssues, hasErrors } from './missionValidation';

const ctx = { isNew: false, existingIds: MISSIONS.map((m) => m.id), docIds: null };

describe('validação ao vivo do editor de missões', () => {
  it('missões do catálogo não têm erros', () => {
    for (const m of MISSIONS) expect(hasErrors(editorIssues(m, ctx)), m.id).toBe(false);
  });

  it('missão em branco aponta os campos obrigatórios', () => {
    const issues = editorIssues(blankMission(), { ...ctx, isNew: true });
    const messages = issues.map((i) => i.message);
    expect(hasErrors(issues)).toBe(true);
    expect(messages).toContain('Missão sem identificador');
    expect(messages).toContain('Missão sem nome');
    expect(messages).toContain('Diálogo sem texto.');
    expect(issues[0]?.level).toBe('erro');
  });

  it('detecta id duplicado, opção insegura com pontos e nó inexistente, por nó', () => {
    const m: Mission = structuredClone(MISSIONS[0]!);
    const dec = m.nodes.n5;
    if (dec?.type !== 'decisao') throw new Error('esperava decisão');
    dec.choices[2] = { ...dec.choices[2]!, points: 5 };
    dec.choices[0] = { ...dec.choices[0]!, next: 'nao-existe' };
    const issues = editorIssues(m, { ...ctx, isNew: true });
    const { global, byNode } = groupIssues(issues);
    expect(global.map((i) => i.message)).toContain('Já existe uma missão com o identificador "m01-boas-vindas".');
    const n5 = byNode.get('n5')?.map((i) => i.message) ?? [];
    expect(n5).toContain('Opção insegura "c" não pode conceder pontos');
    expect(n5).toContain('Opção "a" aponta para nó inexistente "nao-existe"');
  });

  it('avisa referências e pré-requisitos desconhecidos sem bloquear', () => {
    const m: Mission = { ...structuredClone(MISSIONS[0]!), references: ['doc-inexistente'], prerequisites: { missions: ['m-fantasma'] } };
    const issues = editorIssues(m, { ...ctx, docIds: ['doc-seg-epi'] });
    expect(issues.filter((i) => i.level === 'aviso').map((i) => i.message)).toEqual(
      expect.arrayContaining(['Referência "doc-inexistente" não encontrada na biblioteca.', 'Pré-requisito "m-fantasma" não corresponde a nenhuma missão cadastrada.']),
    );
    expect(hasErrors(issues)).toBe(false);
  });

  it('valida formato do id, coop e decisões com opções repetidas', () => {
    const m: Mission = structuredClone(MISSIONS[0]!);
    m.id = 'ID Inválido';
    m.coop = { minPlayers: 1 };
    const dec = m.nodes.n5;
    if (dec?.type !== 'decisao') throw new Error('esperava decisão');
    dec.choices[1] = { ...dec.choices[1]!, id: 'a' };
    const msgs = editorIssues(m, { ...ctx, isNew: true }).map((i) => i.message);
    expect(msgs.some((x) => x.startsWith('Identificador deve ter'))).toBe(true);
    expect(msgs).toContain('Missão cooperativa exige no mínimo 2 jogadores.');
    expect(msgs).toContain('Há opções com identificador repetido.');
  });
});
