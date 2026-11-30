/** Dados do Visualizador Técnico de estruturas (ilustrativo; códigos DEMO-). */
export interface StructureComponent {
  id: string;
  name: string;
  identification: string;
  application: string;
  materialCode: string;
  /** chave de textura/sprite no jogo */
  sprite: string;
  drawing: string; // descrição do desenho técnico ilustrativo
  relatedDocs: string[];
  /** posição relativa (0..1) dentro do diagrama da estrutura */
  pos: { x: number; y: number };
}

export interface StructureModel {
  id: string;
  name: string;
  description: string;
  components: StructureComponent[];
}

export const STRUCTURES: StructureModel[] = [
  {
    id: 'estrutura-demo-a',
    name: 'Estrutura Demonstrativa A — com transformador',
    description: 'Estrutura fictícia simplificada para reconhecimento visual dos componentes.',
    components: [
      { id: 'poste', name: 'Poste', identification: 'Elemento de sustentação', application: 'Sustenta cruzetas, equipamentos e condutores.', materialCode: 'DEMO-0001', sprite: 'cmp_poste', drawing: 'Vista frontal: elemento vertical, base engastada.', relatedDocs: ['doc-rede-visao-geral', 'doc-estrutura-componentes'], pos: { x: 0.5, y: 0.75 } },
      { id: 'cruzeta', name: 'Cruzeta', identification: 'Elemento horizontal de suporte', application: 'Fixa isoladores e organiza o afastamento dos condutores.', materialCode: 'DEMO-0002', sprite: 'cmp_cruzeta', drawing: 'Vista frontal: barra horizontal fixada ao poste.', relatedDocs: ['doc-estrutura-componentes'], pos: { x: 0.5, y: 0.18 } },
      { id: 'isolador', name: 'Isolador', identification: 'Elemento de isolação', application: 'Isola eletricamente o condutor da estrutura.', materialCode: 'DEMO-0003', sprite: 'cmp_isolador', drawing: 'Peça com saias sobre a cruzeta.', relatedDocs: ['doc-estrutura-componentes'], pos: { x: 0.25, y: 0.12 } },
      { id: 'condutor', name: 'Condutor', identification: 'Cabo da rede', application: 'Conduz a energia entre estruturas.', materialCode: 'DEMO-0004', sprite: 'cmp_condutor', drawing: 'Linhas apoiadas nos isoladores.', relatedDocs: ['doc-rede-visao-geral'], pos: { x: 0.85, y: 0.08 } },
      { id: 'para-raios', name: 'Para-raios', identification: 'Equipamento de proteção', application: 'Protege equipamentos contra surtos.', materialCode: 'DEMO-0005', sprite: 'cmp_pararaios', drawing: 'Peça cilíndrica próxima ao transformador.', relatedDocs: ['doc-estrutura-componentes'], pos: { x: 0.72, y: 0.3 } },
      { id: 'chave-fusivel', name: 'Chave fusível', identification: 'Equipamento de proteção/manobra', application: 'Protege o ramal ou equipamento a jusante.', materialCode: 'DEMO-0006', sprite: 'cmp_chave', drawing: 'Peça inclinada com cartucho.', relatedDocs: ['doc-estrutura-componentes'], pos: { x: 0.28, y: 0.32 } },
      { id: 'transformador', name: 'Transformador', identification: 'Equipamento de transformação', application: 'Adapta o nível de tensão para os consumidores.', materialCode: 'DEMO-0007', sprite: 'cmp_trafo', drawing: 'Tanque fixado ao poste por suporte.', relatedDocs: ['doc-equip-transformador'], pos: { x: 0.5, y: 0.48 } },
    ],
  },
];

export function findComponent(id: string): StructureComponent | undefined {
  for (const s of STRUCTURES) {
    const c = s.components.find((x) => x.id === id);
    if (c) return c;
  }
  return undefined;
}
