import { DEMO_CONTENT_SEAL } from '@energia/shared';
import type { CategoryId, KnowledgeDoc } from './types';

const T0 = '2026-11-01T12:00:00.000Z';
const DEMO_SOURCE = 'Conteúdo demonstrativo ENERGIA WORLD — sem valor normativo. Substituir por documento oficial aprovado.';

function doc(
  id: string,
  category: CategoryId,
  title: string,
  summary: string,
  paragraphs: string[],
  tags: string[],
  related: { missions?: string[]; materials?: string[] } = {},
): KnowledgeDoc {
  const body = [DEMO_CONTENT_SEAL, '', ...paragraphs].join('\n\n');
  return {
    id,
    category,
    title,
    summary,
    body,
    tags,
    source: DEMO_SOURCE,
    demo: true,
    version: 1,
    versions: [{ version: 1, title, summary, body, changedBy: 'Sistema (seed)', changedAt: T0, note: 'Versão demonstrativa inicial' }],
    status: 'PUBLICADO',
    technicalOwner: 'A designar pela Construtora Energia',
    approvedAt: T0,
    reviewDueAt: '2027-11-01T12:00:00.000Z',
    history: [
      { at: T0, by: 'Sistema (seed)', from: null, to: 'RASCUNHO', note: 'Criação demonstrativa' },
      { at: T0, by: 'Sistema (seed)', from: 'RASCUNHO', to: 'PUBLICADO', note: 'Publicado apenas como demonstração da plataforma' },
    ],
    attachments: [],
    relatedMissions: related.missions ?? [],
    relatedMaterials: related.materials ?? [],
    createdAt: T0,
    updatedAt: T0,
  };
}

/**
 * Conteúdo demonstrativo: conceitual e genérico, SEM parâmetros elétricos, tensões,
 * distâncias ou passo a passo operacional. Serve apenas para exercitar a plataforma.
 */
export const SEED_DOCS: KnowledgeDoc[] = [
  doc('doc-rede-visao-geral', 'redes', 'Visão geral de uma rede de distribuição',
    'Panorama conceitual dos elementos que compõem uma rede aérea de distribuição.',
    [
      'Uma rede de distribuição leva a energia das subestações até os consumidores. Ela é composta por estruturas de suporte (postes e cruzetas), elementos de isolação (isoladores), condutores, equipamentos de proteção e manobra e transformadores de distribuição.',
      'Neste jogo, a Região 2 representa esses elementos de forma ilustrativa para fins de reconhecimento visual. As configurações reais seguem os padrões técnicos da concessionária e os projetos aprovados.',
    ], ['rede', 'distribuição', 'visão geral'], { missions: ['m02-reconhecer-estrutura'], materials: ['poste', 'cruzeta', 'isolador', 'condutor'] }),
  doc('doc-estrutura-componentes', 'estruturas', 'Componentes de uma estrutura de rede (ilustrativo)',
    'Identificação dos principais componentes visíveis em uma estrutura aérea.',
    [
      'Componentes ilustrados: poste, cruzeta, isoladores, condutores, para-raios, chave fusível e transformador.',
      'Use o Visualizador Técnico na Região 2 para inspecionar cada componente. Códigos de material exibidos no jogo têm o prefixo DEMO- e não correspondem ao cadastro real do almoxarifado.',
    ], ['estrutura', 'componentes', 'identificação'], { missions: ['m02-reconhecer-estrutura'], materials: ['poste', 'cruzeta', 'isolador', 'para-raios', 'chave-fusivel', 'transformador'] }),
  doc('doc-materiais-almox', 'materiais', 'Organização do almoxarifado (demonstrativo)',
    'Como o jogo representa a retirada e conferência de materiais.',
    [
      'No ENERGIA WORLD, a retirada de materiais no almoxarifado ensina a importância da conferência entre a ordem de serviço e o material entregue.',
      'Divergências devem ser comunicadas ao responsável. O fluxo real segue os procedimentos internos da empresa.',
    ], ['almoxarifado', 'materiais', 'conferência'], { missions: ['m03-conferencia-materiais'] }),
  doc('doc-equip-transformador', 'equipamentos', 'Transformador de distribuição — conceito',
    'O que é e para que serve um transformador de distribuição, em linguagem conceitual.',
    [
      'O transformador de distribuição adapta o nível de tensão da rede primária para o nível utilizado pelos consumidores. Valores nominais e características específicas devem ser consultados na documentação técnica oficial e nos projetos.',
      'No jogo, o transformador é um ponto de identificação visual — não um objeto de manobra.',
    ], ['transformador', 'equipamento'], { materials: ['transformador'] }),
  doc('doc-eletrotecnica-fundamentos', 'eletrotecnica', 'Fundamentos de eletrotécnica: tensão, corrente e resistência',
    'Revisão conceitual das grandezas elétricas básicas.',
    [
      'Tensão é a diferença de potencial que impulsiona as cargas; corrente é o fluxo de cargas; resistência é a oposição a esse fluxo. A relação entre elas é descrita pela Lei de Ohm (V = R × I).',
      'Esses conceitos são fundamentos teóricos de livros-texto e não representam instruções de trabalho.',
    ], ['ohm', 'tensão', 'corrente', 'fundamentos'], { missions: ['m05-fundamentos'] }),
  doc('doc-seg-epi', 'seguranca', 'Equipamentos de proteção individual — papel educativo',
    'Por que o jogo exige EPI em todos os cenários operacionais.',
    [
      'No ENERGIA WORLD, o personagem sempre utiliza capacete e calçado de segurança nos cenários operacionais, e a personalização visual não pode removê-los.',
      'A especificação, seleção e uso de EPI na vida real seguem as normas regulamentadoras aplicáveis e as orientações do SESMT/técnico de segurança da empresa.',
    ], ['epi', 'segurança', 'capacete'], { missions: ['m01-boas-vindas', 'm04-riscos-campo'] }),
  doc('doc-seg-direito-recusa', 'seguranca', 'Parar quando houver dúvida: a cultura da recusa segura',
    'O jogo valoriza interromper a atividade diante de condição insegura ou divergente.',
    [
      'Diante de uma condição diferente do planejado ou de dúvida sobre a segurança, a decisão valorizada no jogo é interromper, comunicar e consultar o responsável.',
      'Atalhos e pressa nunca são recompensados nas simulações do ENERGIA WORLD.',
    ], ['recusa', 'cultura de segurança', 'comunicação'], { missions: ['m06-divergencia-os'] }),
  doc('doc-proc-linha-morta', 'procedimentos', 'Linha Morta — princípios de planejamento (conceitual)',
    'Visão conceitual das etapas de planejamento de trabalhos em rede desenergizada.',
    [
      'Trabalhos em rede desenergizada exigem planejamento, autorização, comunicação com o centro de operação e controle de riscos, conforme procedimentos oficiais.',
      'O jogo apresenta essas ideias como conceitos de alto nível. A sequência real de etapas e seus critérios são definidos exclusivamente nos procedimentos aprovados da empresa.',
    ], ['linha morta', 'planejamento', 'desenergização'], { missions: ['m07-planejamento-lm'] }),
  doc('doc-proc-linha-viva', 'procedimentos', 'Linha Viva — princípios de qualificação (conceitual)',
    'Por que trabalhos em sistemas energizados exigem qualificação específica.',
    [
      'Trabalhos em redes energizadas exigem trabalhadores qualificados, capacitados e autorizados, equipamentos específicos e procedimentos aprovados.',
      'A trilha Linha Viva do jogo é exclusivamente educativa e não habilita ninguém a executar esse tipo de atividade.',
    ], ['linha viva', 'qualificação', 'autorização'], { missions: ['m08-qualificacao-lv'] }),
  doc('doc-projetos-leitura', 'projetos', 'Lendo um projeto de rede (exercício demonstrativo)',
    'Como o jogo usa projetos fictícios para exercitar a interpretação.',
    [
      'Projetos de rede indicam traçado, estruturas, materiais e equipamentos. No jogo, um projeto fictício simplificado é apresentado para exercitar a comparação entre o planejado e o encontrado em campo.',
    ], ['projeto', 'interpretação'], { missions: ['m09-interpretar-projeto'] }),
  doc('doc-desenho-simbologia', 'desenhos', 'Simbologia básica em desenhos (ilustrativa)',
    'Exemplos ilustrativos de símbolos usados nos mapas do jogo.',
    ['Os símbolos usados nos mapas do jogo são ilustrativos e não substituem a simbologia normatizada da concessionária.'],
    ['simbologia', 'desenho']),
  doc('doc-diagrama-unifilar', 'diagramas', 'Diagrama unifilar da Subestação do jogo',
    'Diagrama fictício simplificado usado na Região 4.',
    ['O diagrama exibido na Subestação do jogo é fictício e simplificado, com o objetivo de exercitar a leitura de fluxo de energia e a identificação de equipamentos de manobra e proteção.'],
    ['diagrama', 'unifilar', 'subestação'], { missions: ['m10-subestacao'] }),
  doc('doc-veiculos-frota', 'veiculos', 'Frota operacional do ENERGIA WORLD',
    'Tipos de veículo representados no jogo e sua função ilustrativa.',
    [
      'Caminhão de linha viva, caminhão de linha morta, caminhão com cesto aéreo, caminhão com guindauto, caminhonete operacional, veículo de supervisão e veículo de fiscalização.',
      'A condução no jogo é uma mecânica simplificada e não substitui habilitação ou treinamento específico de operação de equipamentos.',
    ], ['veículos', 'frota', 'cesto aéreo', 'guindauto']),
  doc('doc-ferramentas', 'ferramentas', 'Ferramentas no inventário do jogo',
    'Itens de inventário e seu papel nas missões.',
    ['O inventário contém itens ilustrativos (ex.: prancheta de inspeção, rádio, lanterna, kit de sinalização). Eles desbloqueiam interações nas missões, sem representar especificações reais.'],
    ['ferramentas', 'inventário']),
  doc('doc-treinamentos-trilhas', 'treinamentos', 'Trilhas de aprendizagem do ENERGIA WORLD',
    'Como funcionam as trilhas, competências e recomendações.',
    [
      'O jogo acompanha seis competências educacionais e recomenda conteúdos da biblioteca quando identifica dificuldades.',
      'A progressão é desempenho educacional dentro do jogo e nunca autorização operacional.',
    ], ['trilhas', 'competências', 'progressão']),
];
