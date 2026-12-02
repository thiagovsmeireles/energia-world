/** Dados do Visualizador Técnico de estruturas (ilustrativo; códigos DEMO-). */

export type StructurePageId = 'explicacao' | 'materiais' | 'desenhos' | 'curiosidades';

export interface StructurePage {
  id: StructurePageId;
  title: string;
  body: string[];
  bullets?: string[];
}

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
  /** Popup "?" — explicação, materiais, desenhos e curiosidades. */
  pages: StructurePage[];
  components: StructureComponent[];
}

const cmp = (
  id: string,
  name: string,
  identification: string,
  application: string,
  materialCode: string,
  sprite: string,
  drawing: string,
  relatedDocs: string[],
  x: number,
  y: number,
): StructureComponent => ({ id, name, identification, application, materialCode, sprite, drawing, relatedDocs, pos: { x, y } });

const page = (id: StructurePageId, title: string, body: string[], bullets?: string[]): StructurePage =>
  bullets ? { id, title, body, bullets } : { id, title, body };

/**
 * Monta o modelo com as quatro páginas na ordem do popup. A página de materiais é
 * derivada dos componentes para nunca divergir do diagrama.
 */
function structure(def: {
  id: string;
  name: string;
  description: string;
  pages: [StructurePage, StructurePage, StructurePage];
  components: StructureComponent[];
}): StructureModel {
  const materiais = page(
    'materiais',
    'Materiais e códigos DEMO',
    [
      'A lista abaixo acompanha o diagrama desta estrutura. Os códigos têm o prefixo DEMO- e não correspondem ao cadastro real do almoxarifado.',
      'Na conferência de materiais, a descrição e a aplicação de cada peça ajudam a identificar divergências antes da saída para campo.',
    ],
    def.components.map((c) => c.name + ' — ' + c.materialCode + ' · ' + c.identification),
  );
  return {
    id: def.id,
    name: def.name,
    description: def.description,
    pages: [def.pages[0], materiais, def.pages[1], def.pages[2]],
    components: def.components,
  };
}

export const STRUCTURES: StructureModel[] = [
  structure({
    id: 'estrutura-demo-a',
    name: 'Estação Transformadora ET-01 (Transformador 13,8 kV)',
    description: 'Padrão completo de transformação aérea trifásica (13,8 kV → 220/127 V) com dupla cruzeta, proteção e aterramento.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'Esta estrutura combina sustentação, isolação e transformação. A cruzeta organiza os condutores, os isoladores separam eletricamente o condutor da estrutura e o transformador atende aos consumidores próximos.',
        'É um arranjo didático: serve para reconhecer funções, não para orientar montagem. Em campo, a configuração real segue o projeto aprovado e os padrões da concessionária.',
      ], [
        'Sustentação: poste e cruzeta.',
        'Isolação: isoladores.',
        'Proteção: para-raios e chave fusível.',
        'Transformação: transformador de distribuição.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra a vista frontal simplificada. O poste é o eixo vertical; a cruzeta aparece no topo; os condutores seguem apoiados nos isoladores.',
        'O transformador é representado como um tanque fixado ao poste. A posição relativa dos componentes no diagrama é ilustrativa e não indica cotas reais.',
      ], [
        'Eixo vertical: poste.',
        'Barra horizontal superior: cruzeta.',
        'Peças com saias: isoladores.',
        'Bloco lateral: transformador.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'Imagine que você se aproxima desta estrutura para uma inspeção visual. Antes de qualquer conclusão, observe de fora da área de risco e registre o que vê.',
        'Um bom registro separa fato de hipótese. "Óleo visível sob o tanque" é fato; "o transformador está com defeito" é conclusão que exige avaliação de quem tem competência.',
      ], [
        'Há sinalização e acesso seguro até o ponto de observação?',
        'Algum componente parece inclinado, solto ou danificado?',
        'Existe vegetação ou objeto interferindo na estrutura?',
        'O que você registraria e a quem comunicaria?',
      ]),
    ],
    components: [
      cmp('poste', 'Poste', 'Elemento de sustentação', 'Sustenta cruzetas, equipamentos e condutores.', 'DEMO-0001', 'cmp_poste', 'Vista frontal: elemento vertical, base engastada.', ['doc-rede-visao-geral', 'doc-estrutura-componentes'], 0.5, 0.75),
      cmp('cruzeta', 'Cruzeta', 'Elemento horizontal de suporte', 'Fixa isoladores e organiza o afastamento dos condutores.', 'DEMO-0002', 'cmp_cruzeta', 'Vista frontal: barra horizontal fixada ao poste.', ['doc-estrutura-componentes'], 0.5, 0.18),
      cmp('isolador', 'Isolador', 'Elemento de isolação', 'Isola eletricamente o condutor da estrutura.', 'DEMO-0003', 'cmp_isolador', 'Peça com saias sobre a cruzeta.', ['doc-estrutura-componentes'], 0.25, 0.12),
      cmp('condutor', 'Condutor', 'Cabo da rede', 'Conduz a energia entre estruturas.', 'DEMO-0004', 'cmp_condutor', 'Linhas apoiadas nos isoladores.', ['doc-rede-visao-geral'], 0.85, 0.08),
      cmp('para-raios', 'Para-raios', 'Equipamento de proteção', 'Protege equipamentos contra surtos.', 'DEMO-0005', 'cmp_pararaios', 'Peça cilíndrica próxima ao transformador.', ['doc-estrutura-componentes', 'doc-equip-para-raios'], 0.72, 0.3),
      cmp('chave-fusivel', 'Chave fusível', 'Equipamento de proteção/manobra', 'Protege o ramal ou equipamento a jusante.', 'DEMO-0006', 'cmp_chave', 'Peça inclinada com cartucho.', ['doc-estrutura-componentes', 'doc-equip-chave-fusivel'], 0.28, 0.32),
      cmp('transformador', 'Transformador', 'Equipamento de transformação', 'Adapta o nível de tensão para os consumidores.', 'DEMO-0007', 'cmp_trafo', 'Tanque fixado ao poste por suporte.', ['doc-equip-transformador'], 0.5, 0.48),
    ],
  }),
  structure({
    id: 'estrutura-demo-b',
    name: 'Estrutura Demonstrativa B — fim de linha',
    description: 'Arranjo de fim de linha com chave fusível, usado para encerrar um trecho da rede.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'Uma estrutura de fim de linha encerra o trecho da rede e recebe os esforços dos condutores. A chave fusível pode proteger o ramal ou o equipamento que parte desse ponto.',
        'O arranjo é comum em ramais e derivações. A configuração real, os esforços e os componentes dependem do projeto.',
      ], [
        'Encerra o trecho e organiza a ancoragem.',
        'Permite instalar proteção para o ramal.',
        'Exige verificação de inclinação e fixação na inspeção.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra o poste com cruzeta e a chave fusível em posição inclinada. O condutor chega pela esquerda e o ramal segue para a direita.',
        'As posições são ilustrativas: não há cotas nem indicação de ângulo de instalação.',
      ], [
        'Poste: eixo vertical.',
        'Cruzeta: barra superior.',
        'Chave fusível: peça inclinada com cartucho.',
        'Estribo: fixação da chave ao poste.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'Em uma estrutura de fim de linha, a inclinação do poste chama atenção porque os esforços ficam concentrados nesse ponto. Mas inclinação aparente pode ter outras causas.',
        'O desafio é descrever o que você vê sem concluir a causa. A avaliação é feita por quem tem competência e acesso ao histórico da estrutura.',
      ], [
        'O poste está alinhado com os demais?',
        'A chave fusível está íntegra e acessível?',
        'Há sinalização para terceiros?',
        'Qual seria o registro objetivo da ocorrência?',
      ]),
    ],
    components: [
      cmp('b-poste', 'Poste', 'Elemento de sustentação', 'Sustenta a cruzeta e recebe os esforços de fim de linha.', 'DEMO-0101', 'cmp_poste', 'Vista frontal: elemento vertical com base engastada.', ['doc-estrutura-tipos'], 0.5, 0.75),
      cmp('b-cruzeta', 'Cruzeta', 'Elemento horizontal de suporte', 'Organiza os pontos de fixação no fim de linha.', 'DEMO-0102', 'cmp_cruzeta', 'Barra horizontal no topo do poste.', ['doc-estrutura-tipos'], 0.5, 0.2),
      cmp('b-isolador', 'Isolador', 'Elemento de isolação', 'Isola o condutor da estrutura.', 'DEMO-0103', 'cmp_isolador', 'Peça com saias sobre a cruzeta.', ['doc-material-isoladores'], 0.3, 0.14),
      cmp('b-chave', 'Chave fusível', 'Equipamento de proteção/manobra', 'Protege o ramal que parte desta estrutura.', 'DEMO-0104', 'cmp_chave', 'Peça inclinada com cartucho, fixada por estribo.', ['doc-equip-chave-fusivel'], 0.3, 0.35),
      cmp('b-estribo', 'Estribo', 'Acessório de fixação', 'Mantém a chave fusível afastada do poste.', 'DEMO-0105', 'cmp_estribo', 'Peça metálica em L fixada ao poste.', ['doc-material-conectores'], 0.34, 0.44),
      cmp('b-condutor', 'Condutor', 'Cabo da rede', 'Conduz a energia até o fim do trecho.', 'DEMO-0106', 'cmp_condutor', 'Linha apoiada no isolador e seguindo para a direita.', ['doc-material-condutores'], 0.8, 0.1),
    ],
  }),
  structure({
    id: 'estrutura-demo-c',
    name: 'Estrutura Demonstrativa C — ancoragem em ângulo',
    description: 'Arranjo de ancoragem usado quando o traçado muda de direção.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'Em uma mudança de direção, a estrutura precisa resistir a esforços diferentes dos de uma estrutura alinhada. Por isso, os condutores são ancorados com acessórios próprios.',
        'A ancoragem mantém o condutor firme e distribui o esforço. A definição do arranjo é do projeto; o jogo apenas mostra o princípio.',
      ], [
        'Resiste a esforços de tração.',
        'Mantém o condutor ancorado na mudança de direção.',
        'Exige atenção à integridade dos acessórios.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra dois trechos de condutor chegando em ângulos diferentes. A ancoragem aparece próxima ao isolador, com a alça envolvendo o cabo.',
        'O ângulo e as distâncias são ilustrativos e não representam um projeto real.',
      ], [
        'Dois sentidos de condutor: trecho de entrada e de saída.',
        'Alça pré-formada: acessório de ancoragem.',
        'Isolador de ancoragem: fixação isolada.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'Ancoragens concentram esforço. Um acessório solto ou desgastado pode não ser visível de longe, mas altera o comportamento do conjunto.',
        'Na inspeção, a aproximação deve respeitar as distâncias e os procedimentos. Observar não é tocar.',
      ], [
        'Os dois trechos de condutor estão alinhados com a ancoragem?',
        'Há acessórios aparentemente soltos ou desgastados?',
        'A estrutura apresenta inclinação diferente das vizinhas?',
        'O local permite observação segura?',
      ]),
    ],
    components: [
      cmp('c-poste', 'Poste', 'Elemento de sustentação', 'Resiste aos esforços da mudança de direção.', 'DEMO-0201', 'cmp_poste', 'Vista frontal com indicação do esforço lateral.', ['doc-estrutura-tipos'], 0.5, 0.75),
      cmp('c-cruzeta', 'Cruzeta', 'Elemento horizontal de suporte', 'Organiza os pontos de ancoragem.', 'DEMO-0202', 'cmp_cruzeta', 'Barra horizontal reforçada.', ['doc-estrutura-tipos'], 0.5, 0.2),
      cmp('c-isolador-ancoragem', 'Isolador de ancoragem', 'Elemento de isolação e fixação', 'Isola e mantém o condutor ancorado.', 'DEMO-0203', 'cmp_isolador', 'Peça com saias e fixação reforçada.', ['doc-material-isoladores'], 0.32, 0.14),
      cmp('c-alca', 'Alça pré-formada', 'Acessório de ancoragem', 'Envolve o condutor e transmite o esforço ao isolador.', 'DEMO-0204', 'cmp_alca', 'Espiral envolvendo o cabo junto ao isolador.', ['doc-material-conectores'], 0.28, 0.1),
      cmp('c-condutor', 'Condutor', 'Cabo da rede', 'Segue em dois sentidos a partir da ancoragem.', 'DEMO-0205', 'cmp_condutor', 'Duas linhas saindo em ângulo.', ['doc-material-condutores'], 0.8, 0.08),
    ],
  }),
  structure({
    id: 'estrutura-demo-d',
    name: 'Estrutura Demonstrativa D — derivação de ramal',
    description: 'Ponto de derivação que alimenta um ramal a partir da rede principal.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'A derivação permite que um ramal parta da rede principal para atender outro ponto. Conectores e proteção organizam essa saída.',
        'A derivação precisa ser prevista em projeto: conexões improvisadas comprometem o desempenho e a rastreabilidade.',
      ], [
        'Separa o ramal da rede principal.',
        'Permite instalar proteção para o ramal.',
        'Exige conferência dos conectores.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra a rede principal seguindo pela cruzeta e um ramal saindo por um ponto de conexão. A chave fusível aparece no início do ramal.',
        'O desenho é esquemático: não representa seções, alturas ou afastamentos reais.',
      ], [
        'Rede principal: linha contínua no topo.',
        'Ramal: linha que parte em direção ao lado.',
        'Conector: ponto de encontro entre os condutores.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'Derivações são pontos de atenção porque concentram conexões. Um conector mal instalado pode aquecer sem sinal visível à distância.',
        'A inspeção visual registra o que é aparente; a verificação de conexão exige procedimento e instrumento adequados.',
      ], [
        'O ramal está identificado e protegido?',
        'Há sinais aparentes de aquecimento ou deformação?',
        'A conexão está acessível para inspeção?',
        'Quem deve ser comunicado em caso de anomalia?',
      ]),
    ],
    components: [
      cmp('d-poste', 'Poste', 'Elemento de sustentação', 'Sustenta a rede principal e o início do ramal.', 'DEMO-0301', 'cmp_poste', 'Vista frontal com ramal saindo à direita.', ['doc-rede-ramal-ligacao'], 0.5, 0.75),
      cmp('d-cruzeta', 'Cruzeta', 'Elemento horizontal de suporte', 'Organiza a rede principal no ponto de derivação.', 'DEMO-0302', 'cmp_cruzeta', 'Barra horizontal no topo.', ['doc-estrutura-tipos'], 0.5, 0.2),
      cmp('d-chave', 'Chave fusível', 'Equipamento de proteção/manobra', 'Protege o ramal derivado.', 'DEMO-0303', 'cmp_chave', 'Peça inclinada no início do ramal.', ['doc-equip-chave-fusivel'], 0.68, 0.32),
      cmp('d-conector', 'Conector', 'Acessório de conexão', 'Liga o condutor do ramal ao condutor principal.', 'DEMO-0304', 'cmp_conector', 'Peça de conexão no ponto de encontro dos cabos.', ['doc-material-conectores'], 0.6, 0.16),
      cmp('d-condutor', 'Condutor', 'Cabo da rede', 'Conduz energia para a rede principal e para o ramal.', 'DEMO-0305', 'cmp_condutor', 'Linha principal e linha derivada.', ['doc-material-condutores'], 0.85, 0.1),
    ],
  }),
  structure({
    id: 'estrutura-demo-e',
    name: 'Estrutura Demonstrativa E — iluminação pública',
    description: 'Poste com braço e luminária para iluminação de vias.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'A estrutura de iluminação sustenta a luminária sobre a via. O braço posiciona a luminária e o conjunto elétrico fica protegido junto ao poste.',
        'Manutenção e substituição exigem procedimento e equipe adequados. O jogo representa o conjunto apenas para reconhecimento.',
      ], [
        'Ilumina a via pública.',
        'Mantém a luminária afastada de obstáculos.',
        'Exige verificação de fixação e estado aparente.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra o poste, o braço horizontal e a luminária na extremidade. O conjunto de alimentação aparece próximo ao topo.',
        'Altura, projeção do braço e potência são omitidas: são dados de projeto.',
      ], [
        'Poste: eixo vertical.',
        'Braço: haste horizontal.',
        'Luminária: bloco na ponta do braço.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'Luminárias acesas durante o dia ou apagadas à noite podem indicar problema no conjunto, mas também podem refletir programação ou manutenção.',
        'O registro deve descrever o observado e o horário, sem presumir a causa.',
      ], [
        'A luminária está fixa e alinhada?',
        'Há fiação aparente ou danificada?',
        'O braço apresenta deformação?',
        'O horário e a condição de iluminação foram registrados?',
      ]),
    ],
    components: [
      cmp('e-poste', 'Poste', 'Elemento de sustentação', 'Sustenta o braço e a luminária.', 'DEMO-0401', 'cmp_poste', 'Vista frontal: poste com braço no topo.', ['doc-rede-aerea-conceito'], 0.5, 0.78),
      cmp('e-braco', 'Braço', 'Elemento de suporte da luminária', 'Posiciona a luminária sobre a via.', 'DEMO-0402', 'cmp_braco', 'Haste horizontal fixada ao poste.', ['doc-proc-inspecao-visual'], 0.6, 0.2),
      cmp('e-luminaria', 'Luminária', 'Equipamento de iluminação', 'Produz a iluminação da via.', 'DEMO-0403', 'cmp_luminaria', 'Bloco na extremidade do braço.', ['doc-proc-inspecao-visual'], 0.78, 0.18),
      cmp('e-driver', 'Conjunto de alimentação', 'Componente elétrico', 'Alimenta e controla a luminária.', 'DEMO-0404', 'cmp_driver', 'Caixa junto ao poste, próxima ao braço.', ['doc-equip-medicao'], 0.42, 0.28),
      cmp('e-condutor', 'Condutor', 'Cabo de alimentação', 'Leva energia até o conjunto de iluminação.', 'DEMO-0405', 'cmp_condutor', 'Linha descendo pelo poste.', ['doc-material-condutores'], 0.4, 0.45),
    ],
  }),
  structure({
    id: 'estrutura-demo-f',
    name: 'Estrutura Demonstrativa F — entrada de serviço',
    description: 'Ponto de entrada de energia de uma unidade consumidora fictícia.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'A entrada de serviço recebe o ramal de ligação e organiza a medição e a proteção da instalação. É a fronteira entre a rede da concessionária e a instalação do consumidor.',
        'Responsabilidades e requisitos variam conforme o regulamento e o tipo de atendimento. O jogo usa uma entrada fictícia para reconhecimento visual.',
      ], [
        'Recebe o ramal de ligação.',
        'Abriga a medição e a proteção.',
        'Delimita responsabilidades entre rede e instalação.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra o poste, o ramal chegando à caixa de medição e a descida para o quadro de proteção. O aterramento aparece como referência separada.',
        'O arranjo é simplificado; não representa alturas, seções ou padrão construtivo real.',
      ], [
        'Ramal: linha que chega da rede.',
        'Caixa de medição: bloco com medidor.',
        'Proteção: disjuntor no quadro de entrada.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'A entrada de serviço é um ponto frequentemente alterado por terceiros. Por isso, a inspeção observa integridade, acesso e sinalização.',
        'Nunca se deve abrir caixas ou manipular a medição sem autorização. O registro e a comunicação são a contribuição segura.',
      ], [
        'A caixa de medição está íntegra e acessível?',
        'Há emendas ou fiação aparente fora do padrão?',
        'O ramal está livre de interferências?',
        'A situação foi comunicada pelo canal correto?',
      ]),
    ],
    components: [
      cmp('f-poste', 'Poste', 'Elemento de sustentação', 'Sustenta o ramal e a caixa de medição.', 'DEMO-0501', 'cmp_poste', 'Vista frontal com ramal e caixa.', ['doc-rede-ramal-ligacao'], 0.5, 0.78),
      cmp('f-ramal', 'Ramal de ligação', 'Cabo de conexão', 'Liga a rede à entrada do consumidor.', 'DEMO-0502', 'cmp_condutor', 'Linha da rede até a caixa.', ['doc-rede-ramal-ligacao'], 0.78, 0.2),
      cmp('f-caixa-medicao', 'Caixa de medição', 'Conjunto de medição', 'Abriga o medidor e os acessórios.', 'DEMO-0503', 'cmp_caixa', 'Bloco retangular fixado ao poste.', ['doc-equip-medicao'], 0.45, 0.4),
      cmp('f-disjuntor', 'Disjuntor de entrada', 'Equipamento de proteção', 'Protege a instalação interna.', 'DEMO-0504', 'cmp_disjuntor', 'Chave em quadro junto à entrada.', ['doc-equip-disjuntor'], 0.3, 0.55),
      cmp('f-aterramento', 'Aterramento', 'Referência elétrica e segurança', 'Conecta a entrada ao solo conforme projeto.', 'DEMO-0505', 'cmp_aterramento', 'Haste e cabo indicados junto à base.', ['doc-eletro-aterramento'], 0.7, 0.8),
    ],
  }),
  structure({
    id: 'estrutura-demo-g',
    name: 'Estrutura Demonstrativa G — subestação',
    description: 'Arranjo simplificado de subestação com barramento, manobra e transformação.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'A subestação recebe a energia, permite manobras e proteção e entrega a rede de distribuição em outro nível de tensão. O arranjo reúne barramentos, equipamentos de manobra, proteção e transformação.',
        'A operação é restrita a pessoas autorizadas, com comunicação e procedimento. O jogo apresenta apenas o princípio.',
      ], [
        'Recebe e distribui a energia.',
        'Permite manobra e proteção.',
        'Transforma o nível de tensão para a distribuição.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O diagrama mostra o caminho da energia: entrada, barramento, equipamentos de manobra e proteção, transformador e saída. Cada bloco representa uma função.',
        'O diagrama é unifilar e fictício; não representa quantidades, níveis de tensão ou detalhes construtivos.',
      ], [
        'Barramento: linha horizontal de referência.',
        'Disjuntor: bloco de manobra e proteção.',
        'Transformador: bloco de transformação.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'Em uma subestação, a inspeção visual é uma atividade de observação: alarmes, placas, condições de acesso e integridade aparente dos equipamentos.',
        'Nenhuma manobra é feita por quem apenas inspeciona. O registro e a comunicação são o produto da atividade.',
      ], [
        'Há alarme ou indicação anormal no painel?',
        'O acesso está restrito e sinalizado?',
        'Algum equipamento apresenta dano aparente?',
        'Quem deve receber a comunicação imediatamente?',
      ]),
    ],
    components: [
      cmp('g-barramento', 'Barramento', 'Ponto comum de conexão', 'Distribui a energia entre os equipamentos.', 'DEMO-0601', 'cmp_barramento', 'Linha horizontal no diagrama.', ['doc-diagrama-fluxo'], 0.5, 0.25),
      cmp('g-seccionadora', 'Chave seccionadora', 'Equipamento de manobra', 'Isola visualmente um trecho para intervenção.', 'DEMO-0602', 'cmp_seccionadora', 'Símbolo de chave aberta no diagrama.', ['doc-diagrama-simbologia'], 0.3, 0.4),
      cmp('g-disjuntor', 'Disjuntor', 'Equipamento de manobra e proteção', 'Interrompe correntes comandado pela proteção.', 'DEMO-0603', 'cmp_disjuntor', 'Bloco quadrado no caminho do barramento.', ['doc-equip-disjuntor'], 0.45, 0.4),
      cmp('g-transformador-forca', 'Transformador de força', 'Equipamento de transformação', 'Adapta o nível de tensão para a distribuição.', 'DEMO-0604', 'cmp_trafo', 'Dois enrolamentos representados no diagrama.', ['doc-diagrama-fluxo'], 0.62, 0.45),
      cmp('g-para-raios', 'Para-raios', 'Equipamento de proteção', 'Limita sobretensões no arranjo.', 'DEMO-0605', 'cmp_pararaios', 'Símbolo ligado ao barramento.', ['doc-equip-para-raios'], 0.2, 0.3),
      cmp('g-painel', 'Painel de comando', 'Interface de supervisão', 'Exibe alarmes e indicações de estado.', 'DEMO-0606', 'cmp_painel', 'Bloco com mostradores, fora do caminho de energia.', ['doc-proc-inspecao-visual'], 0.8, 0.6),
    ],
  }),
  structure({
    id: 'estrutura-demo-h',
    name: 'Estrutura Demonstrativa H — rede compacta',
    description: 'Arranjo com cabos cobertos e espaçadores, típico de áreas com restrição de espaço.',
    pages: [
      page('explicacao', 'O que esta estrutura faz', [
        'Na rede compacta, os condutores têm cobertura e são mantidos afastados por espaçadores. O arranjo reduz a interferência com vegetação e edificações em áreas densas.',
        'A cobertura faz parte do sistema de isolação, mas não elimina a necessidade de procedimentos e distâncias de segurança. O projeto define o arranjo.',
      ], [
        'Ocupa menos espaço lateral.',
        'Reduz interferência com vegetação.',
        'Exige cuidado no manuseio da cobertura.',
      ]),
      page('desenhos', 'Como ler o desenho desta estrutura', [
        'O desenho mostra três cabos cobertos alinhados, separados por espaçadores, fixados a um suporte no poste.',
        'As distâncias e os modelos de espaçador são ilustrativos.',
      ], [
        'Cabos cobertos: linhas paralelas.',
        'Espaçadores: peças entre os cabos.',
        'Suporte: fixação no poste.',
      ]),
      page('curiosidades', 'Você no campo: desafio de observação', [
        'A cobertura dos cabos pode esconder danos. Por isso, a inspeção observa sinais externos, como deformações, marcas e fixação dos espaçadores.',
        'Nenhuma conclusão sobre integridade elétrica deve ser tirada apenas da aparência.',
      ], [
        'Os espaçadores estão no lugar?',
        'Há marcas ou deformações na cobertura?',
        'O suporte está firme no poste?',
        'A vegetação próxima foi registrada?',
      ]),
    ],
    components: [
      cmp('h-poste', 'Poste', 'Elemento de sustentação', 'Sustenta o suporte e os cabos cobertos.', 'DEMO-0701', 'cmp_poste', 'Vista frontal com suporte no topo.', ['doc-rede-aerea-conceito'], 0.5, 0.78),
      cmp('h-suporte', 'Suporte', 'Elemento de fixação', 'Mantém os cabos cobertos organizados.', 'DEMO-0702', 'cmp_suporte', 'Peça horizontal fixada ao poste.', ['doc-estrutura-tipos'], 0.5, 0.25),
      cmp('h-cabo-isolado', 'Cabo coberto', 'Condutor com cobertura', 'Conduz energia com cobertura protetora.', 'DEMO-0703', 'cmp_cabo', 'Três linhas paralelas no topo.', ['doc-material-condutores'], 0.75, 0.18),
      cmp('h-espacador', 'Espaçador', 'Acessório de afastamento', 'Mantém a distância entre os cabos cobertos.', 'DEMO-0704', 'cmp_espacador', 'Peça entre as linhas paralelas.', ['doc-material-conectores'], 0.62, 0.2),
      cmp('h-chave', 'Chave fusível', 'Equipamento de proteção', 'Protege o trecho ou ramal associado.', 'DEMO-0705', 'cmp_chave', 'Peça inclinada junto ao suporte.', ['doc-equip-chave-fusivel'], 0.3, 0.35),
    ],
  }),
];

export function findStructure(id: string): StructureModel | undefined {
  return STRUCTURES.find((s) => s.id === id);
}

export function findComponent(id: string): StructureComponent | undefined {
  for (const s of STRUCTURES) {
    const c = s.components.find((x) => x.id === id);
    if (c) return c;
  }
  return undefined;
}
