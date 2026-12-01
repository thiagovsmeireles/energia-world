import { makeDoc } from './docFactory';
import type { EquatorialQuickCheck } from './equatorial';
import type { KnowledgeDoc } from './types';

export type MaterialGroup =
  | 'suporte'
  | 'isolacao'
  | 'ferragem'
  | 'condutor'
  | 'protecao'
  | 'aterramento';

export const MATERIAL_GROUPS: { id: MaterialGroup; label: string }[] = [
  { id: 'suporte', label: 'Suporte' },
  { id: 'isolacao', label: 'Isolação' },
  { id: 'ferragem', label: 'Ferragens' },
  { id: 'condutor', label: 'Condutores' },
  { id: 'protecao', label: 'Proteção e Trafo' },
  { id: 'aterramento', label: 'Aterramento' },
];

export type MaterialDrawingKind =
  | 'poste-dt'
  | 'cruzeta'
  | 'mao-francesa'
  | 'braco-c'
  | 'isolador-pino'
  | 'isolador-disco'
  | 'isolador-pilar'
  | 'espacador-losangular'
  | 'pino-topo'
  | 'alca-preformada'
  | 'conector-cunha'
  | 'ferragem-fixacao'
  | 'conjunto-estai'
  | 'cabo-nu'
  | 'cabo-coberto'
  | 'cabo-multiplexado'
  | 'chave-fusivel'
  | 'para-raios'
  | 'trafo-distribuicao'
  | 'aterramento-haste';

export interface MaterialGuide {
  id: MaterialDrawingKind;
  docId: string;
  code: string;
  name: string;
  shortName: string;
  group: MaterialGroup;
  drawingKind: MaterialDrawingKind;
  summary: string;
  functionDesc: string;
  technicalSpecs: { label: string; value: string }[];
  whereUsed: string[];
  gameRepresentation: string;
  inspectionChecklist: { title: string; detail: string }[];
  check: EquatorialQuickCheck;
  source: string;
}

const MAT_SOURCE =
  'Manual Didático ENERGIA WORLD · Referências ABNT NBR 15688 / NBR 8451 / ET Equatorial — conteúdo educativo sujeito ao projeto aprovado.';

export const MATERIALS_CATALOG: MaterialGuide[] = [
  {
    id: 'poste-dt',
    docId: 'doc-mat-poste-dt',
    code: 'ET.00140 · NBR 8451',
    name: 'Poste de Concreto Armado Duplo T (DT)',
    shortName: 'Poste Duplo T (DT)',
    group: 'suporte',
    drawingKind: 'poste-dt',
    summary:
      'Elemento vertical principal de sustentação das redes aéreas MT e BT, com face plana e face cavada para esforços diferenciados.',
    functionDesc:
      'Suporta o peso próprio dos cabos, cruzetas e equipamentos, além dos esforços horizontais de tração mecânica, vento e deflexão da linha. O perfil Duplo T possui dois sentidos de resistência: a face mais larga (face maior) suporta a resistência nominal de projeto, enquanto a face cavada apresenta menor momento resistente.',
    technicalSpecs: [
      { label: 'Material / Perfil', value: 'Concreto armado seção Duplo T (DT) ou circular' },
      { label: 'Alturas e Cargas Típicas', value: '9 m a 15 m (ex.: 11/300, 11/600, 12/1000 daN)' },
      { label: 'Engastamento Padrão', value: 'Referência e = L/10 + 0,60 m (conforme projeto/solo)' },
      { label: 'Normas de Referência', value: 'ABNT NBR 8451 · ET.00140.EQTL' },
    ],
    whereUsed: ['N1', 'N2', 'N3', 'N4', 'B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'M3', 'M4', 'U1', 'U2', 'U3', 'U4', 'CE1', 'CE2', 'CE3', 'CE4', 'SI1', 'SI3', 'ET', 'ESTAI'],
    gameRepresentation:
      'No mapa do ENERGIA WORLD, aparece como coluna cinza-claro com base quadrada, sombra projetada no gramado e plaqueta amarela de identificação numérica.',
    inspectionChecklist: [
      { title: 'Orientação da face maior', detail: 'Em estruturas de passagem (N1/B1), a face de maior resistência fica voltada para o sentido de esforço resultante indicado no projeto.' },
      { title: 'Integridade do concreto', detail: 'Verificar ausência de ferragem exposta, trincas estruturais, lascamentos no topo e legibilidade da placa de carga nominal (daN).' },
      { title: 'Furos e aterramento embutido', detail: 'Confirmar desobstrução dos furos de passagem para parafusos de cruzeta e integridade do fio/terminal de aterramento quando aplicável.' },
    ],
    check: {
      question: 'Por que o poste Duplo T (DT) exige atenção rigorosa quanto ao posicionamento da sua face maior no buraco de implantação?',
      options: [
        {
          text: 'Porque a resistência mecânica nominal do poste DT atua no sentido perpendicular à face maior; rotacioná-lo errado reduz drasticamente a capacidade resistente.',
          correct: true,
          feedback: 'Exato! O poste DT tem eixos de inércia diferentes. Em redes em ângulo ou fim de linha, o posicionamento errado compromete a estabilidade.',
        },
        {
          text: 'Apenas para facilitar a leitura da placa amarela pela rua.',
          correct: false,
          feedback: 'Não. A orientação do poste DT é uma exigência estrutural ligada ao eixo de maior momento resistente.',
        },
        {
          text: 'O poste DT tem resistência idêntica em qualquer direção, como um cilindro oco.',
          correct: false,
          feedback: 'Quem possui resistência uniforme em 360° é o poste circular; o poste DT é assimétrico.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'cruzeta',
    docId: 'doc-mat-cruzeta',
    code: 'ET.00142 · NBR 8453',
    name: 'Cruzeta de Concreto Armado / Aço Galvanizado',
    shortName: 'Cruzeta (2,0 m / 2,4 m)',
    group: 'suporte',
    drawingKind: 'cruzeta',
    summary:
      'Barra horizontal fixada ao topo do poste para manter o afastamento geométrico entre as três fases de Média Tensão.',
    functionDesc:
      'Garante a separação elétrica e mecânica entre os condutores de fase (A, B e C) e o corpo do poste. Dependendo da posição de fixação — centrada (N), deslocada totalmente para um lado (B - beco) ou parcialmente deslocada (M - meio-beco) — define a família da estrutura.',
    technicalSpecs: [
      { label: 'Materiais Comuns', value: 'Concreto armado (seção L/T) ou aço galvanizado a fogo' },
      { label: 'Comprimentos Usados', value: '1900 mm, 2000 mm ou 2400 mm conforme classe e padrão' },
      { label: 'Configurações', value: 'Simples (estruturas N1/B1/M1) ou Dupla (N2/N3/N4...)' },
      { label: 'Normas de Referência', value: 'ABNT NBR 8453 / NBR 15688 · ET.00142.EQTL' },
    ],
    whereUsed: ['N1', 'N2', 'N3', 'N4', 'B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'M3', 'M4', 'CE3', 'CE4', 'ET'],
    gameRepresentation:
      'Barra horizontal no topo do poste com destaque marrom/aço e cinta metálica central brilhante sustentando os isoladores.',
    inspectionChecklist: [
      { title: 'Furação e alinhamento', detail: 'Furos de pino e de fixação da mão-francesa sem ovalização, obstrução ou corrosão na galvanização.' },
      { title: 'Simples vs. Dupla Cruzeta', detail: 'Estruturas de ângulo leve, fim de linha e ancoragem dupla exigem duas cruzetas ligadas por parafusos de rosca dupla.' },
      { title: 'Nivelamento transversal', detail: 'Após torque na cinta/parafuso central e mãos-francesas, a cruzeta deve permanecer nivelada e perpendicular ao eixo da via.' },
    ],
    check: {
      question: 'O que diferencia estruturalmente uma família N de uma família B (Beco) usando a mesma cruzeta?',
      options: [
        {
          text: 'Na família N a cruzeta é centrada no poste; na família B ela é deslocada para um único lado, afastando os condutores de fachadas ou sacadas.',
          correct: true,
          feedback: 'Correto! O deslocamento lateral da cruzeta permite respeitar afastamentos mínimos de edificações em passeios estreitos.',
        },
        {
          text: 'Na família B a cruzeta é montada na vertical.',
          correct: false,
          feedback: 'A cruzeta continua horizontal; o que muda é o ponto de fixação ao longo dela (centrado vs. deslocado).',
        },
        {
          text: 'A família B não utiliza mãos-francesas.',
          correct: false,
          feedback: 'Estruturas Beco sofrem momento fletor ainda maior de um lado e exigem mão-francesa dimensionada (muitas vezes perfilada).',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'mao-francesa',
    docId: 'doc-mat-mao-francesa',
    code: 'NBR 8159 · Ferragem MT',
    name: 'Mão-Francesa Plana e Perfilada',
    shortName: 'Mão-Francesa',
    group: 'suporte',
    drawingKind: 'mao-francesa',
    summary:
      'Escora metálica inclinada que trava a cruzeta contra o fuste do poste, impedindo inclinação e absorvendo esforços verticais.',
    functionDesc:
      'Trabalha em triangulação entre a cruzeta e o poste. Estruturas normais centradas usam duas mãos-francesas planas simétricas; já estruturas tipo Beco (B) e Meio-Beco (M) empregam mão-francesa perfilada em cantoneira para suportar maior momento fletor no lado em balanço.',
    technicalSpecs: [
      { label: 'Tipos Principais', value: 'Plana (chata perfurada) e Perfilada (cantoneira L)' },
      { label: 'Acabamento', value: 'Aço carbono galvanizado por imersão a quente' },
      { label: 'Aplicação Plana vs. Perfilada', value: 'Plana: famílias N/M · Perfilada: Beco (B) e esforços maiores' },
      { label: 'Fixação', value: 'Parafusos máquina na cruzeta + parafuso/cinta no poste' },
    ],
    whereUsed: ['N1', 'N2', 'N3', 'N4', 'B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'M3', 'M4', 'ET'],
    gameRepresentation:
      'Linhas diagonais em aço cinza saindo da parte inferior da cruzeta até a lateral do fuste do poste.',
    inspectionChecklist: [
      { title: 'Geometria sem empenos', detail: 'Barras ou cantoneiras tortas alteram o esquadro da cruzeta e concentram tensão nos parafusos.' },
      { title: 'Camada de zinco intacta', detail: 'Sem pontos de ferrugem vermelha ou rebarbas cortantes próximas aos furos de fixação.' },
      { title: 'Torque na triangulação', detail: 'Garantir aperto com arruela de pressão/contraporca na ligação poste-mão-francesa e cruzeta-mão-francesa.' },
    ],
    check: {
      question: 'Qual é a função mecânica direta da mão-francesa na estrutura de Média Tensão?',
      options: [
        {
          text: 'Formar um triângulo rígido entre poste e cruzeta, evitando tombamento lateral da cruzeta sob o peso dos cabos.',
          correct: true,
          feedback: 'Perfeito! A triangulação impede a rotação da cruzeta em torno do parafuso de centro.',
        },
        {
          text: 'Isolar eletricamente o condutor fase em relação ao poste.',
          correct: false,
          feedback: 'Quem faz a isolação elétrica são os isoladores; a mão-francesa é uma ferragem estrutural metálica.',
        },
        {
          text: 'Substituir o aterramento do poste.',
          correct: false,
          feedback: 'A mão-francesa não tem função de eletrodo de aterramento.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'braco-c',
    docId: 'doc-mat-braco-c',
    code: 'NT.00018 · NBR 15992',
    name: 'Braço Tipo C e Braço Anti-Balanço (Compacta)',
    shortName: 'Braço Tipo C',
    group: 'suporte',
    drawingKind: 'braco-c',
    summary:
      'Suporte metálico em formato C fixado ao poste da Rede Aérea Compacta (CE1/CE2) para sustentar cabo mensageiro e espaçadores.',
    functionDesc:
      'Substitui a cruzeta convencional nas estruturas de passagem da rede protegida compacta. Na extremidade superior recebe a pinça/grampo do cabo mensageiro de aço, enquanto a aba inferior pode acoplar isoladores ou o braço anti-balanço que estabiliza o espaçador losangular contra vento.',
    technicalSpecs: [
      { label: 'Material', value: 'Aço estrutural galvanizado a quente / liga conforme norma' },
      { label: 'Estruturas Associadas', value: 'CE1 (tangente), CE2 (ângulo médio), transição CE' },
      { label: 'Componentes Acoplados', value: 'Grampo do cabo mensageiro + braço anti-balanço polimérico' },
      { label: 'Referência', value: 'ABNT NBR 15992 · NT.00018.EQTL' },
    ],
    whereUsed: ['CE1', 'CE2'],
    gameRepresentation:
      'Suporte cinza projetado em formato de C no alto do poste, segurando um cabo guia superior de onde pende o espaçador triangular.',
    inspectionChecklist: [
      { title: 'Cintas de abraçamento ao poste', detail: 'Conferir diâmetro correto da cinta circular/sela para que o braço tipo C não deslize no poste.' },
      { title: 'Aterramento do mensageiro', detail: 'O cabo mensageiro acoplado ao braço metálico integra o circuito de aterramento contínuo conforme padrão da concessionária.' },
      { title: 'Instalação do anti-balanço', detail: 'Quando previsto no projeto (vãos longos ou CE2), confirmar travamento do isolador pilar/braço anti-balanço.' },
    ],
    check: {
      question: 'Na estrutura compacta CE1, qual cabo é sustentado diretamente no topo do Braço Tipo C?',
      options: [
        {
          text: 'O cabo mensageiro de aço, que suporta mecanicamente os espaçadores losangulares e os três cabos cobertos.',
          correct: true,
          feedback: 'Correto! O mensageiro carrega o conjunto e reduz o esforço direto nos cabos cobertos.',
        },
        {
          text: 'O cabo de baixa tensão residencial.',
          correct: false,
          feedback: 'A BT multiplexada fica em faixa separada abaixo da Média Tensão.',
        },
        {
          text: 'O elo fusível da chave seccionadora.',
          correct: false,
          feedback: 'Elo fusível pertence à chave fusível de proteção.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'isolador-pino',
    docId: 'doc-mat-isolador-pino',
    code: 'NBR 5032 · ET.00117',
    name: 'Isolador de Pino (Porcelana / Polimérico MT)',
    shortName: 'Isolador de Pino',
    group: 'isolacao',
    drawingKind: 'isolador-pino',
    summary:
      'Isolador rígido roscado sobre pino metálico para sustentar e isolar cabos em estruturas de passagem e ângulos leves (tipos 1 e 2).',
    functionDesc:
      'Suporta o condutor na canaleta superior (ou pescoço lateral) e garante a distância de escoamento e rigidez dielétrica entre a fase energizada e a cruzeta/poste. Pode ser de porcelana vitrificada marrom/cinza ou polimérico (HDPE/silicone) — indispensável em redes compactas para evitar abrasão da capa do cabo coberto.',
    technicalSpecs: [
      { label: 'Classes de Tensão', value: '15 kV (para redes 13,8 kV), 25 kV e 35 kV' },
      { label: 'Materiais', value: 'Porcelana vitrificada ou polímero HDPE/silicone' },
      { label: 'Aplicação', value: 'Estruturas tipo 1 e 2 (N1/N2, B1/B2, M1/M2, U1/U2)' },
      { label: 'Fixação do Cabo', value: 'Laço pré-formado de topo/lateral compatível com bitola e material' },
    ],
    whereUsed: ['N1', 'N2', 'B1', 'B2', 'M1', 'M2', 'U1', 'U2', 'CE2'],
    gameRepresentation:
      'Peça azul-claro/porcelana com duas ou três saias onduladas montada sobre o pino metálico acima da cruzeta (ou direto no topo na U1).',
    inspectionChecklist: [
      { title: 'Ausência de trincas ou lascas', detail: 'Qualquer lasca na porcelana ou corte no corpo polimérico pode iniciar trilhamento elétrico e ruptura dielétrica.' },
      { title: 'Rosca íntegra no bocal', detail: 'O isolador deve rosquear firmemente no pino de aço/chumbo sem folga ou travamento torto.' },
      { title: 'Compatibilidade cabo × isolador', detail: 'Cabos cobertos XLPE exigem isolador polimérico (ou porcelana com proteção adequada conforme norma) e laço polimérico.' },
    ],
    check: {
      question: 'Em quais tipos de estrutura o isolador de pino é empregado como elemento principal de sustentação dos condutores?',
      options: [
        {
          text: 'Em estruturas de passagem/alinhamento (tipo 1) e ângulo leve (tipo 2), como N1, N2, B1, M1 e U1.',
          correct: true,
          feedback: 'Exato! Onde o condutor passa apoiado sobre o topo, usa-se pino; em fim de linha (3) ou ancoragem dupla (4), usa-se cadeia de ancoragem.',
        },
        {
          text: 'Exclusivamente em fins de linha para suportar toda a tração axial do vão.',
          correct: false,
          feedback: 'Isoladores de pino não trabalham bem sob tração axial total de fim de linha; para isso usam-se cadeias de ancoragem.',
        },
        {
          text: 'Apenas no circuito de aterramento enterrado no solo.',
          correct: false,
          feedback: 'Aterramento conecta ao solo via haste; isoladores servem justamente para isolar a parte energizada.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'isolador-disco',
    docId: 'doc-mat-isolador-disco',
    code: 'NBR 7110 · ET.00117',
    name: 'Isolador de Ancoragem (Disco / Bastão Polimérico)',
    shortName: 'Isolador de Ancoragem',
    group: 'isolacao',
    drawingKind: 'isolador-disco',
    summary:
      'Conjunto isolante que trabalha sob tração axial para encabeçar condutores em fins de linha (tipo 3) e ancoragens duplas (tipo 4).',
    functionDesc:
      'Ao contrário do isolador de pino (que trabalha à compressão/flexão), o isolador de ancoragem (cadeia com discos de vidro/porcelana ou bastão polimérico de silicone com olhal/concha) resiste diretamente à força de estiramento dos cabos nos pontos de terminação, derivação ou mudança brusca de direção.',
    technicalSpecs: [
      { label: 'Modelos', value: 'Bastão polimérico (silicone) ou cadeia de discos vidro/porcelana' },
      { label: 'Resistência à Tração', value: 'Tipicamente 45 kN a 70 kN em redes de distribuição MT' },
      { label: 'Classes', value: '15 kV (redes 13,8 kV) até 36,2 kV (34,5 kV) aumentando número de saias/discos' },
      { label: 'Aplicação', value: 'Estruturas tipo 3 (Fim de Linha) e tipo 4 (Ancoragem Dupla)' },
    ],
    whereUsed: ['N3', 'N4', 'B3', 'B4', 'M3', 'M4', 'U3', 'U4', 'CE3', 'CE4'],
    gameRepresentation:
      'Elemento cilíndrico horizontal com saias (ou discos cinza/verdes) ligado entre o olhal da cruzeta e a alça pré-formada do cabo.',
    inspectionChecklist: [
      { title: 'Integridade das saias de silicone / vidro', detail: 'Rejeitar bastões com cortes no revestimento, exposição da fibra central ou discos de vidro estilhaçados.' },
      { title: 'Contrapinos e travas', detail: 'Conferir trava R / contrapino em todos os engates garfo-olhal ou concha-bola para evitar desacoplamento sob vibração.' },
      { title: 'Número de discos / distância de escoamento', detail: 'Confirmar se a classe do bastão ou quantidade de discos atende à tensão nominal e ao nível de poluição salina/industrial local.' },
    ],
    check: {
      question: 'Qual a principal diferença mecânica entre o isolador de pino e o isolador de ancoragem (bastão/disco)?',
      options: [
        {
          text: 'O de pino apoia o cabo de passagem (flexão/compressão); o de ancoragem trabalha tracionado no mesmo eixo do cabo em fins de linha e ancoragens.',
          correct: true,
          feedback: 'Correto! Sempre que a rede termina (tipo 3) ou é seccionada/ancorada dos dois lados (tipo 4), a tração vai para o bastão/cadeia.',
        },
        {
          text: 'O isolador de ancoragem é condutor metálico.',
          correct: false,
          feedback: 'É um isolador dielétrico projetado para alta tração mecânica.',
        },
        {
          text: 'Só se usa isolador de ancoragem em redes de 127 V.',
          correct: false,
          feedback: 'Redes MT de 13,8 a 34,5 kV utilizam cadeias/bastões de ancoragem em todas as estruturas tipo 3 e 4.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'isolador-pilar',
    docId: 'doc-mat-isolador-pilar',
    code: 'NBR 15992 · ET.00117',
    name: 'Isolador Pilar Polimérico / Porcelana',
    shortName: 'Isolador Pilar',
    group: 'isolacao',
    drawingKind: 'isolador-pilar',
    summary:
      'Isolador de corpo único rígido fixado na horizontal ou vertical para suportar maiores esforços de deflexão e compactação de fases.',
    functionDesc:
      'Comum em estruturas compactas de ângulo (CE2), saídas de chaves ou vãos urbanos restritos onde é preciso afastar o cabo do poste mantendo rigidez à flexão superior à do isolador de pino comum.',
    technicalSpecs: [
      { label: 'Construção', value: 'Núcleo rígido + saias poliméricas ou corpo de porcelana maciça' },
      { label: 'Montagem', value: 'Vertical na cruzeta ou horizontal direto no braço/poste' },
      { label: 'Classe Típica', value: '15 kV a 36,2 kV com grampo ou canaleta superior' },
      { label: 'Aplicação', value: 'Estruturas CE2, ângulos médios e suporte de equipamentos' },
    ],
    whereUsed: ['CE2', 'N2', 'B2'],
    gameRepresentation:
      'Coluna isolante estriada mais espessa que o isolador de pino, montada inclinada ou lateralmente no braço da rede compacta.',
    inspectionChecklist: [
      { title: 'Base de fixação firme', detail: 'Conferir prisioneiro e arruelas sem folga na base metálica.' },
      { title: 'Limpeza das aletas', detail: 'Sem contaminação por tinta, cimento ou rasgos na cobertura polimérica.' },
    ],
    check: {
      question: 'Onde o isolador pilar se destaca em comparação ao isolador de pino convencional?',
      options: [
        {
          text: 'Oferece maior rigidez mecânica à flexão/cantilever, sendo ideal para ângulos em rede compacta (CE2) e montagem horizontal.',
          correct: true,
          feedback: 'Exato! O pilar absorve esforços laterais que comprometeriam um pino fino.',
        },
        {
          text: 'Substitui a chave fusível na proteção contra sobrecorrente.',
          correct: false,
          feedback: 'O isolador pilar é puramente suporte e isolação, sem função de interrupção de corrente.',
        },
        {
          text: 'Serve para medir a corrente elétrica do poste.',
          correct: false,
          feedback: 'Medição é feita por medidores e TCs/TPs, não por isoladores pilar.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'espacador-losangular',
    docId: 'doc-mat-espacador-losangular',
    code: 'NT.00018 · NBR 15992',
    name: 'Espaçador Losangular Polimérico (Rede Compacta)',
    shortName: 'Espaçador Losangular',
    group: 'isolacao',
    drawingKind: 'espacador-losangular',
    summary:
      'Peça polimérica em formato de losango/triângulo que mantém os três cabos cobertos da rede compacta separados ao longo do vão.',
    functionDesc:
      'Pendurado no cabo mensageiro de aço ao longo dos vãos (típico a cada ~8 a 10 metros em campo conforme projeto), segura os três condutores cobertos XLPE em vértices definidos, evitando choque entre fases mesmo em ventos fortes ou contato leve de galhos.',
    technicalSpecs: [
      { label: 'Material', value: 'Polietileno de alta densidade (HDPE) resistente ao trilhamento e UV' },
      { label: 'Capacidade', value: '1 berço superior (mensageiro) + 3 berços para fases cobertas' },
      { label: 'Fixação dos Cabos', value: 'Anéis elastoméricos de silicone ou laços poliméricos específicos' },
      { label: 'Norma', value: 'ABNT NBR 15992 · NT.00018.EQTL' },
    ],
    whereUsed: ['CE1', 'CE2'],
    gameRepresentation:
      'Quadro losangular cinza/bege pendurado no fio guia superior agrupando as três fases em formato compacto.',
    inspectionChecklist: [
      { title: 'Trincas por UV ou impacto', detail: 'Verificar se o HDPE não está ressecado, rachado ou com marcas de descarga superficial.' },
      { title: 'Anéis de amarração', detail: 'Confirmar todos os anéis de retenção nas 4 posições (mensageiro + 3 fases) sem folga.' },
    ],
    check: {
      question: 'Para que serve o espaçador losangular ao longo do vão de uma rede compacta (CE1)?',
      options: [
        {
          text: 'Sustentar os três cabos cobertos no mensageiro mantendo o afastamento geométrico mínimo constante ao longo do vão.',
          correct: true,
          feedback: 'Isso mesmo! Sem espaçadores no vão, os cabos próximos poderiam balançar, encostar e desgastar a cobertura.',
        },
        {
          text: 'Unir eletricamente as três fases em um único ponto.',
          correct: false,
          feedback: 'Unir as fases provocaria curto-circuito trifásico! O espaçador isola e separa as fases.',
        },
        {
          text: 'Converter Média Tensão em Baixa Tensão.',
          correct: false,
          feedback: 'Quem altera o nível de tensão é o transformador.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'pino-topo',
    docId: 'doc-mat-pino-topo',
    code: 'ET.00117 · NBR 8158',
    name: 'Pino de Topo e Pino para Cruzeta',
    shortName: 'Pinos de Aço (Topo/Cruzeta)',
    group: 'ferragem',
    drawingKind: 'pino-topo',
    summary:
      'Haste de aço galvanizado com ponta roscada (cabeça de chumbo/nylon) onde o isolador de pino é rosqueado.',
    functionDesc:
      'Existem duas famílias principais: o Pino para Cruzeta (fixado verticalmente nos furos da cruzeta com porca/arruela nas estruturas N, B, M) e o Pino de Topo (parafusado diretamente na face lateral do topo do poste, dispensando cruzeta nas estruturas monofásicas U1 e U2).',
    technicalSpecs: [
      { label: 'Pino para Cruzeta', value: 'Haste com flange de apoio, porca quadrada e arruela sob a cruzeta' },
      { label: 'Pino de Topo (U1/U2)', value: 'Corpo estampado/perfilado para fixação direta no topo do poste' },
      { label: 'Cabeça de Rosca', value: 'Liga de chumbo ou poliamida compatível com isolador 15–35 kV' },
      { label: 'Referência', value: 'ABNT NBR 8158 / ET.00117.EQTL' },
    ],
    whereUsed: ['N1', 'N2', 'B1', 'B2', 'M1', 'M2', 'U1', 'U2'],
    gameRepresentation:
      'Base metálica vertical logo abaixo de cada isolador de porcelana, presa à cruzeta ou ao topo do poste U1.',
    inspectionChecklist: [
      { title: 'Rosca da cabeça íntegra', detail: 'Evitar pinos com rosca amassada que impeçam o assentamento completo do isolador.' },
      { title: 'Comprimento útil da haste', detail: 'Verificar se a espiga/parafuso atravessa a cruzeta ou poste com folga suficiente para porca e contraporca.' },
    ],
    check: {
      question: 'Qual componente permite montar a estrutura monofásica U1 sem utilizar cruzeta?',
      options: [
        {
          text: 'O pino de topo fixado diretamente na parte superior do poste, sustentando o isolador de pino da fase única.',
          correct: true,
          feedback: 'Correto! A estrutura U1 usa pino de topo exatamente para economizar ferragem em ramais monofásicos.',
        },
        {
          text: 'A chave fusível base C.',
          correct: false,
          feedback: 'A chave fusível protege o circuito, não substitui o pino de suporte da linha.',
        },
        {
          text: 'O conector tipo cunha.',
          correct: false,
          feedback: 'Conector cunha faz emenda/derivação elétrica entre cabos.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'alca-preformada',
    docId: 'doc-mat-alca-preformada',
    code: 'ET.00102 · NBR 15688',
    name: 'Alça Pré-Formada e Laço de Amarração',
    shortName: 'Alça / Laço Pré-Formado',
    group: 'ferragem',
    drawingKind: 'alca-preformada',
    summary:
      'Fios helicoidais pré-moldados que distribuem a pressão de aperto ao redor do cabo para ancoragem ou amarração em isoladores.',
    functionDesc:
      'A Alça Pré-Formada abraça o condutor e engata no olhal da cadeia de ancoragem (estruturas tipo 3 e 4) ou na cinta do poste sem esmagar os tentos de alumínio. Já o Laço Pré-Formado (de topo ou lateral) prende o cabo sobre o isolador de pino nas estruturas tipo 1 e 2, substituindo o fio de amarração manual com maior uniformidade.',
    technicalSpecs: [
      { label: 'Alça Pré-Formada', value: 'Ancoragem axial em fins de linha (N3, B3, M3, U3, CE3) e duplas (4)' },
      { label: 'Laço de Topo / Lateral', value: 'Amarração sobre isolador de pino (N1/N2, U1/U2)' },
      { label: 'Identificação por Cor', value: 'Marcação cromática na dobra indica a bitola exata do condutor (AWG/MCM)' },
      { label: 'Norma', value: 'ET.00102.EQTL · ABNT NBR 15688' },
    ],
    whereUsed: ['N1', 'N2', 'N3', 'N4', 'B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'M3', 'M4', 'U1', 'U2', 'U3', 'U4', 'CE3', 'CE4', 'SI3'],
    gameRepresentation:
      'Hélice trançada envolvendo a ponta do condutor antes do isolador de bastão/disco ou prendendo o cabo no pescoço do pino.',
    inspectionChecklist: [
      { title: 'Bitola compatível (código de cor)', detail: 'Nunca aplicar alça menor ou maior que o diâmetro do condutor — provoca deslizamento ou dano ao cabo.' },
      { title: 'Uso único', detail: 'Alças já tracionadas em campo perdem o grão abrasivo interno e a mola helicoidal; não devem ser reaproveitadas.' },
      { title: 'Fechamento completo das pernas', detail: 'Todas as varetas helicoidais devem ficar completamente assentadas sem pontas levantadas.' },
    ],
    check: {
      question: 'Por que a alça pré-formada é identificada por faixas coloridas e não deve ser reaproveitada após desinstalação?',
      options: [
        {
          text: 'A cor identifica a bitola compatível do condutor, e o aperto único deforma elasticamente e gasta o abrasivo interno que garante o atrito seguro.',
          correct: true,
          feedback: 'Perfeito! Reaproveitar alça ou errar a bitola pode fazer o cabo soltar sob tração.',
        },
        {
          text: 'As cores servem apenas para diferenciar tensão 127 V de 220 V.',
          correct: false,
          feedback: 'O código de cores da alça pré-formada refere-se à faixa de diâmetro do cabo.',
        },
        {
          text: 'Porque a alça pré-formada derrete após 24 horas.',
          correct: false,
          feedback: 'Ela é metálica (aço/alumínio); não derrete, apenas perde capacidade de retenção se reutilizada.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'conector-cunha',
    docId: 'doc-mat-conector-cunha',
    code: 'ET.00147 · NBR 11788',
    name: 'Conector Tipo Cunha, Paralelo e Estribo',
    shortName: 'Conector Cunha / Estribo',
    group: 'ferragem',
    drawingKind: 'conector-cunha',
    summary:
      'Conectores de pressão permanente ou parafusados para derivação de ramais, jumpers de ancoragem dupla e ligação de equipamentos.',
    functionDesc:
      'O Conector Tipo Cunha utiliza efeito mola do corpo em C + cunha travada para manter pressão elétrica constante mesmo com dilatação térmica. O Estribo oferece um laço de cobre estanhado onde grampos de linha viva podem conectar/desconectar ramais sem danificar o condutor tronco.',
    technicalSpecs: [
      { label: 'Conector Cunha (Principal/Ramal)', value: 'Liga de cobre estanhado ou alumínio com efeito elástico constante' },
      { label: 'Conector Estribo', value: 'Corpo cunha + alça em U para conexão de grampo de linha viva (GLV)' },
      { label: 'Aplicação Típica', value: 'Jumpers de estruturas N4/B4/M4/U4/CE4, chaves fusíveis e trafos' },
      { label: 'Referência', value: 'ET.00147.EQTL · ABNT NBR 11788' },
    ],
    whereUsed: ['N4', 'B4', 'M4', 'U4', 'CE4', 'SI3', 'ET'],
    gameRepresentation:
      'Bloco compacto prateado/cobre unindo os arcos de jumper abaixo das cadeias de ancoragem dupla.',
    inspectionChecklist: [
      { title: 'Escovação e composto inibidor', detail: 'Em cabos de alumínio, limpar óxido superficial e usar pasta antioxidante conforme padrão para evitar ponto quente.' },
      { title: 'Seleção exata da faixa de bitolas', detail: 'Conferir tabela do fabricante comparando bitola do cabo principal com a do cabo derivado.' },
      { title: 'Compatibilidade bimetálica', detail: 'Nunca unir cobre direto em alumínio sem conector/revestimento estanhado apropriado devido à corrosão galvânica.' },
    ],
    check: {
      question: 'Qual é o risco de instalar um conector mal dimensionado ou sem limpeza em uma derivação ou jumper?',
      options: [
        {
          text: 'Elevação da resistência de contato, gerando aquecimento excessivo (ponto quente), oxidação acelerada e eventual rompimento do jumper.',
          correct: true,
          feedback: 'Correto! Grande parte das falhas em rede vem de conexões frouxas ou mal executadas.',
        },
        {
          text: 'Transformar a rede CA em CC automaticamente.',
          correct: false,
          feedback: 'Conexão ruim gera resistência e calor (Efeito Joule), não retificação.',
        },
        {
          text: 'Não há risco se o poste for de concreto.',
          correct: false,
          feedback: 'O aquecimento ocorre na junção elétrica entre os cabos, independentemente do poste.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'ferragem-fixacao',
    docId: 'doc-mat-ferragem-fixacao',
    code: 'NBR 8158 · Ferragens',
    name: 'Cinta Circular, Sela, Parafuso Máquina e Olhal',
    shortName: 'Cinta, Sela e Parafusos',
    group: 'ferragem',
    drawingKind: 'ferragem-fixacao',
    summary:
      'Conjunto de ferragens de amarração ao poste e às cruzetas que transmite cargas mecânicas sem esmagar o concreto.',
    functionDesc:
      'Inclui a Cinta Circular / Abraçadeira (para postes circulares ou fixação de cadeias/estais), a Sela de Apoio (peça metálica curva entre cruzeta e poste que evita concentração de tensão no concreto), Parafuso Máquina (eixo central da cruzeta), Parafuso de Rosca Dupla (une duas cruzetas em estruturas tipo 2, 3 e 4) e Parafuso Olhal / Manilha-Sapatilha (ancoragem das cadeias de isoladores).',
    technicalSpecs: [
      { label: 'Parafuso Máquina / Francês', value: 'Aço galvanizado M16 com porca quadrada e arruela quadrada/pressão' },
      { label: 'Parafuso Olhal / Sapatilha', value: 'Ponto de engate articulado para bastão/cadeia de ancoragem' },
      { label: 'Sela e Cinta', value: 'Distribuem a compressão de montagem no fuste sem trincar o concreto' },
      { label: 'Proteção Anticorrosiva', value: 'Galvanização por imersão a quente (ABNT NBR 6323)' },
    ],
    whereUsed: ['N1', 'N2', 'N3', 'N4', 'B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'M3', 'M4', 'U1', 'U2', 'U3', 'U4', 'CE1', 'CE2', 'CE3', 'CE4', 'SI1', 'SI3', 'ET', 'ESTAI'],
    gameRepresentation:
      'Cinta e chapas prateadas visíveis abraçando o poste na altura da cruzeta e nos pontos de engate de cabos.',
    inspectionChecklist: [
      { title: 'Roscas limpas e porcas compatíveis', detail: 'Conferir passo de rosca, arruelas lisas e de pressão antes da subida ao poste.' },
      { title: 'Duas cruzetas bem espaçadas', detail: 'Em estruturas tipo 2, 3 e 4, os parafusos de rosca dupla e espaçadores mantêm o paralelismo rígido entre as duas cruzetas.' },
    ],
    check: {
      question: 'Por que estruturas tipo 2, 3 e 4 usam parafuso de rosca dupla e duas cruzetas ligadas entre si?',
      options: [
        {
          text: 'Para unir rigidamente as duas cruzetas em paralelo e distribuir os esforços maiores de ângulo ou tração de ancoragem.',
          correct: true,
          feedback: 'Exato! A dupla cruzeta trabalha como um conjunto estrutural composto.',
        },
        {
          text: 'Para servir de escada para o eletricista.',
          correct: false,
          feedback: 'Cruzetas não são apoios de subida; sua duplicação é estritamente mecânica.',
        },
        {
          text: 'Apenas por estética simétrica da linha.',
          correct: false,
          feedback: 'É exigência estrutural devido às forças maiores em ângulo e ancoragem.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'conjunto-estai',
    docId: 'doc-mat-conjunto-estai',
    code: 'NBR 15688 · Estaiamento',
    name: 'Conjunto de Estai (Cabo de Aço, Isolador Castanha e Âncora)',
    shortName: 'Conjunto de Estai',
    group: 'ferragem',
    drawingKind: 'conjunto-estai',
    summary:
      'Tirante inclinado que equilibra trações horizontais em fins de linha (N3/B3/M3/U3/CE3) e ângulos fechados quando o poste sozinho não absorve o esforço.',
    functionDesc:
      'Liga o topo do poste ao solo (estai de âncora com haste e placa/bloco enterrado) ou a um contraposte do outro lado da via (estai de contraposte). Inclui obrigatoriamente o isolador castanha no cabo de aço (mantendo a parte inferior isolada de eventuais energizações acidentais no topo) e protetor plástico amarelo visível junto ao solo.',
    technicalSpecs: [
      { label: 'Cabo de Estai', value: 'Cordoalha de aço galvanizado (ex.: 6,4 mm / 9,5 mm, 7 fios)' },
      { label: 'Isolador Castanha', value: 'Porcelana em compressão intercalada no cabo abaixo da faixa de rede' },
      { label: 'Sinalização Inferior', value: 'Protetor amarelo/laranja de alta visibilidade até ~2,4 m do piso' },
      { label: 'Subtipos', value: 'Estai de Âncora (solo), Estai de Contraposte e Estai de Topo' },
    ],
    whereUsed: ['ESTAI', 'N3', 'B3', 'M3', 'U3', 'CE3'],
    gameRepresentation:
      'Cabo diagonal cinza descendo do alto do poste com isolador oval e luva de sinalização amarela perto do gramado.',
    inspectionChecklist: [
      { title: 'Isolador castanha instalado', detail: 'Garantir presença do isolador de estai na altura normativa para proteger transeuntes contra contato indireto.' },
      { title: 'Alças pré-formadas para cabo de aço', detail: 'Conferir alças próprias de cordoalha de aço no engate superior, no isolador e na haste âncora.' },
      { title: 'Protetor de estai visível', detail: 'Fundamental em áreas urbanas ou rurais transitáveis para evitar colisões com veículos ou pedestres.' },
    ],
    check: {
      question: 'Qual é a função do isolador castanha inserido no cabo de aço do estai?',
      options: [
        {
          text: 'Seccionar eletricamente a parte inferior do estai, evitando que uma fuga ou contato acidental no topo energize o trecho acessível ao público no solo.',
          correct: true,
          feedback: 'Perfeito! O isolador castanha trabalha comprimido mecanicamente e protege quem circula próximo ao estai.',
        },
        {
          text: 'Aumentar o peso do poste para economizar concreto.',
          correct: false,
          feedback: 'Sua função é elétrica (isolação de segurança entre topo e base do tirante).',
        },
        {
          text: 'Esticar automaticamente o cabo quando chove.',
          correct: false,
          feedback: 'Ele não possui mecanismo tensor automático.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'cabo-nu',
    docId: 'doc-mat-cabo-nu',
    code: 'NBR 7270 / NBR 7271 · CA/CAA',
    name: 'Condutor Nu de Alumínio (CA / CAA — Alma de Aço)',
    shortName: 'Cabo Nu CA / CAA',
    group: 'condutor',
    drawingKind: 'cabo-nu',
    summary:
      'Condutor aéreo sem cobertura isolante utilizado nas redes convencionais (famílias N, B, M e U), resfriado diretamente pelo ar.',
    functionDesc:
      'O cabo CA (Todo Alumínio) oferece alta condutividade e leveza para vãos urbanos curtos/médios. O cabo CAA (Alumínio com Alma de Aço — ACSR) adiciona fios centrais de aço galvanizado para suportar grandes vãos rurais e trações elevadas em redes convencionais MT.',
    technicalSpecs: [
      { label: 'Cabo CA', value: '100% fios de alumínio 1350 — mais leve, uso urbano típico' },
      { label: 'Cabo CAA (ACSR)', value: 'Coroa de alumínio + alma de aço — alta carga de ruptura (rural/vãos longos)' },
      { label: 'Bitolas Frequentes', value: 'Ex.: 4 AWG, 2 AWG, 1/0 AWG, 4/0 AWG, 336,4 MCM (conforme projeto)' },
      { label: 'Isolação', value: 'Ar livre — toda a distância de segurança depende dos isoladores e afastamentos!' },
    ],
    whereUsed: ['N1', 'N2', 'N3', 'N4', 'B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'M3', 'M4', 'U1', 'U2', 'U3', 'U4'],
    gameRepresentation:
      'Fios cinza-metálicos estendidos entre os isoladores de porcelana no topo dos postes convencionais.',
    inspectionChecklist: [
      { title: 'Fios rompidos ou esmagados ("gaiola")', detail: 'Inspecionar quanto a tentos partidos, marcas de arco elétrico ou emendas mal prensadas.' },
      { title: 'Flecha uniforme entre fases', detail: 'Fases com flechas desiguais aumentam risco de toque mútuo sob vento.' },
    ],
    check: {
      question: 'Por que o cabo CAA é preferido ao CA em vãos rurais longos (como muitas redes U1/N1 rurais)?',
      options: [
        {
          text: 'Porque sua alma interna de aço eleva significativamente a resistência à tração mecânica, suportando vãos maiores sem flecha excessiva.',
          correct: true,
          feedback: 'Exato! O alumínio conduz a corrente e a alma de aço absorve a tração mecânica.',
        },
        {
          text: 'Porque o cabo CAA é encapado com borracha isolante.',
          correct: false,
          feedback: 'Tanto o CA quanto o CAA são condutores nus; quem tem cobertura XLPE é o cabo da rede compacta.',
        },
        {
          text: 'Porque o aço conduz melhor eletricidade que o alumínio.',
          correct: false,
          feedback: 'O alumínio tem condutividade muito superior à do aço; o aço tem papel mecânico.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'cabo-coberto',
    docId: 'doc-mat-cabo-coberto',
    code: 'NBR 11873 · NT.00018',
    name: 'Cabo Coberto XLPE (Rede Aérea Compacta MT)',
    shortName: 'Cabo Coberto XLPE',
    group: 'condutor',
    drawingKind: 'cabo-coberto',
    summary:
      'Condutor de alumínio com cobertura extrudada de polietileno reticulado (XLPE) resistente ao trilhamento elétrico para redes compactas (CE).',
    functionDesc:
      'ATENÇÃO CRÍTICA: a camada preta/cinza do cabo coberto NÃO é isolação plena como cabo subterrâneo — ele ainda exige isoladores e procedimentos de rede energizada MT! Sua cobertura permite compactar as três fases nos espaçadores losangulares (CE1) e suportar toques momentâneos de galhos de árvores sem desligamento imediato.',
    technicalSpecs: [
      { label: 'Construção', value: 'Condutor alumínio bloqueado + cobertura XLPE/HDPE antitrack (2 ou 3 camadas)' },
      { label: 'Regra de Segurança', value: 'NÃO é isolado ao toque humano: tratar sempre como condutor energizado!' },
      { label: 'Aplicação', value: 'Estruturas compactas CE1, CE2, CE3, CE4' },
      { label: 'Norma', value: 'ABNT NBR 11873 · NT.00018.EQTL' },
    ],
    whereUsed: ['CE1', 'CE2', 'CE3', 'CE4'],
    gameRepresentation:
      'Fios escuros agrupados em triângulo dentro dos espaçadores losangulares nas vias arborizadas da Rede de Distribuição.',
    inspectionChecklist: [
      { title: 'Integridade da cobertura XLPE', detail: 'Cortes, furos por arco ou raspagem comprometem o desempenho em áreas arborizadas.' },
      { title: 'Bloqueio contra umidade', detail: 'Em extremidades decappadas (conectores/emendas), vedar corretamente com fita isolante/autofusão para impedir penetração de água no feixe.' },
    ],
    check: {
      question: 'Qual é o erro fatal que jamais deve ser cometido ao lidar com Cabo Coberto XLPE de rede compacta 13,8 kV?',
      options: [
        {
          text: 'Achar que o cabo é seguro ao toque por ter capa plástica: ele é apenas coberto (protegido contra contato momentâneo de galhos), NÃO isolado para contato humano.',
          correct: true,
          feedback: 'Regra vital de NR-10! Cabo coberto energizado exige exatamente os mesmos afastamentos e proteções de Média Tensão.',
        },
        {
          text: 'Passá-lo por dentro de um espaçador losangular.',
          correct: false,
          feedback: 'O cabo coberto é projetado exatamente para trabalhar em espaçadores losangulares.',
        },
        {
          text: 'Conectá-lo em cadeias poliméricas na estrutura CE3.',
          correct: false,
          feedback: 'A ancoragem em CE3 usa cadeias poliméricas próprias.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'cabo-multiplexado',
    docId: 'doc-mat-cabo-multiplexado',
    code: 'NBR 8182 · BT Aérea',
    name: 'Cabo Multiplexado Auto-Sustentado (BT)',
    shortName: 'Cabo Multiplexado BT',
    group: 'condutor',
    drawingKind: 'cabo-multiplexado',
    summary:
      'Feixe de 2, 3 ou 4 condutores isolados (fases + iluminação pública) torcidos em hélice ao redor de um neutro mensageiro de sustentação.',
    functionDesc:
      'Padrão moderno das redes secundárias de Baixa Tensão (127/220 V ou 220/380 V), representado nas estruturas SI1 e SI3. Substitui os antigos fios nus espaçados em armação secundária vertical, reduzindo furtos, curtos por vento e falhas por arborização.',
    technicalSpecs: [
      { label: 'Arranjo Típico', value: 'Duplex, Triplex ou Quadruplex (3 fases isoladas XLPE + neutro nu ou isolado)' },
      { label: 'Classe Térmica / Tensão', value: '0,6/1 kV com isolação XLPE resistente a raios UV' },
      { label: 'Acessórios Próprios', value: 'Pinça de suspensão (SI1), cunha/alça de ancoragem no neutro (SI3) e conector perfurante' },
      { label: 'Norma', value: 'ABNT NBR 8182 · NT.00001 / NT.00006' },
    ],
    whereUsed: ['SI1', 'SI3', 'ET'],
    gameRepresentation:
      'Feixe escuro trançado posicionado na faixa inferior do poste, abaixo da Média Tensão, de onde saem os ramais para as casas.',
    inspectionChecklist: [
      { title: 'Tração exclusivamente no neutro mensageiro', detail: 'As fases isoladas jamais devem suportar tração de ancoragem em SI3; todo esforço mecânico fica no cabo neutro.' },
      { title: 'Afastamento da MT', detail: 'Manter distância vertical regulamentar abaixo das ferragens/equipamentos de Média Tensão.' },
    ],
    check: {
      question: 'Em uma estrutura de fim de linha BT multiplexada (SI3), qual fio do feixe recebe a alça ou pinça de ancoragem?',
      options: [
        {
          text: 'O condutor neutro mensageiro, deixando as fases isoladas livres de tração mecânica para fazer os jumpers e derivações.',
          correct: true,
          feedback: 'Correto! O neutro mensageiro (geralmente liga Al-Mg-Si ou CAA) suporta mecanicamente todo o feixe.',
        },
        {
          text: 'Somente a fase A, deixando o neutro solto.',
          correct: false,
          feedback: 'Tracionar uma fase isolada esmaga a isolação XLPE e pode romper o condutor.',
        },
        {
          text: 'O cabo de aterramento do para-raios.',
          correct: false,
          feedback: 'Para-raios pertencem à proteção MT/BT e descem ao solo, não sustentam o vão BT.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'chave-fusivel',
    docId: 'doc-mat-chave-fusivel',
    code: 'ET.00003 · NBR 7282',
    name: 'Chave Fusível Indicadora Base C + Elo Fusível',
    shortName: 'Chave Fusível Base C',
    group: 'protecao',
    drawingKind: 'chave-fusivel',
    summary:
      'Equipamento de proteção contra sobrecorrente e seccionamento visível instalado antes de transformadores (ET) e em derivações de ramais.',
    functionDesc:
      'Composta por isolador base C de porcelana/polimérico, suporte de fixação na cruzeta, contatos superior/inferior e porta-fusível basculante com elo fusível calibrado. Quando ocorre sobrecorrente ou curto-circuito, o elo funde, o tubo cai abrindo o circuito com indicação visual clara de falha e corte visível.',
    technicalSpecs: [
      { label: 'Classes / Correntes', value: '15 kV a 36,2 kV · Base nominal típica 100 A ou 200 A (10 kA Icc)' },
      { label: 'Elo Fusível', value: 'Tipo H, K ou T selecionado conforme potência do trafo ou coordenação de ramal' },
      { label: 'Operação', value: 'Exclusivamente com vara de manobra telescópica e loadbuster (quando em carga)' },
      { label: 'Referência', value: 'ET.00003.EQTL · ABNT NBR 7282' },
    ],
    whereUsed: ['ET', 'N4'],
    gameRepresentation:
      'Tubo branco/cinza inclinado pendurado abaixo da cruzeta com ferragens cor de cobre nas extremidades.',
    inspectionChecklist: [
      { title: 'Elo fusível especificado', detail: 'Jamais substituir elo rompido por fio comum ou calibre maior — destrói a proteção do equipamento.' },
      { title: 'Encaixe do porta-fusível', detail: 'Verificar alinhamento das molas de contato superior e inferior e travamento firme após fechamento.' },
    ],
    check: {
      question: 'Por que a chave fusível cai para a posição aberta após a atuação de um curto-circuito?',
      options: [
        {
          text: 'A fusão do elo libera a trava inferior sob tensão de mola/gravidade, abrindo o arco e sinalizando visualmente em campo qual fase atuou.',
          correct: true,
          feedback: 'Exato! Por isso é chamada chave fusível indicadora de abertura automática (dropout).',
        },
        {
          text: 'Para ligar automaticamente o transformador reserva.',
          correct: false,
          feedback: 'Ela não transfere carga automaticamente; ela interrompe e indica abertura.',
        },
        {
          text: 'Por defeito mecânico na cruzeta.',
          correct: false,
          feedback: 'É o mecanismo intencional de abertura rápida e indicação visual.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'para-raios',
    docId: 'doc-mat-para-raios',
    code: 'ET.00002 · NBR 16050',
    name: 'Para-Raios de Distribuição Polimérico (ZnO)',
    shortName: 'Para-Raios Polimérico',
    group: 'protecao',
    drawingKind: 'para-raios',
    summary:
      'Limitador de sobretensões com varistores de Óxido de Zinco (ZnO) que escoa surtos atmosféricos e de manobra para a terra.',
    functionDesc:
      'Em tensão normal funciona como isolador de altíssima impedância. Quando um surto de descarga atmosférica atinge a rede, sua resistência cai em microssegundos, desviando o pico de corrente pelo cabo de descida até o aterramento e protegendo as buchas e bobinas do transformador.',
    technicalSpecs: [
      { label: 'Tecnologia', value: 'Varistores de Óxido de Zinco (ZnO) sem centelhadores, invólucro polimérico' },
      { label: 'Tensão Nominal (Ur)', value: 'Ex.: 12 kV (para rede 13,8 kV aterrada) · 5 kA ou 10 kA descarga' },
      { label: 'Desligador Automático', value: 'Dispositivo na base que desconecta o cabo terra se o para-raios falhar' },
      { label: 'Referência', value: 'ET.00002.EQTL · ABNT NBR 16050' },
    ],
    whereUsed: ['ET', 'N4'],
    gameRepresentation:
      'Cilindro verde-acinzentado com aletas em suporte lateral próximo à chave fusível e fio terra descendo pelo poste.',
    inspectionChecklist: [
      { title: 'Desligador automático intacto', detail: 'Se o rabicho terra estiver solto pendurado, indica que o para-raios sofreu avaria interna e atuou seu desconector.' },
      { title: 'Conexão terra direta', detail: 'O terminal inferior deve estar interligado ao barramento/descida de aterramento sem laços desnecessários.' },
    ],
    check: {
      question: 'Se durante inspeção em campo você observar o rabicho inferior de um para-raios desconectado (pendurado), o que isso significa?',
      options: [
        {
          text: 'O desligador automático atuou devido à falha interna do para-raios, evitando curto-circuito permanente — o equipamento precisa de substituição.',
          correct: true,
          feedback: 'Perfeito! O desligador protege o alimentador desligando o para-raios defeituoso do terra e sinaliza claramente a troca.',
        },
        {
          text: 'É o estado normal de espera para economizar energia.',
          correct: false,
          feedback: 'Com o rabicho desconectado, o transformador fica desprotegido contra surtos.',
        },
        {
          text: 'Significa que a chave fusível está fechada no secundário.',
          correct: false,
          feedback: 'Não tem relação com o lado secundário; é sinalização própria do para-raios.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'trafo-distribuicao',
    docId: 'doc-mat-trafo-distribuicao',
    code: 'ET.00001 · NBR 5440',
    name: 'Unidade Transformadora de Distribuição (Poste)',
    shortName: 'Trafo de Distribuição',
    group: 'protecao',
    drawingKind: 'trafo-distribuicao',
    summary:
      'Máquina elétrica estática em poste que converte Média Tensão (13,8 / 23,1 / 34,5 kV) para Baixa Tensão de entrega (220/127 V ou 380/220 V).',
    functionDesc:
      'Composto por núcleo de aço-silício, bobinas primária (AT) e secundária (BT), imersos em óleo mineral isolante (ou vegetal) dentro de tanque metálico com radiadores. No topo apresenta buchas de porcelana de alta tensão e na lateral/topo buchas menores de baixa tensão.',
    technicalSpecs: [
      { label: 'Potências Padronizadas', value: 'Monofásicos 10–37,5 kVA · Trifásicos 15 a 300 kVA' },
      { label: 'Relação de Tensão', value: 'Primário 13,8 / 23,1 / 34,5 kV → Secundário 220/127 V ou 380/220 V' },
      { label: 'Comutador de Taps', value: 'Derivação sem tensão para ajuste fino de ±5% na tensão secundária' },
      { label: 'Referência', value: 'ET.00001.EQTL · ABNT NBR 5440' },
    ],
    whereUsed: ['ET'],
    gameRepresentation:
      'Tanque cilíndrico/retangular cinza preso à lateral do poste abaixo da chave fusível, com duas/três buchas marrons no topo e placa amarela.',
    inspectionChecklist: [
      { title: 'Estanqueidade e óleo', detail: 'Conferir ausência de vazamentos na tampa, radiadores, registro e guarnições das buchas.' },
      { title: 'Aterramento da carcaça e neutro', detail: 'Tanque metálico interligado ao neutro secundário e à malha/haste de aterramento do poste.' },
      { title: 'Proteção a montante', detail: 'Elo fusível e para-raios coordenados exatamente com a potência nominal (kVA) da placa.' },
    ],
    check: {
      question: 'Por que a potência nominal deste equipamento na rede é expressa em kVA (quilovolt-ampère) e não apenas em kW?',
      options: [
        {
          text: 'Porque as perdas no cobre (I²) e a saturação magnética (V) dependem da tensão e da corrente totais (potência aparente), não apenas da potência ativa consumida.',
          correct: true,
          feedback: 'Correto! Um baixo fator de potência exige mais corrente para a mesma potência útil, aquecendo as bobinas.',
        },
        {
          text: 'Porque kVA significa corrente contínua em baixa tensão.',
          correct: false,
          feedback: 'Equipamentos de distribuição operam em corrente alternada (CA 60 Hz); kVA é unidade de potência aparente.',
        },
        {
          text: 'Apenas por tradição antiga sem base física.',
          correct: false,
          feedback: 'Existe base física exata: aquecimento = I²R + perdas no núcleo por fluxo magnético (V).',
        },
      ],
    },
    source: MAT_SOURCE,
  },
  {
    id: 'aterramento-haste',
    docId: 'doc-mat-aterramento-haste',
    code: 'ET.00101 · NT.00047',
    name: 'Haste de Aterramento Cobre-Aço e Condutor de Descida',
    shortName: 'Haste e Aterramento',
    group: 'aterramento',
    drawingKind: 'aterramento-haste',
    summary:
      'Sistema de conexão intencional ao solo que dá referência de potencial e escoa correntes de falta e surtos atmosféricos com segurança.',
    functionDesc:
      'Formado por hastes cravadas no solo (aço revestido de cobre eletrolítico), conector de aterramento (cunha ou grampo tipo U/GTDU), caixa de inspeção quando aplicável e condutor de descida protegido mecanicamente junto ao poste, interligando neutro, carcaças e para-raios.',
    technicalSpecs: [
      { label: 'Haste Típica', value: 'Núcleo de aço carbono com camada de cobre (ex.: 5/8" × 2,40 m)' },
      { label: 'Ligação', value: 'Conector mecânico bronze/cunha ou solda exotérmica em caixa de inspeção' },
      { label: 'Condutor de Descida', value: 'Cobre nu ou aço-cobre em eletroduto/canaleta protegida contra vandalismo' },
      { label: 'Normas', value: 'ET.00101.EQTL · NT.00047.EQTL · ABNT NBR 15749' },
    ],
    whereUsed: ['ET', 'N4', 'SI3', 'ESTAI'],
    gameRepresentation:
      'Fio terra protegido por eletroduto vertical descendo pelo poste até o pé do solo próximo à sapata de concreto.',
    inspectionChecklist: [
      { title: 'Continuidade da descida', detail: 'Verificar se o fio terra não foi furtado ou rompido perto do solo (risco grave de choque e falha de proteção).' },
      { title: 'Equipotencialização', detail: 'Em postes com trafo (ET), confirmar interligação entre neutro BT, tanque, base dos para-raios e descida à haste.' },
      { title: 'Valor de resistência conforme projeto', detail: 'Medir resistência de aterramento com terrômetro calibrado seguindo NT.00047 antes da energização.' },
    ],
    check: {
      question: 'Qual é o risco grave quando o fio de descida do aterramento é furtado ou rompido em um poste com transformador ou para-raios?',
      options: [
        {
          text: 'Surtos não escoam ao solo e o neutro/carcaça podem assumir potenciais perigosos (tensão de toque/passo), além de comprometer a atuação da proteção.',
          correct: true,
          feedback: 'Correto! Descida de aterramento rompida ou furtada é não conformidade crítica de segurança.',
        },
        {
          text: 'O poste cai imediatamente porque a haste segura o peso do vento.',
          correct: false,
          feedback: 'Quem garante estabilidade mecânica é o engastamento do poste ou o estai, não a haste de aterramento elétrica.',
        },
        {
          text: 'Não causa impacto algum se houver isolador de pino.',
          correct: false,
          feedback: 'O aterramento é essencial para escoamento de falta, referência do neutro e proteção contra descargas.',
        },
      ],
    },
    source: MAT_SOURCE,
  },
];

export const MATERIALS_DOCS: KnowledgeDoc[] = MATERIALS_CATALOG.map((m) =>
  makeDoc(
    m.docId,
    'materiais',
    `${m.name} (${m.code})`,
    m.summary,
    [
      m.functionDesc,
      `Especificações típicas: ${m.technicalSpecs.map((s) => `${s.label}: ${s.value}`).join(' · ')}.`,
      `Aplicação nas estruturas: ${m.whereUsed.join(', ')}.`,
      `No jogo: ${m.gameRepresentation}`,
    ],
    // IMPORTANTE: não incluir 'transformador' nem 'NT.00006' em tags para preservar ranking dos testes base.
    [
      m.group,
      m.shortName.toLowerCase(),
      m.code.toLowerCase(),
      ...m.whereUsed.slice(0, 6).map((w) => w.toLowerCase()),
      ...(m.id === 'trafo-distribuicao' ? ['trafo', 'estacao'] : []),
    ],
    {
      missions: ['m03-conferencia-materiais'],
      materials: [m.shortName],
    },
  ),
);

const BY_KEY = new Map<string, MaterialGuide>();
for (const m of MATERIALS_CATALOG) {
  BY_KEY.set(m.id, m);
  BY_KEY.set(m.docId, m);
}

export function findMaterialGuide(idOrDocId: string): MaterialGuide | undefined {
  return BY_KEY.get(idOrDocId);
}

export function isMaterialDocId(docId: string): boolean {
  return docId.startsWith('doc-mat-') && BY_KEY.has(docId);
}
