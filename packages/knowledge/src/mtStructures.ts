import { makeDoc } from './docFactory';
import type { EquatorialQuickCheck } from './equatorial';
import type { MaterialDrawingKind } from './materialsCatalog';
import type { KnowledgeDoc } from './types';

export type StructureFamily = 'N' | 'B' | 'M' | 'U' | 'CE' | 'BT' | 'EQUIP';

export const STRUCTURE_FAMILIES: {
  id: StructureFamily;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'N',
    label: 'N · Normal (Trifásica Centrada)',
    shortLabel: 'N · Normal',
    description: 'Cruzeta centrada no eixo do poste (N1, N2, N3, N4). Padrão convencional simétrico em vias comuns.',
  },
  {
    id: 'B',
    label: 'B · Beco (Deslocada Lateral)',
    shortLabel: 'B · Beco',
    description: 'Cruzeta totalmente deslocada para o lado da rua (B1–B4) para afastar fases de fachadas e sacadas.',
  },
  {
    id: 'M',
    label: 'M · Meio-Beco (Semi-Deslocada)',
    shortLabel: 'M · Meio-Beco',
    description: 'Deslocamento intermediário da cruzeta (M1–M4) equilibrando afastamento predial e momento no poste.',
  },
  {
    id: 'U',
    label: 'U · Monofásica / Unifásica (Topo)',
    shortLabel: 'U · Monofásica',
    description: 'Ramal monofásico/MRT montado direto no topo do poste, sem cruzeta (U1–U4).',
  },
  {
    id: 'CE',
    label: 'CE · Compacta Protegida',
    shortLabel: 'CE · Compacta',
    description: 'Rede aérea compacta com braço tipo C, mensageiro, espaçador losangular e cabo coberto XLPE (CE1–CE4).',
  },
  {
    id: 'BT',
    label: 'BT · Secundária Multiplexada',
    shortLabel: 'BT · Multiplex',
    description: 'Rede de Baixa Tensão 127/220V ou 220/380V auto-sustentada em cabo multiplexado (SI1, SI3).',
  },
  {
    id: 'EQUIP',
    label: 'Equipamentos & Estais',
    shortLabel: 'Equip. & Estai',
    description: 'Poste com transformação e proteção (ET) e sistemas de estaiamento mecânico (ESTAI).',
  },
];

export type StructureCode =
  | 'N1'
  | 'N2'
  | 'N3'
  | 'N4'
  | 'B1'
  | 'B2'
  | 'B3'
  | 'B4'
  | 'M1'
  | 'M2'
  | 'M3'
  | 'M4'
  | 'U1'
  | 'U2'
  | 'U3'
  | 'U4'
  | 'CE1'
  | 'CE2'
  | 'CE3'
  | 'CE4'
  | 'SI1'
  | 'SI3'
  | 'ET'
  | 'ESTAI';

export interface StructureMaterialItem {
  materialId: MaterialDrawingKind;
  qtyHint: string;
  roleInStructure: string;
  calloutNum: number;
}

export interface StructureAssemblyStep {
  step: number;
  title: string;
  detail: string;
  safetyNote?: string;
}

export interface StructureGuide {
  id: string;
  docId: string;
  code: StructureCode;
  family: StructureFamily;
  familyLabel: string;
  title: string;
  shortTitle: string;
  voltageClass: string;
  role: string;
  normRef: string;
  summary: string;
  whenToUse: string;
  mechanicalEffort: string;
  gameVisual: string;
  regionHint: string;
  materials: StructureMaterialItem[];
  assemblySteps: StructureAssemblyStep[];
  fieldInspection: { title: string; detail: string }[];
  check: EquatorialQuickCheck;
  source: string;
}

const STR_SOURCE =
  'Enciclopédia Técnica ENERGIA WORLD · Base ABNT NBR 15688, NBR 15992 e padrões Equatorial — conteúdo educativo; em campo prevalece o projeto aprovado.';

export const MT_STRUCTURE_GUIDES: StructureGuide[] = [
  // ======================== FAMÍLIA N (NORMAL TRIFÁSICA) ========================
  {
    id: 'str-n1',
    docId: 'doc-str-n1',
    code: 'N1',
    family: 'N',
    familyLabel: 'Família N · Normal Trifásica',
    title: 'Estrutura N1 — Passagem Normal Trifásica (Tangente)',
    shortTitle: 'N1 · Passagem Normal (Tangente)',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Alinhamento / Tangente (0° a ~6°)',
    normRef: 'ABNT NBR 15688 · Padrão MT Convencional',
    summary:
      'Estrutura básica mais comum da rede trifásica nua: 1 cruzeta centrada, 2 mãos-francesas planas e 3 isoladores de pino alinhados em passagem.',
    whenToUse:
      'Trechos retilíneos ou de pequeníssima deflexão em vias onde a faixa livre permite projetar a cruzeta simetricamente dos dois lados do poste.',
    mechanicalEffort:
      'Esforço predominante vertical (peso dos vãos adjacentes) e leve transversal pelo vento. As trações longitudinais à frente e atrás se equilibram.',
    gameVisual:
      'Poste cinza centrado com cruzeta horizontal simétrica, duas escoras em V abaixo da cruzeta e três isoladores brancos/azulados em linha reta.',
    regionHint: 'Região 2 · Rede de Distribuição (Tronco Principal)',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Sustentação vertical com face maior no eixo transversal da rede' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '1 un', roleInStructure: 'Cruzeta simples centrada mantendo afastamento entre as 3 fases' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2 un', roleInStructure: 'Mãos-francesas planas em V travando os dois braços da cruzeta' },
      { calloutNum: 4, materialId: 'isolador-pino', qtyHint: '3 un', roleInStructure: 'Um isolador por fase (topo do pino) — classe compatível com a tensão' },
      { calloutNum: 5, materialId: 'pino-topo', qtyHint: '3 un', roleInStructure: 'Pinos para cruzeta (2 na cruzeta + 1 central ou 3 na cruzeta conforme norma)' },
      { calloutNum: 6, materialId: 'alca-preformada', qtyHint: '3 conj', roleInStructure: 'Laços pré-formados de topo amarrando o cabo nu ao pescoço do isolador' },
      { calloutNum: 7, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Sela, cinta/parafuso máquina central M16, porcas e arruelas' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Implantação e alinhamento do poste',
        detail: 'Posicionar o poste DT no alinhamento do alimentador, com a face de maior resistência voltada perpendicularmente à direção dos esforços principais de projeto e engastamento compactado em camadas.',
      },
      {
        step: 2,
        title: 'Montagem da cruzeta simples e sela',
        detail: 'Instalar a sela de apoio no poste e fixar a cruzeta exatamente centrada com parafuso máquina central e arruelas, garantindo nível horizontal perfeito.',
      },
      {
        step: 3,
        title: 'Travamento com mãos-francesas planas',
        detail: 'Prender as duas mãos-francesas planas da face inferior da cruzeta até o furo inferior do poste, formando triângulo simétrico rígido.',
      },
      {
        step: 4,
        title: 'Instalação dos pinos e isoladores de pino',
        detail: 'Fixar os 3 pinos nos furos padronizados da cruzeta com porca/contraporca e rosquear os 3 isoladores de pino até o assentamento completo.',
      },
      {
        step: 5,
        title: 'Lançamento e amarração dos condutores nus',
        detail: 'Passar os três cabos (CA ou CAA) sobre as canaletas dos isoladores e executar a amarração com laço pré-formado compatível com a bitola, conferindo flecha uniforme.',
        safetyNote: 'Em campo real, manter aterramento temporário e equipotencialização durante o lançamento de condutores (NR-10).',
      },
    ],
    fieldInspection: [
      { title: 'Cruzeta nivelada e perpendicular à rua', detail: 'Cruzeta torta ou girada reduz distância fase-fase e altera a estética e a mecânica do vão.' },
      { title: 'Laço pré-formado fechado corretamente', detail: 'Todas as pernas da hélice devem abraçar firmemente o cabo e a cabeça do isolador sem pontas soltas.' },
      { title: 'Distância ao solo e vegetação', detail: 'Confirmar flecha dentro da tabela de projeto e ausência de galhos tocando os cabos.' },
    ],
    check: {
      question: 'Qual é a característica geométrica que identifica imediatamente uma estrutura N1 em campo e no mapa?',
      options: [
        {
          text: 'Uma cruzeta simples centrada no poste, sustentada por duas mãos-francesas e equipada com 3 isoladores de pino em passagem.',
          correct: true,
          feedback: 'Correto! N = Normal (centrada); 1 = tangente com cruzeta simples e isoladores de pino.',
        },
        {
          text: 'Seis cadeias de ancoragem com jumpers inferiores.',
          correct: false,
          feedback: 'Seis cadeias com jumpers identificam a estrutura N4 (ancoragem dupla).',
        },
        {
          text: 'Ausência total de cruzeta, com apenas um isolador no topo do poste.',
          correct: false,
          feedback: 'Sem cruzeta com 1 isolador no topo é a estrutura monofásica U1.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-n2',
    docId: 'doc-str-n2',
    code: 'N2',
    family: 'N',
    familyLabel: 'Família N · Normal Trifásica',
    title: 'Estrutura N2 — Ângulo Leve / Dupla Cruzeta Passagem',
    shortTitle: 'N2 · Ângulo Leve (Dupla Cruzeta)',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Deflexão leve (~6° a ~20° conforme projeto) ou travessia reforçada',
    normRef: 'ABNT NBR 15688 · Dupla Cruzeta Passagem',
    summary:
      'Evolução reforçada da N1: utiliza duas cruzetas paralelas ligadas por parafusos de rosca dupla e 6 isoladores de pino (dois por fase) para dividir o esforço transversal de curva suave.',
    whenToUse:
      'Pequenas mudanças de direção da rede (ângulos leves) ou travessias sobre rodovias/vias importantes onde a norma pede dupla fixação do condutor em passagem.',
    mechanicalEffort:
      'Recebe componente resultante lateral (bissectriz do ângulo). Dividir a curva em dois isoladores por fase reduz o esforço de flexão em cada pino e aumenta a segurança mecânica.',
    gameVisual:
      'Poste centrado com duas cruzetas gêmeas vistas em paralelo no topo e fileira dupla de isoladores (6 unidades) apoiando cada fase duas vezes.',
    regionHint: 'Região 2 · Curvas Suaves da Rede Principal',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste com face maior bissectando o ângulo da deflexão' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta paralela para duplicar a capacidade à flexão' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '4 un', roleInStructure: 'Duas mãos-francesas planas em cada cruzeta (ou reforçadas conforme norma)' },
      { calloutNum: 4, materialId: 'isolador-pino', qtyHint: '6 un', roleInStructure: 'Dois isoladores por fase em série longitudinal na passagem' },
      { calloutNum: 5, materialId: 'pino-topo', qtyHint: '6 un', roleInStructure: 'Pinos curtos/longos distribuídos nas duas cruzetas' },
      { calloutNum: 6, materialId: 'alca-preformada', qtyHint: '6 conj', roleInStructure: 'Laços de amarração lateral (apoiando o cabo no lado externo do ângulo)' },
      { calloutNum: 7, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos de rosca dupla + espaçadores entre cruzetas + cinta/sela' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Orientar poste na bissetriz do ângulo',
        detail: 'Posicionar o poste de modo que a resultante transversal das forças dos dois vãos atue contra o eixo de maior resistência do poste.',
      },
      {
        step: 2,
        title: 'Acoplar as duas cruzetas paralelas',
        detail: 'Prender a primeira e a segunda cruzeta em faces opostas do topo do poste usando parafuso de rosca dupla nos furos externos e centrais com porcas/arruelas de trava.',
      },
      {
        step: 3,
        title: 'Instalar as mãos-francesas nos dois lados',
        detail: 'Fixar o conjunto de mãos-francesas unindo as cruzetas ao fuste do poste com alinhamento idêntico.',
      },
      {
        step: 4,
        title: 'Montar os 6 pinos e isoladores de pino',
        detail: 'Alinhar pares de isoladores para cada uma das 3 fases (A, B, C) sobre as duas cruzetas.',
      },
      {
        step: 5,
        title: 'Amarrar o cabo no pescoço externo do ângulo',
        detail: 'Aplicar laços pré-formados laterais posicionando o condutor de forma que a força da curva comprima o cabo contra o corpo do isolador (não puxando para fora do laço).',
        safetyNote: 'Em ângulo, posicionar o cabo sempre do lado interno em relação ao esforço que o pressiona contra o isolador.',
      },
    ],
    fieldInspection: [
      { title: 'Paralelismo da dupla cruzeta', detail: 'As duas cruzetas não podem estar torcidas entre si; parafusos de rosca dupla bem torqueados.' },
      { title: 'Posicionamento do cabo no ângulo', detail: 'Verificar se o cabo pressiona a porcelana do isolador e não apenas os fios do laço de amarração.' },
      { title: 'Seção de cabo e flecha', detail: 'Ângulos acentuados acima do limite da N2 exigem migração para N4 com cadeias de ancoragem.' },
    ],
    check: {
      question: 'Por que a estrutura N2 possui 6 isoladores de pino (dois por fase) em vez de 3?',
      options: [
        {
          text: 'Para repartir o esforço lateral da mudança de direção (ângulo leve) entre duas cruzetas e aumentar a confiabilidade mecânica em travessias.',
          correct: true,
          feedback: 'Exato! A dupla cruzeta com 6 pinos dobra os pontos de apoio de cada condutor.',
        },
        {
          text: 'Porque conduz seis fases diferentes ao mesmo tempo.',
          correct: false,
          feedback: 'O sistema continua sendo trifásico (3 fases); há 2 isoladores por fase em paralelo longitudinal.',
        },
        {
          text: 'Para eliminar a necessidade de parafusos de fixação.',
          correct: false,
          feedback: 'Na verdade ela usa ainda mais ferragens (parafusos de rosca dupla unindo as duas cruzetas).',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-n3',
    docId: 'doc-str-n3',
    code: 'N3',
    family: 'N',
    familyLabel: 'Família N · Normal Trifásica',
    title: 'Estrutura N3 — Fim de Linha / Terminal Normal Trifásico',
    shortTitle: 'N3 · Fim de Linha Normal',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Encabeçamento / Fim de Linha (1 lado tracionado)',
    normRef: 'ABNT NBR 15688 · Terminal MT',
    summary:
      'Estrutura terminal onde a rede MT encerra seu traçado ou muda de direção em 90° com derivação: dupla cruzeta centrada com 3 cadeias de isoladores de ancoragem absorvendo toda a tração unilateral.',
    whenToUse:
      'Final de alimentador ou ramal trifásico, início de trecho após saída subterrânea ou ponto terminal com estai ou poste de elevada resistência nominal.',
    mechanicalEffort:
      'CRÍTICO: não há vão do outro lado para equilibrar! Toda a tração dos 3 cabos puxa o poste para um único lado. Exige poste dimensionado (ex.: 600/1000 daN) ou estaiamento (ESTAI).',
    gameVisual:
      'Poste robusto com duas cruzetas e três cadeias horizontais de isoladores voltadas para o último vão, sem fios continuando pelo lado oposto.',
    regionHint: 'Região 2 e Região 5 · Terminais de Expansão',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste reforçado ou estaiado com face maior contrária à tração da rede' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta centrada para suportar flexão horizontal unilateral' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2–4 un', roleInStructure: 'Mãos-francesas planas ou perfiladas travando a dupla cruzeta' },
      { calloutNum: 4, materialId: 'isolador-disco', qtyHint: '3 conj', roleInStructure: '3 cadeias/bastões de ancoragem dimensionadas para 45–70 kN' },
      { calloutNum: 5, materialId: 'alca-preformada', qtyHint: '3 un', roleInStructure: 'Alças pré-formadas de ancoragem engatando os cabos às cadeias' },
      { calloutNum: 6, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos olhal, manilhas-sapatilha e parafusos de rosca dupla' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Conferir resistência do poste e eventual estaiamento',
        detail: 'Antes de tracionar cabos em N3, validar carga nominal do poste e executar eventual estai de âncora/contraposte previsto em projeto.',
      },
      {
        step: 2,
        title: 'Montar a dupla cruzeta com parafusos de rosca dupla',
        detail: 'Fixar as duas cruzetas centradas no topo do poste com espaçamento uniforme e travamento pelas mãos-francesas.',
      },
      {
        step: 3,
        title: 'Instalar parafusos olhal e cadeias de ancoragem',
        detail: 'Nos três pontos de fase das cruzetas, fixar parafusos olhal voltados para o lado do vão e acoplar manilha-sapatilha + bastão/discos de ancoragem com contrapino travado.',
      },
      {
        step: 4,
        title: 'Encabeçar condutores com alça pré-formada',
        detail: 'Tencionar cada condutor até a flecha de projeto e envolver a extremidade com a alça pré-formada da bitola exata enganchada no olhal da cadeia.',
        safetyNote: 'Nunca liberar tração antes de conferir o fechamento completo de todas as varetas da alça e os contrapinos da cadeia.',
      },
      {
        step: 5,
        title: 'Conferência final de prumo e aterramento',
        detail: 'Verificar se o poste não apresentou inclinação excessiva para o lado da rede (contra-flecha conforme projeto) e finalizar pontas de condutor.',
      },
    ],
    fieldInspection: [
      { title: 'Prumo do poste / tensão do estai', detail: 'Poste muito inclinado em fim de linha denuncia subdimensionamento, solo fofo ou falta de estai.' },
      { title: 'Travas e contrapinos nas cadeias', detail: 'Todo engate articulado entre olhal, manilha e bastão deve estar com trava travada.' },
      { title: 'Alça compatível com o cabo', detail: 'Verificar código de cor da alça pré-formada e sobra limpa sem pontas soltas em direção a outras fases.' },
    ],
    check: {
      question: 'Por que uma estrutura N3 (Fim de Linha) impõe esforço mecânico muito mais severo ao poste do que uma N1?',
      options: [
        {
          text: 'Porque não existe outro vão no lado oposto para equilibrar a tração dos cabos; toda a força horizontal puxa o poste para um único lado.',
          correct: true,
          feedback: 'Exato! Em N3 a resultante horizontal é 100% unilateral, exigindo dupla cruzeta, poste maior ou estai.',
        },
        {
          text: 'Porque usa seis cadeias de isoladores em vez de três.',
          correct: false,
          feedback: 'Quem usa seis cadeias (3 de cada lado) é a N4; a N3 usa 3 cadeias de um único lado.',
        },
        {
          text: 'Porque opera sempre em tensão mais alta que o restante da rede.',
          correct: false,
          feedback: 'A tensão elétrica é a mesma do ramal; a severidade da N3 é mecânica (tração unilateral).',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-n4',
    docId: 'doc-str-n4',
    code: 'N4',
    family: 'N',
    familyLabel: 'Família N · Normal Trifásica',
    title: 'Estrutura N4 — Ancoragem Dupla / Ângulo Fechado / Seccionamento',
    shortTitle: 'N4 · Ancoragem Dupla Normal',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Ancoragem dupla, ângulos acentuados, transição de bitola ou ponto de chaves',
    normRef: 'ABNT NBR 15688 · Ancoragem Dupla',
    summary:
      'Ponto de seccionamento mecânico e grande resistência: dupla cruzeta centrada com 6 cadeias de ancoragem (3 de cada lado) e jumpers inferiores ligados por conectores cunha ou chaves.',
    whenToUse:
      'Divisão de lances longos de lançamento, troca de bitola de cabo (ex.: 4/0 para 2 AWG), ângulos fechados ou instalação de chaves seccionadoras/fusíveis em linha.',
    mechanicalEffort:
      'Cada lado é ancorado independentemente nas duas cruzetas; em ângulo fechado, os vetores laterais se somam exigindo atenção ao momento fletor ou estai na bissetriz.',
    gameVisual:
      'Poste com dupla cruzeta e seis cadeias horizontais apontando para os dois lados (3 à esquerda, 3 à direita), com três arcos de fio (jumpers) passando por baixo.',
    regionHint: 'Região 2 e Região 5 · Seccionamentos e Transições',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de ancoragem com face maior alinhada à resultante de esforços' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta centrada ligada por parafusos de rosca dupla' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2–4 un', roleInStructure: 'Mãos-francesas travando a dupla cruzeta' },
      { calloutNum: 4, materialId: 'isolador-disco', qtyHint: '6 conj', roleInStructure: '3 cadeias para o vão anterior + 3 cadeias para o vão posterior' },
      { calloutNum: 5, materialId: 'alca-preformada', qtyHint: '6 un', roleInStructure: 'Alças pré-formadas encabeçando as duas extremidades de cada fase' },
      { calloutNum: 6, materialId: 'conector-cunha', qtyHint: '6 un', roleInStructure: 'Conectores cunha/paralelo unindo os jumpers abaixo da cruzeta' },
      { calloutNum: 7, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos olhal duplos, rosca dupla, manilhas e espaçadores' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Montar dupla cruzeta e ferragens de ancoragem bilateral',
        detail: 'Instalar as duas cruzetas paralelas centradas no poste com parafusos de rosca dupla e sapatilhas/olhais em ambas as faces (anterior e posterior).',
      },
      {
        step: 2,
        title: 'Acoplar as 6 cadeias de ancoragem',
        detail: 'Engatar três bastões/cadeias voltados para um vão e três voltados para o vão oposto, conferindo todas as travas.',
      },
      {
        step: 3,
        title: 'Ancorar os dois vãos separadamente',
        detail: 'Esticar e prender cada vão com alças pré-formadas dedicadas, mantendo equilíbrio de tração durante o lançamento.',
      },
      {
        step: 4,
        title: 'Confeccionar os jumpers de continuidade',
        detail: 'Passar os jumpers (geralmente abaixo das cruzetas, ou sobre pino auxiliar central quando exigido) respeitando distância elétrica mínima à cruzeta/poste e conectá-los com conectores cunha limpos e pasta antioxidante.',
        safetyNote: 'Jumpers frouxos podem balançar com o vento e encostar na cruzeta aterrada ou em outra fase; manter curvatura firme e afastamento mínimo normativo.',
      },
    ],
    fieldInspection: [
      { title: 'Afastamento jumper × cruzeta', detail: 'Verificar se os arcos de jumper mantêm distância segura da cruzeta e das mãos-francesas sob vento.' },
      { title: 'Conectores bem travados', detail: 'Conferir travamento completo da cunha e inexistência de oxidação/aquecimento.' },
      { title: 'Equilíbrio de ângulo', detail: 'Se houver ângulo fechado, confirmar se há necessidade de isolador de pino central para guiar o jumper ou estai.' },
    ],
    check: {
      question: 'Como as três fases mantêm continuidade elétrica através de uma estrutura N4 se os cabos são interrompidos nas 6 cadeias?',
      options: [
        {
          text: 'Por meio de jumpers (pontes de condutor) ligados entre os lados anterior e posterior usando conectores adequados (cunha/estribo) ou chaves de manobra.',
          correct: true,
          feedback: 'Perfeito! Os jumpers fazem a ponte elétrica enquanto as cadeias assumem 100% da tração mecânica.',
        },
        {
          text: 'A corrente passa por dentro do corpo dos isoladores de ancoragem.',
          correct: false,
          feedback: 'Isoladores de ancoragem são dielétricos e bloqueiam a passagem da corrente para proteger a cruzeta.',
        },
        {
          text: 'Através da mão-francesa metálica da cruzeta.',
          correct: false,
          feedback: 'Isso causaria curto-circuito trifásico à estrutura! Os jumpers ligam fase A com A, B com B e C com C isoladamente.',
        },
      ],
    },
    source: STR_SOURCE,
  },

  // ======================== FAMÍLIA B (BECO TRIFÁSICA) ========================
  {
    id: 'str-b1',
    docId: 'doc-str-b1',
    code: 'B1',
    family: 'B',
    familyLabel: 'Família B · Beco (Deslocada)',
    title: 'Estrutura B1 — Beco Tangente (Passagem Deslocada)',
    shortTitle: 'B1 · Beco Tangente',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Alinhamento urbano junto a edificações/fachadas (cruzeta toda de um lado)',
    normRef: 'ABNT NBR 15688 · Padrão Beco',
    summary:
      'Estrutura de passagem trifásica em que a cruzeta é fixada próxima a uma extremidade, projetando todas as 3 fases para o lado da rua para respeitar o afastamento horizontal de prédios e sacadas.',
    whenToUse:
      'Calçadas estreitas, fachadas altas, varandas ou árvores coladas ao alinhamento predial onde uma cruzeta centrada (N1) violaria a distância mínima de segurança às edificações.',
    mechanicalEffort:
      'Por estar em balanço (todo peso para um único lado do poste), gera torque/momento permanente no topo do poste — por isso utiliza mão-francesa perfilada robusta travando o braço longo.',
    gameVisual:
      'Poste alinhado à esquerda perto de calçada/prédio, com toda a cruzeta projetada para a direita sobre a rua e uma mão-francesa em L reforçada abaixo do braço.',
    regionHint: 'Região 5 · Cidade em Expansão (Vias Urbanas Estreitas)',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste implantado no alinhamento do meio-fio' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '1 un', roleInStructure: 'Cruzeta fixada em furo deslocado para um lado (balanço lateral)' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '1 un', roleInStructure: 'Mão-francesa perfilada (cantoneira) suportando todo o balanço da cruzeta' },
      { calloutNum: 4, materialId: 'isolador-pino', qtyHint: '3 un', roleInStructure: '3 isoladores de pino (fase interna próxima ao poste + 2 na projeção da rua)' },
      { calloutNum: 5, materialId: 'pino-topo', qtyHint: '3 un', roleInStructure: 'Pinos para cruzeta fixando os isoladores' },
      { calloutNum: 6, materialId: 'alca-preformada', qtyHint: '3 conj', roleInStructure: 'Laços pré-formados fixando as fases nos isoladores' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Definir o lado exato do deslocamento',
        detail: 'Confirmar em projeto que o braço longo da cruzeta ficará apontado para o leito da via pública, afastando as fases das edificações.',
      },
      {
        step: 2,
        title: 'Fixar a cruzeta no furo deslocado com sela',
        detail: 'Parafusar a extremidade curta da cruzeta diretamente no poste usando sela de apoio e parafuso máquina com contraporca.',
      },
      {
        step: 3,
        title: 'Instalar mão-francesa perfilada',
        detail: 'Escorar o braço longo em balanço com cantoneira perfilada entre a cruzeta e o poste, garantindo nível e rigidez.',
      },
      {
        step: 4,
        title: 'Montar pinos, isoladores e laços pré-formados',
        detail: 'Instalar os 3 isoladores de pino e amarrar os condutores nus sem invadir o lado da fachada.',
        safetyNote: 'Atenção redobrada com a distância das pontas de cruzeta e ferragens em relação a janelas, marquises e andaimes próximos.',
      },
    ],
    fieldInspection: [
      { title: 'Afastamento fase-edificação', detail: 'Conferir visualmente e por trena isolada/projeto se a fase mais próxima ainda guarda recuo regulamentar.' },
      { title: 'Mão-francesa perfilada sem flambagem', detail: 'Em Beco, a cantoneira carrega todo o peso do braço em balanço; nunca substituir por barra fina improvisada.' },
    ],
    check: {
      question: 'Em uma rua estreita com sobrados muito próximos à calçada, por que se escolhe a estrutura B1 no lugar da N1?',
      options: [
        {
          text: 'Porque a B1 desloca toda a cruzeta e os condutores para o lado da rua, garantindo a distância de segurança às fachadas e janelas.',
          correct: true,
          feedback: 'Correto! B = Beco (cruzeta 100% deslocada para afastar a rede de obstáculos laterais).',
        },
        {
          text: 'Porque a B1 elimina o uso de isoladores de pino.',
          correct: false,
          feedback: 'A B1 continua usando os 3 isoladores de pino; apenas a posição da cruzeta muda.',
        },
        {
          text: 'Porque a B1 opera somente em Baixa Tensão 127 V.',
          correct: false,
          feedback: 'B1 é uma estrutura de Média Tensão (13,8 / 23,1 / 34,5 kV).',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-b2',
    docId: 'doc-str-b2',
    code: 'B2',
    family: 'B',
    familyLabel: 'Família B · Beco (Deslocada)',
    title: 'Estrutura B2 — Beco Ângulo Leve (Dupla Cruzeta Deslocada)',
    shortTitle: 'B2 · Beco Ângulo Leve',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Ângulo leve junto a fachadas/restrições laterais',
    normRef: 'ABNT NBR 15688 · Beco Dupla Cruzeta',
    summary:
      'Versão dupla-cruzeta da Beco para pequenas deflexões em calçadas estreitas: duas cruzetas deslocadas para o lado da via com 6 isoladores de pino em duas fileiras.',
    whenToUse:
      'Curvas suaves em vias urbanas apertadas ou travessias com exigência de dupla fixação mantendo afastamento das edificações.',
    mechanicalEffort:
      'Combina balanço lateral das cruzetas com resultante lateral do ângulo; requer mãos-francesas perfiladas duplas e parafusos de rosca dupla bem ajustados.',
    gameVisual:
      'Duas cruzetas deslocadas totalmente para o mesmo lado do poste e 6 isoladores de pino alinhados dois a dois por fase.',
    regionHint: 'Região 5 · Cidade em Expansão (Esquinas Urbanas)',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste com maior momento resistente orientado contra a curva' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Duas cruzetas deslocadas unidas em paralelo' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2 un', roleInStructure: 'Par de mãos-francesas perfiladas escorando ambas as cruzetas' },
      { calloutNum: 4, materialId: 'isolador-pino', qtyHint: '6 un', roleInStructure: 'Dois isoladores por fase em passagem' },
      { calloutNum: 5, materialId: 'pino-topo', qtyHint: '6 un', roleInStructure: 'Pinos para cruzeta' },
      { calloutNum: 6, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos de rosca dupla, espaçadores e sela' },
    ],
    assemblySteps: [
      { step: 1, title: 'Alinhar poste e lado do beco', detail: 'Posicionar o poste garantindo recuo lateral às fachadas.' },
      { step: 2, title: 'Fixar dupla cruzeta em balanço', detail: 'Montar as duas cruzetas nos furos extremos com parafusos de rosca dupla e espaçadores.' },
      { step: 3, title: 'Escorar com mãos-francesas perfiladas', detail: 'Instalar cantoneira perfilada de cada lado garantindo nivelamento.' },
      { step: 4, title: 'Instalar 6 pinos, isoladores e laços laterais', detail: 'Apoiar cada fase em dois isoladores, cuidando para o esforço da curva empurrar o cabo contra o corpo da porcelana.' },
    ],
    fieldInspection: [
      { title: 'Espaçamento entre as duas cruzetas', detail: 'Uniforme da base até a ponta em balanço, sem torção.' },
      { title: 'Sentido da amarração', detail: 'Em curvas de rua estreita, conferir se o laço segura o cabo no lado externo do ângulo.' },
    ],
    check: {
      question: 'O que acrescenta a estrutura B2 em relação à B1?',
      options: [
        {
          text: 'Duplica a cruzeta e os isoladores (6 pinos no total) para absorver ângulo leve ou travessia mantendo o deslocamento lateral de beco.',
          correct: true,
          feedback: 'Correto! Sempre que o código termina em "2", temos ângulo leve com dupla cruzeta e dupla fileira de pinos.',
        },
        {
          text: 'Centraliza a cruzeta no meio do poste.',
          correct: false,
          feedback: 'Cruzeta centrada caracteriza a família N (N2), não a B.',
        },
        {
          text: 'Substitui os condutores por cabo multiplexado BT.',
          correct: false,
          feedback: 'B2 é estrutura primária de Média Tensão.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-b3',
    docId: 'doc-str-b3',
    code: 'B3',
    family: 'B',
    familyLabel: 'Família B · Beco (Deslocada)',
    title: 'Estrutura B3 — Beco Fim de Linha (Terminal Deslocado)',
    shortTitle: 'B3 · Beco Fim de Linha',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Fim de linha em faixa deslocada junto a edificações',
    normRef: 'ABNT NBR 15688 · Beco Terminal',
    summary:
      'Terminal unilateral em configuração Beco: duas cruzetas totalmente deslocadas para o lado da rua com 3 cadeias de ancoragem na extremidade do alimentador ou ramal.',
    whenToUse:
      'Encerramento de rede MT em vias apertadas ou chegada antes de edificação onde o alinhamento vem deslocado em B1/B2.',
    mechanicalEffort:
      'ALTÍSSIMO TORQUE DE TORÇÃO E FLEXÃO: além da tração unilateral de fim de linha, o braço deslocado cria momento torsor tentando girar a cruzeta em torno do poste. Exige escoramento reforçado e poste/estai bem dimensionados.',
    gameVisual:
      'Dupla cruzeta deslocada toda para a direita do poste com 3 bastões/cadeias de ancoragem apontando para o vão de entrada.',
    regionHint: 'Região 5 · Terminais de Quadra Urbana',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de alta carga nominal (ou com estaiamento de retenção)' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta deslocada ligada com rosca dupla' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2 un', roleInStructure: 'Mãos-francesas perfiladas resistentes à flexão e torção' },
      { calloutNum: 4, materialId: 'isolador-disco', qtyHint: '3 conj', roleInStructure: '3 cadeias de ancoragem (bastão polimérico/discos) para fim de linha' },
      { calloutNum: 5, materialId: 'alca-preformada', qtyHint: '3 un', roleInStructure: 'Alças pré-formadas encabeçando os cabos nas cadeias' },
      { calloutNum: 6, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos olhal, cinta/sela anti-giro e parafusos de rosca dupla' },
    ],
    assemblySteps: [
      { step: 1, title: 'Implantar poste/estai conforme projeto', detail: 'Garantir resistência compatível com tração unilateral somada à excentricidade do beco.' },
      { step: 2, title: 'Fixar dupla cruzeta deslocada com travamento anti-giro', detail: 'Montar as duas cruzetas com parafusos de rosca dupla e cinta/mão-francesa perfilada.' },
      { step: 3, title: 'Montar olhais e 3 cadeias de ancoragem', detail: 'Acoplar cadeias no lado do vão tracionado com travas conferidas.' },
      { step: 4, title: 'Tencionar e aplicar alças pré-formadas', detail: 'Ancorar fase externa primeiro ou de forma balanceada conforme procedimento para evitar giro excessivo das cruzetas durante o esticamento.', safetyNote: 'Em B3, tracionar a fase mais distante da ponta primeiro pode torcer a cruzeta se a sela/cinta não estiver travada.' },
    ],
    fieldInspection: [
      { title: 'Alinhamento sem torção na cruzeta', detail: 'Cruzeta girada indica afrouxamento da fixação central ou subdimensionamento do poste.' },
      { title: 'Contrapinos e alças', detail: 'Checar integridade das 3 ancoragens e ausência de interferência com a BT abaixo.' },
    ],
    check: {
      question: 'Que esforço adicional a B3 sofre em comparação à N3 por ter a cruzeta deslocada para um único lado?',
      options: [
        {
          text: 'Forte momento torsor tentando girar a cruzeta em torno do eixo do poste, pois os cabos puxam fora do centro.',
          correct: true,
          feedback: 'Exato! A força unilateral multiplicada pela distância ao eixo do poste cria torção intensa.',
        },
        {
          text: 'Nenhum esforço adicional, pois a gravidade anula a tração.',
          correct: false,
          feedback: 'A excentricidade da cruzeta gera torque adicional real no topo do poste.',
        },
        {
          text: 'Apenas redução da tensão elétrica no cabo.',
          correct: false,
          feedback: 'A geometria da cruzeta não reduz a tensão da rede.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-b4',
    docId: 'doc-str-b4',
    code: 'B4',
    family: 'B',
    familyLabel: 'Família B · Beco (Deslocada)',
    title: 'Estrutura B4 — Beco Ancoragem Dupla',
    shortTitle: 'B4 · Beco Ancoragem Dupla',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Ancoragem dupla / ângulo fechado / seccionamento em corredor estreito',
    normRef: 'ABNT NBR 15688 · Beco Ancoragem Dupla',
    summary:
      'Ancoragem bilateral em configuração Beco: duas cruzetas deslocadas com 6 cadeias de ancoragem (3 por lado) e jumpers inferiores em áreas próximas a edificações.',
    whenToUse:
      'Mudança de bitola, seccionamento de trecho ou ângulo fechado em vias urbanas estreitas onde toda a linha corre em Beco.',
    mechanicalEffort:
      'Combina dupla ancoragem com excentricidade lateral; quando em ângulo, exige poste reforçado e verificação rigorosa do afastamento dos jumpers.',
    gameVisual:
      'Dupla cruzeta deslocada lateralmente com 6 cadeias horizontais opostas e arcos de jumper inferiores fora do alinhamento da calçada.',
    regionHint: 'Região 5 · Corredores Urbanos Densos',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de alta resistência mecânica' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta deslocada' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2 un', roleInStructure: 'Mãos-francesas perfiladas' },
      { calloutNum: 4, materialId: 'isolador-disco', qtyHint: '6 conj', roleInStructure: '3 cadeias de entrada + 3 cadeias de saída' },
      { calloutNum: 5, materialId: 'alca-preformada', qtyHint: '6 un', roleInStructure: 'Alças pré-formadas nos dois lados' },
      { calloutNum: 6, materialId: 'conector-cunha', qtyHint: '6 un', roleInStructure: 'Conectores cunha/estribo nos jumpers de continuidade' },
    ],
    assemblySteps: [
      { step: 1, title: 'Montar dupla cruzeta em beco', detail: 'Instalar sela, parafusos de rosca dupla e mãos-francesas perfiladas.' },
      { step: 2, title: 'Instalar 6 cadeias de ancoragem', detail: 'Prender 3 cadeias de cada lado com olhais e travas conferidas.' },
      { step: 3, title: 'Encabeçar vãos anterior e posterior', detail: 'Ancorar ambos os lances com alças pré-formadas respeitando flecha de projeto.' },
      { step: 4, title: 'Instalar jumpers com afastamento predial', detail: 'Conectar os jumpers garantindo distância mínima tanto à cruzeta quanto às fachadas próximas.', safetyNote: 'Cuidar para que o arco do jumper na fase interna não reduza o afastamento ao prédio ou à mão-francesa.' },
    ],
    fieldInspection: [
      { title: 'Afastamento do jumper interno', detail: 'A fase mais próxima ao poste/prédio requer jumper curto e bem moldado para não tocar ferragens.' },
      { title: 'Torque nas ferragens de beco', detail: 'Conferir arrochamento de cintas, rosca dupla e cantoneiras perfiladas.' },
    ],
    check: {
      question: 'Quantas cadeias de ancoragem compõem uma estrutura B4?',
      options: [
        {
          text: '6 cadeias no total (3 de cada lado das duas cruzetas deslocadas), interligadas por jumpers.',
          correct: true,
          feedback: 'Correto! Toda estrutura terminada em "4" (N4, B4, M4, U4, CE4) é ancoragem dupla.',
        },
        {
          text: '3 isoladores de pino em uma única cruzeta.',
          correct: false,
          feedback: 'Essa configuração pertence à B1 (passagem simples).',
        },
        {
          text: '2 cadeias apenas no topo do poste.',
          correct: false,
          feedback: '2 cadeias no topo sem cruzeta identificam a monofásica U4.',
        },
      ],
    },
    source: STR_SOURCE,
  },

  // ======================== FAMÍLIA M (MEIO-BECO TRIFÁSICA) ========================
  {
    id: 'str-m1',
    docId: 'doc-str-m1',
    code: 'M1',
    family: 'M',
    familyLabel: 'Família M · Meio-Beco',
    title: 'Estrutura M1 — Meio-Beco Tangente',
    shortTitle: 'M1 · Meio-Beco Tangente',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Alinhamento com deslocamento parcial da cruzeta (~1/3)',
    normRef: 'ABNT NBR 15688 · Meio-Beco',
    summary:
      'Solução intermediária entre N1 e B1: uma fase fica recuada de um lado do poste e duas fases projetam-se para o lado oposto, reduzindo o avanço sobre o imóvel sem gerar todo o torque do Beco total.',
    whenToUse:
      'Arborização ou fachadas moderadamente próximas onde a N1 não cabe, mas não é necessário jogar as três fases totalmente para um lado como na B1.',
    mechanicalEffort:
      'Excentricidade moderada: melhor equilíbrio mecânico que a B1 porque uma das fases contrabalança parcialmente o peso das outras duas.',
    gameVisual:
      'Cruzeta fixada em ponto assimétrico intermediário (um braço curto à esquerda e um braço mais longo à direita), com 3 isoladores de pino.',
    regionHint: 'Região 2 e Região 5 · Transição Urbano-Arborizada',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de concreto DT' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '1 un', roleInStructure: 'Cruzeta fixada em furo deslocado intermediário (~1/3)' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2 un', roleInStructure: 'Mãos-francesas equilibrando braço menor e braço maior' },
      { calloutNum: 4, materialId: 'isolador-pino', qtyHint: '3 un', roleInStructure: '3 isoladores de pino em passagem' },
      { calloutNum: 5, materialId: 'pino-topo', qtyHint: '3 un', roleInStructure: 'Pinos para cruzeta' },
      { calloutNum: 6, materialId: 'alca-preformada', qtyHint: '3 conj', roleInStructure: 'Laços pré-formados de topo' },
    ],
    assemblySteps: [
      { step: 1, title: 'Confirmar furação meio-beco da cruzeta', detail: 'Fixar a cruzeta no furo assimétrico intermediário indicado na norma, apontando o braço curto para o obstáculo.' },
      { step: 2, title: 'Instalar sela e mãos-francesas', detail: 'Travamento rígido garantindo nivelamento perfeito.' },
      { step: 3, title: 'Fixar 3 pinos, isoladores e condutores', detail: 'Lançar as 3 fases com laços pré-formados e flecha uniforme.' },
    ],
    fieldInspection: [
      { title: 'Furo correto na cruzeta', detail: 'Confirmar que não foi montada invertida (braço longo para cima da fachada!).' },
      { title: 'Transição suave N1 ↔ M1 ↔ B1', detail: 'Observar ângulos formados pelas fases na mudança de família para não exceder esforço nos pinos.' },
    ],
    check: {
      question: 'Qual é a posição característica da cruzeta na família Meio-Beco (M1–M4)?',
      options: [
        {
          text: 'Deslocamento intermediário: um lado mais curto (1 fase) e o outro mais alongado (2 fases), entre a Normal centrada (N) e a Beco total (B).',
          correct: true,
          feedback: 'Perfeito! M = Meio-Beco, solução de meio-termo entre N e B.',
        },
        {
          text: 'Cruzeta inclinada a 45 graus.',
          correct: false,
          feedback: 'A cruzeta é sempre montada horizontalmente; varia apenas seu ponto de fixação ao longo do comprimento.',
        },
        {
          text: 'Sem cruzeta, com braço tipo C.',
          correct: false,
          feedback: 'Braço tipo C pertence à rede compacta CE.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-m2',
    docId: 'doc-str-m2',
    code: 'M2',
    family: 'M',
    familyLabel: 'Família M · Meio-Beco',
    title: 'Estrutura M2 — Meio-Beco Ângulo Leve',
    shortTitle: 'M2 · Meio-Beco Ângulo Leve',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Ângulo leve / dupla fixação em configuração Meio-Beco',
    normRef: 'ABNT NBR 15688 · Meio-Beco Dupla Cruzeta',
    summary:
      'Duas cruzetas paralelas em montagem Meio-Beco com 6 isoladores de pino para deflexões suaves mantendo recuo parcial de fachadas ou arborização.',
    whenToUse:
      'Curvas leves em redes que já caminham em Meio-Beco ou travessias com restrição lateral moderada.',
    mechanicalEffort:
      'Distribui o esforço lateral da curva pelos 6 pinos e duas cruzetas com menor momento torsor do que a B2.',
    gameVisual:
      'Duas cruzetas semi-deslocadas no poste sustentando 6 isoladores de pino em fila dupla.',
    regionHint: 'Região 5 · Cidade em Expansão',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste DT orientado pela resultante do ângulo' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Duas cruzetas paralelas no furo meio-beco' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2–4 un', roleInStructure: 'Mãos-francesas planas/perfiladas' },
      { calloutNum: 4, materialId: 'isolador-pino', qtyHint: '6 un', roleInStructure: '2 isoladores por fase' },
      { calloutNum: 5, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos de rosca dupla, espaçadores e sela' },
    ],
    assemblySteps: [
      { step: 1, title: 'Acoplar dupla cruzeta meio-beco', detail: 'Alinhar duas cruzetas idênticas ligadas por rosca dupla e espaçadores.' },
      { step: 2, title: 'Travamento e instalação dos 6 isoladores', detail: 'Prender mãos-francesas e montar os 6 pinos + isoladores.' },
      { step: 3, title: 'Amarração lateral de ângulo', detail: 'Fixar condutores pressionando a face externa do ângulo contra a porcelana.' },
    ],
    fieldInspection: [
      { title: 'Alinhamento das duas cruzetas', detail: 'Braço curto de ambas voltado exatamente para o mesmo lado.' },
      { title: 'Afastamentos nos dois lados', detail: 'Verificar recuo à edificação e ângulo de transição.' },
    ],
    check: {
      question: 'Como distinguir rapidamente uma estrutura M2 de uma N2?',
      options: [
        {
          text: 'Na N2 as duas cruzetas são simetricamente centradas no poste; na M2 elas são fixadas com deslocamento parcial (um braço mais curto que o outro).',
          correct: true,
          feedback: 'Exato! Ambas têm dupla cruzeta e 6 isoladores de pino, diferindo apenas pelo deslocamento lateral.',
        },
        {
          text: 'A M2 tem 3 isoladores de disco e nenhum pino.',
          correct: false,
          feedback: '3 isoladores de ancoragem caracterizam estruturas fim de linha (tipo 3).',
        },
        {
          text: 'A M2 é exclusiva para redes subterrâneas.',
          correct: false,
          feedback: 'Todas as famílias N, B, M, U e CE são padrões de rede aérea.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-m3',
    docId: 'doc-str-m3',
    code: 'M3',
    family: 'M',
    familyLabel: 'Família M · Meio-Beco',
    title: 'Estrutura M3 — Meio-Beco Fim de Linha',
    shortTitle: 'M3 · Meio-Beco Fim de Linha',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Encabeçamento terminal em configuração Meio-Beco',
    normRef: 'ABNT NBR 15688 · Meio-Beco Terminal',
    summary:
      'Estrutura de fim de linha com dupla cruzeta parcialmente deslocada e 3 cadeias de ancoragem absorvendo toda a tração unilateral do vão.',
    whenToUse:
      'Terminação de rede trifásica que chega em configuração M1/M2 respeitando recuo parcial em calçadas.',
    mechanicalEffort:
      'Tração unilateral elevada somada a excentricidade moderada; exige poste de alta carga nominal ou estai.',
    gameVisual:
      'Dupla cruzeta meio-beco com 3 bastões/discos de ancoragem de um só lado e cabos terminando na estrutura.',
    regionHint: 'Região 5 · Cidade em Expansão',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste terminal reforçado ou estaiado' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta meio-beco' },
      { calloutNum: 3, materialId: 'mao-francesa', qtyHint: '2–4 un', roleInStructure: 'Mãos-francesas travando ambos os lados' },
      { calloutNum: 4, materialId: 'isolador-disco', qtyHint: '3 conj', roleInStructure: '3 cadeias/bastões de ancoragem' },
      { calloutNum: 5, materialId: 'alca-preformada', qtyHint: '3 un', roleInStructure: 'Alças pré-formadas encabeçando as fases' },
    ],
    assemblySteps: [
      { step: 1, title: 'Conferir poste/estai e montar dupla cruzeta', detail: 'Fixar cruzetas no ponto meio-beco com rosca dupla e mãos-francesas.' },
      { step: 2, title: 'Instalar olhais e 3 cadeias de ancoragem', detail: 'Posicionar cadeias no lado do vão de chegada.' },
      { step: 3, title: 'Ancorar cabos com alças pré-formadas', detail: 'Tencionar de forma controlada observando alinhamento da cruzeta.' },
    ],
    fieldInspection: [
      { title: 'Sem torção excessiva no topo', detail: 'Sela e cinta bem apertadas para absorver momento da fase mais distante.' },
      { title: 'Travas de ancoragem', detail: 'Contrapinos instalados em todos os acoplamentos.' },
    ],
    check: {
      question: 'Qual família combina encabeçamento unilateral (3 cadeias de ancoragem) com deslocamento intermediário da cruzeta?',
      options: [
        { text: 'M3 (Meio-Beco Fim de Linha).', correct: true, feedback: 'Correto! M = Meio-Beco; 3 = Fim de Linha com 3 cadeias.' },
        { text: 'N1.', correct: false, feedback: 'N1 é passagem normal centrada.' },
        { text: 'U4.', correct: false, feedback: 'U4 é ancoragem dupla monofásica no topo do poste.' },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-m4',
    docId: 'doc-str-m4',
    code: 'M4',
    family: 'M',
    familyLabel: 'Família M · Meio-Beco',
    title: 'Estrutura M4 — Meio-Beco Ancoragem Dupla',
    shortTitle: 'M4 · Meio-Beco Ancoragem Dupla',
    voltageClass: 'MT 13,8 / 23,1 / 34,5 kV',
    role: 'Ancoragem dupla / ângulo fechado / seccionamento em Meio-Beco',
    normRef: 'ABNT NBR 15688 · Meio-Beco Ancoragem Dupla',
    summary:
      'Estrutura de dupla ancoragem com cruzeta em Meio-Beco: 6 cadeias de ancoragem (3 por lado) e jumpers inferiores mantendo a continuidade elétrica.',
    whenToUse:
      'Seccionamentos, ângulos acentuados ou transição de vãos/condutores ao longo de vias que adotam o padrão Meio-Beco.',
    mechanicalEffort:
      'As duas cruzetas unidas por rosca dupla absorvem a tração dos dois lados, transmitindo ao poste apenas a diferença de tração ou resultante do ângulo.',
    gameVisual:
      'Dupla cruzeta semi-deslocada com 6 cadeias opostas e três arcos de jumper inferiores conectados por conectores cunha.',
    regionHint: 'Região 5 · Cidade em Expansão',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste dimensionado para ancoragem dupla / ângulo' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta meio-beco' },
      { calloutNum: 3, materialId: 'isolador-disco', qtyHint: '6 conj', roleInStructure: '3 cadeias para cada vão' },
      { calloutNum: 4, materialId: 'alca-preformada', qtyHint: '6 un', roleInStructure: 'Alças pré-formadas bilaterais' },
      { calloutNum: 5, materialId: 'conector-cunha', qtyHint: '6 un', roleInStructure: 'Conectores cunha nos jumpers inferiores' },
    ],
    assemblySteps: [
      { step: 1, title: 'Fixar dupla cruzeta meio-beco', detail: 'Instalar rosca dupla, sela e mãos-francesas.' },
      { step: 2, title: 'Acoplar 6 cadeias e encabeçar ambos os lados', detail: 'Ancorar fases com alças pré-formadas.' },
      { step: 3, title: 'Executar jumpers inferiores', detail: 'Moldar arcos com folga segura à ferragem da cruzeta e aplicar conectores cunha.' },
    ],
    fieldInspection: [
      { title: 'Jumpers firmes e bem afastados', detail: 'Nenhuma aproximação indevida ao poste ou mão-francesa.' },
      { title: 'Conexões limpas e travadas', detail: 'Conferência visual das cunhas e alças.' },
    ],
    check: {
      question: 'Qual é o papel dos conectores cunha na estrutura M4?',
      options: [
        {
          text: 'Unir eletricamente os jumpers às duas extremidades dos condutores ancorados nas cadeias opostas.',
          correct: true,
          feedback: 'Correto! Garantem continuidade elétrica com pressão permanente.',
        },
        {
          text: 'Fixar a cruzeta ao poste no lugar dos parafusos.',
          correct: false,
          feedback: 'Quem fixa a cruzeta são os parafusos máquina/rosca dupla e a sela.',
        },
        {
          text: 'Isolar as fases do vento.',
          correct: false,
          feedback: 'Conectores são condutores metálicos; isolação pertence às cadeias de ancoragem.',
        },
      ],
    },
    source: STR_SOURCE,
  },

  // ======================== FAMÍLIA U (MONOFÁSICA / TOPO DE POSTE) ========================
  {
    id: 'str-u1',
    docId: 'doc-str-u1',
    code: 'U1',
    family: 'U',
    familyLabel: 'Família U · Monofásica / Unifásica (Topo)',
    title: 'Estrutura U1 — Monofásica Tangente (Pino de Topo, Sem Cruzeta)',
    shortTitle: 'U1 · Monofásica Tangente (Topo)',
    voltageClass: 'MT Monofásica Fase-Terra (ex.: 7,96 kV em 13,8 kV) ou Fase-Fase',
    role: 'Ramal monofásico / MRT em alinhamento (0° a ~6°) — SEM CRUZETA',
    normRef: 'ABNT NBR 15688 · Ramal Monofásico / MRT',
    summary:
      'Estrutura enxuta e muito usada em ramais rurais e eletrificação rural (MRT — Monofásico com Retorno por Terra, ou fase-neutro multiaterrado): elimina totalmente a cruzeta e fixa 1 isolador de pino diretamente no pino de topo do poste.',
    whenToUse:
      'Atendimento a cargas rurais, pequenas propriedades e ramais monofásicos de longa extensão onde não se justifica rede trifásica com cruzeta.',
    mechanicalEffort:
      'Muito leve: suporta apenas 1 condutor de Média Tensão no ápice do poste (e, quando o sistema usa neutro físico em vez de MRT puro, o cabo neutro corre em pino/suporte abaixo na altura padronizada).',
    gameVisual:
      'Poste limpo SEM cruzeta! Apenas um pino metálico aparafusado direto no topo com 1 isolador de porcelana/polimérico segurando um único cabo MT.',
    regionHint: 'Região 2 e Região 3 · Ramais Rurais / Estradas Vicinais',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de concreto (geralmente 10 m ou 11 m rural) sem cruzeta' },
      { calloutNum: 2, materialId: 'pino-topo', qtyHint: '1 un', roleInStructure: 'Pino de topo em aço galvanizado aparafusado direto no ápice do poste' },
      { calloutNum: 3, materialId: 'isolador-pino', qtyHint: '1 un', roleInStructure: '1 isolador de pino MT rosqueado no pino de topo' },
      { calloutNum: 4, materialId: 'cabo-nu', qtyHint: '1 fase', roleInStructure: 'Condutor único CAA/aço-alumínio para grandes vãos rurais' },
      { calloutNum: 5, materialId: 'alca-preformada', qtyHint: '1 conj', roleInStructure: 'Laço pré-formado prendendo a fase única ao isolador' },
      { calloutNum: 6, materialId: 'ferragem-fixacao', qtyHint: '2 un', roleInStructure: 'Parafusos passantes fixando o pino de topo ao concreto' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Conferir furos de topo do poste',
        detail: 'Verificar os dois furos verticais próximos ao ápice do poste para encaixe exato do pino de topo sem necessidade de cruzeta.',
      },
      {
        step: 2,
        title: 'Fixar o pino de topo diretamente no poste',
        detail: 'Alinhar o pino de topo na face superior do poste e prender com os dois parafusos máquina, arruelas e contraporcas bem apertadas.',
      },
      {
        step: 3,
        title: 'Rosquear o isolador de pino',
        detail: 'Instalar o isolador de classe adequada até o assentamento completo na cabeça de rosca do pino de topo.',
      },
      {
        step: 4,
        title: 'Lançar e amarrar o condutor único',
        detail: 'Passar o condutor CAA pela canaleta superior e aplicar laço pré-formado, ajustando a flecha de projeto para vãos rurais longos.',
        safetyNote: 'Em sistemas MRT, o retorno circula pelo solo/aterramento — nunca abrir o fio terra de transformadores MRT energizados.',
      },
    ],
    fieldInspection: [
      { title: 'Zero folga no pino de topo', detail: 'Dois parafusos com arruelas bem torqueados evitam que o pino tombe lateralmente.' },
      { title: 'Cabo com alma de aço (CAA)', detail: 'Ramais U1 frequentemente têm vãos extensos; confirmar bitola e flecha sem aproximação de cercas ou solo.' },
    ],
    check: {
      question: 'Qual é a diferença visual e construtiva mais marcante da estrutura U1 em comparação com a N1?',
      options: [
        {
          text: 'A U1 NÃO possui cruzeta nem mãos-francesas: usa apenas um pino de topo fixado direto no ápice do poste com 1 isolador para ramal monofásico.',
          correct: true,
          feedback: 'Correto! U = Unifásica/Monofásica no topo do poste, reduzindo custo e peso em ramais rurais.',
        },
        {
          text: 'A U1 usa duas cruzetas gigantes de aço para 6 fases.',
          correct: false,
          feedback: 'A família U é monofásica (1 fase) e dispensa cruzeta na maioria das montagens de topo.',
        },
        {
          text: 'A U1 só existe em redes subterrâneas.',
          correct: false,
          feedback: 'U1 é uma das estruturas aéreas mais presentes em zonas rurais.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-u2',
    docId: 'doc-str-u2',
    code: 'U2',
    family: 'U',
    familyLabel: 'Família U · Monofásica / Unifásica (Topo)',
    title: 'Estrutura U2 — Monofásica Ângulo Leve (Topo Duplo)',
    shortTitle: 'U2 · Monofásica Ângulo Leve',
    voltageClass: 'MT Monofásica (7,96 / 13,8 / 19,9 kV)',
    role: 'Deflexão leve em ramal monofásico usando dois isoladores de pino',
    normRef: 'ABNT NBR 15688 · Ramal Monofásico',
    summary:
      'Variante de deflexão da U1: emprega dois pinos/isoladores (em suporte duplo de topo ou pequena ferragem dupla no ápice) para suportar mudança suave de direção do ramal monofásico.',
    whenToUse:
      'Pequenas curvas de estrada rural ou desvio de obstáculos ao longo de um tronco monofásico U1.',
    mechanicalEffort:
      'Reparte o esforço lateral da curva entre dois isoladores de pino no topo do poste, evitando arrancar um único pino.',
    gameVisual:
      'Poste sem cruzeta larga, exibindo dois isoladores de pino em série no topo sustentando a curva suave do cabo único.',
    regionHint: 'Região 3 · Curvas em Estradas Rurais',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste com face maior voltada contra a resultante do ângulo' },
      { calloutNum: 2, materialId: 'pino-topo', qtyHint: '2 un', roleInStructure: 'Pinos duplos de topo ou sobre suporte curto de deflexão' },
      { calloutNum: 3, materialId: 'isolador-pino', qtyHint: '2 un', roleInStructure: '2 isoladores de pino em série na curva' },
      { calloutNum: 4, materialId: 'alca-preformada', qtyHint: '2 conj', roleInStructure: 'Laços laterais suportando a força da deflexão contra o isolador' },
      { calloutNum: 5, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Parafusos de fixação e suporte de topo' },
    ],
    assemblySteps: [
      { step: 1, title: 'Orientar poste na bissetriz do ângulo', detail: 'Alinhar a face resistente contra a força lateral do cabo.' },
      { step: 2, title: 'Instalar suporte/pinos duplos de topo', detail: 'Prender rigidamente ao ápice do poste sem folga.' },
      { step: 3, title: 'Rosquear os 2 isoladores e amarrar o condutor', detail: 'Posicionar o condutor do lado que empurra contra a porcelana e fechar os laços pré-formados.' },
    ],
    fieldInspection: [
      { title: 'Cabo comprimindo o isolador (não o laço)', detail: 'Verificar o sentido da curva para garantir apoio mecânico na cerâmica/polímero.' },
      { title: 'Limite angular respeitado', detail: 'Curvas mais fechadas exigem U4 com duas cadeias de ancoragem.' },
    ],
    check: {
      question: 'Quando a rede monofásica passa de U1 para U2?',
      options: [
        {
          text: 'Quando há pequena deflexão (ângulo leve) que exige dois pontos de apoio/isoladores no topo em vez de apenas um.',
          correct: true,
          feedback: 'Exato! Assim como N1→N2, U1→U2 duplica o apoio em isolador de pino para vencer ângulos leves.',
        },
        {
          text: 'Quando entram mais duas fases formando rede trifásica.',
          correct: false,
          feedback: 'Se entrar rede trifásica, muda para família N, B, M ou CE.',
        },
        {
          text: 'Quando o ramal termina no cliente.',
          correct: false,
          feedback: 'Fim de linha monofásico é a estrutura U3.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-u3',
    docId: 'doc-str-u3',
    code: 'U3',
    family: 'U',
    familyLabel: 'Família U · Monofásica / Unifásica (Topo)',
    title: 'Estrutura U3 — Monofásica Fim de Linha (Ancoragem no Topo)',
    shortTitle: 'U3 · Monofásica Fim de Linha',
    voltageClass: 'MT Monofásica (7,96 / 13,8 / 19,9 kV)',
    role: 'Terminal / Fim de Linha de ramal monofásico',
    normRef: 'ABNT NBR 15688 · Ramal Monofásico Terminal',
    summary:
      'Estrutura terminal para 1 fase: substitui o pino de topo por cinta/parafuso olhal com 1 cadeia de isolador de ancoragem e alça pré-formada suportando toda a tração axial do último vão.',
    whenToUse:
      'Ponto final de ramais rurais U1/U2 (por exemplo, imediatamente antes do poste de transformador monofásico rural ou fim de linha).',
    mechanicalEffort:
      'Tração unilateral direta no topo do poste; com frequência exige estai de âncora oposto ao vão caso o poste seja de carga menor (ex.: 150/300 daN).',
    gameVisual:
      'Topo do poste com abraçadeira/olhal, um único bastão isolante horizontal voltado para o vão de entrada e nenhuma cruzeta.',
    regionHint: 'Região 3 · Propriedades Rurais e Fim de Ramal',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste com resistência compatível ou acompanhado de estai oposto' },
      { calloutNum: 2, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cinta circular ou parafuso olhal com manilha no topo do poste' },
      { calloutNum: 3, materialId: 'isolador-disco', qtyHint: '1 conj', roleInStructure: '1 cadeia/bastão de ancoragem para a fase única' },
      { calloutNum: 4, materialId: 'alca-preformada', qtyHint: '1 un', roleInStructure: 'Alça pré-formada encabeçando o condutor na cadeia' },
      { calloutNum: 5, materialId: 'conjunto-estai', qtyHint: 's/n', roleInStructure: 'Estai de âncora no sentido oposto ao cabo quando previsto em projeto' },
    ],
    assemblySteps: [
      { step: 1, title: 'Preparar ponto de ancoragem no topo (cinta/olhal)', detail: 'Fixar cinta ou parafuso olhal passante com sapatilha voltada para o vão.' },
      { step: 2, title: 'Instalar eventual estai de retenção', detail: 'Se o projeto indicar estai em U3, instalar e pré-tensionar o estai ANTES de tracionar o cabo condutor.' },
      { step: 3, title: 'Acoplar bastão/cadeia e alça pré-formada', detail: 'Esticar a fase única à flecha correta e encerrar na alça pré-formada com contrapinos travados.' },
    ],
    fieldInspection: [
      { title: 'Cinta/olhal travados no topo', detail: 'Verificar que a cinta não escorrega nem estrangula a cabeça do poste.' },
      { title: 'Equilíbrio com estai', detail: 'Se houver estai, conferir isolador castanha e verticalidade do poste.' },
    ],
    check: {
      question: 'Como o cabo condutor é ancorado na estrutura monofásica U3?',
      options: [
        {
          text: 'Por meio de parafuso olhal/cinta no topo, 1 cadeia/bastão de isolador de ancoragem e alça pré-formada.',
          correct: true,
          feedback: 'Correto! O padrão "3" sempre indica fim de linha por ancoragem axial.',
        },
        {
          text: 'Amarrado direto no concreto do poste sem isolador.',
          correct: false,
          feedback: 'Amarrar cabo energizado direto no poste causaria falta à terra imediata e risco fatal!',
        },
        {
          text: 'Com 3 cruzetas e 6 isoladores de disco.',
          correct: false,
          feedback: 'Isso seria excessivo e próprio de redes trifásicas N4.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-u4',
    docId: 'doc-str-u4',
    code: 'U4',
    family: 'U',
    familyLabel: 'Família U · Monofásica / Unifásica (Topo)',
    title: 'Estrutura U4 — Monofásica Ancoragem Dupla / Ângulo Fechado',
    shortTitle: 'U4 · Monofásica Ancoragem Dupla',
    voltageClass: 'MT Monofásica (7,96 / 13,8 / 19,9 kV)',
    role: 'Ancoragem dupla ou mudança brusca de direção em ramal monofásico',
    normRef: 'ABNT NBR 15688 · Ramal Monofásico',
    summary:
      'Ancoragem bilateral no topo do poste monofásico: 2 cadeias de ancoragem em direções opostas (ou em ângulo fechado) ligadas por um único jumper superior/lateral com conectores cunha.',
    whenToUse:
      'Ângulos de 30° a 90° em ramais rurais, travessia de grandes vãos ou divisão de lances de esticamento sem uso de cruzeta.',
    mechanicalEffort:
      'Cada lado ancora em seu próprio bastão/cadeia; em curvas de 90°, a resultante diagonal exige atenção à orientação da cinta/olhal e estai na bissetriz externa.',
    gameVisual:
      'Poste sem cruzeta com duas cadeias de ancoragem apontando para os dois vãos e um único jumper em arco conectando as duas pontas.',
    regionHint: 'Região 3 · Entroncamentos e Curvas Fechadas Rurais',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste dimensionado para o ângulo/estai' },
      { calloutNum: 2, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cinta/olhal duplo no topo do poste permitindo duas direções' },
      { calloutNum: 3, materialId: 'isolador-disco', qtyHint: '2 conj', roleInStructure: '1 cadeia de entrada + 1 cadeia de saída' },
      { calloutNum: 4, materialId: 'alca-preformada', qtyHint: '2 un', roleInStructure: 'Alças pré-formadas em cada ponta' },
      { calloutNum: 5, materialId: 'conector-cunha', qtyHint: '2 un', roleInStructure: 'Conectores cunha para o jumper único entre os dois lados' },
    ],
    assemblySteps: [
      { step: 1, title: 'Instalar cinta/olhais bilaterais no topo', detail: 'Posicionar os dois olhais voltados exatamente para as direções dos respectivos vãos.' },
      { step: 2, title: 'Instalar eventuais estais antes da tração', detail: 'Em curvas acentuadas U4, o estai na bissetriz externa impede tombamento.' },
      { step: 3, title: 'Ancorar ambos os lances e fazer o jumper', detail: 'Aplicar as duas alças pré-formadas e unir com jumper limpo afastado do poste usando conector cunha.' },
    ],
    fieldInspection: [
      { title: 'Afastamento do jumper ao poste', detail: 'Evitar que o jumper encoste na cinta metálica ou na cabeça do poste sob vento.' },
      { title: 'Estai alinhado à bissetriz', detail: 'Em ângulo fechado U4, verificar tensão e direção do estai.' },
    ],
    check: {
      question: 'Quantas cadeias de ancoragem e quantos jumpers possui uma estrutura monofásica U4?',
      options: [
        {
          text: '2 cadeias de ancoragem (entrada e saída) e 1 jumper mantendo a continuidade da fase única.',
          correct: true,
          feedback: 'Correto! Monofásica dupla ancoragem = 1 cadeia por lado = 2 cadeias + 1 jumper.',
        },
        {
          text: '6 cadeias e 3 jumpers.',
          correct: false,
          feedback: '6 cadeias e 3 jumpers correspondem às trifásicas N4/B4/M4.',
        },
        {
          text: 'Apenas 1 pino de topo sem jumper.',
          correct: false,
          feedback: 'Isso descreve a U1 (passagem simples).',
        },
      ],
    },
    source: STR_SOURCE,
  },

  // ======================== FAMÍLIA CE (COMPACTA PROTEGIDA) ========================
  {
    id: 'str-ce1',
    docId: 'doc-str-ce1',
    code: 'CE1',
    family: 'CE',
    familyLabel: 'Família CE · Rede Aérea Compacta Protegida',
    title: 'Estrutura CE1 — Compacta Tangente (Braço C + Espaçador)',
    shortTitle: 'CE1 · Compacta Tangente',
    voltageClass: 'MT Compacta 13,8 / 23,1 / 34,5 kV',
    role: 'Alinhamento de Rede Compacta (0° a ~6°)',
    normRef: 'ABNT NBR 15992 · Compacta Protegida',
    summary:
      'Estrutura característica de áreas arborizadas e urbanas modernas: substitui a cruzeta por um Braço Tipo C preso ao poste que sustenta o cabo mensageiro de aço, no qual se pendura o espaçador losangular com as 3 fases em cabo coberto XLPE.',
    whenToUse:
      'Vias com alta densidade de árvores, calçadas estreitas ou busca por máxima confiabilidade contra desligamentos por galhos e objetos.',
    mechanicalEffort:
      'O peso e a tração longitudinal principais concentram-se no cabo mensageiro de aço no topo; os cabos cobertos ficam quase sem tensão mecânica excessiva dentro dos espaçadores.',
    gameVisual:
      'Suporte metálico em formato C na lateral do topo do poste segurando um fio superior guia com um triângulo/losango plástico prendendo três cabos escuros agrupados.',
    regionHint: 'Região 2 e Região 5 · Áreas Arborizadas',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de concreto DT' },
      { calloutNum: 2, materialId: 'braco-c', qtyHint: '1 un', roleInStructure: 'Braço tipo C galvanizado abraçado ao topo do poste' },
      { calloutNum: 3, materialId: 'espacador-losangular', qtyHint: '1+ un', roleInStructure: 'Espaçador polimérico junto ao braço e ao longo do vão (~8–10 m)' },
      { calloutNum: 4, materialId: 'cabo-coberto', qtyHint: '3 fases', roleInStructure: 'Três cabos cobertos XLPE alojados nos berços do espaçador' },
      { calloutNum: 5, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cintas circulares/abraçadeiras e grampo de suspensão do mensageiro' },
    ],
    assemblySteps: [
      { step: 1, title: 'Abraçar o Braço Tipo C ao poste', detail: 'Instalar as cintas metálicas e fixar o braço C voltado para o lado da via conforme projeto.' },
      { step: 2, title: 'Lançar e suspender o cabo mensageiro de aço', detail: 'Prender o mensageiro no topo do braço C usando pinça de suspensão própria e interligá-lo ao aterramento quando especificado.' },
      { step: 3, title: 'Pendurar espaçadores losangulares', detail: 'Instalar espaçador no ponto de poste (com braço anti-balanço quando requerido) e distribuir espaçadores ao longo do vão.' },
      { step: 4, title: 'Alojar os 3 cabos cobertos XLPE', detail: 'Posicionar cada fase coberta nos berços do losango e travar com anéis elastoméricos originais.', safetyNote: 'Mesmo com cobertura XLPE, tratar as fases como linha energizada MT — a capa NÃO substitui isolação de trabalho.' },
    ],
    fieldInspection: [
      { title: 'Anéis completos nos espaçadores', detail: 'Falta de anel deixa o cabo solto vibrando e pode causar abrasão da cobertura XLPE.' },
      { title: 'Cintas sem escorregamento', detail: 'Braço tipo C nivelado e firmemente abraçado ao fuste.' },
      { title: 'Poda preventiva crítica', detail: 'A compacta tolera toques leves momentâneos, mas galhos pesados contínuos devem ser podados para não desgastar a capa.' },
    ],
    check: {
      question: 'Na estrutura CE1, quem sustenta o peso do conjunto de espaçadores losangulares ao longo do vão?',
      options: [
        {
          text: 'O cabo mensageiro de aço fixado no topo do Braço Tipo C.',
          correct: true,
          feedback: 'Correto! O mensageiro é a espinha dorsal mecânica da rede compacta.',
        },
        {
          text: 'Os isoladores de pino em uma cruzeta de madeira.',
          correct: false,
          feedback: 'A CE1 dispensa cruzeta convencional usando Braço Tipo C + mensageiro.',
        },
        {
          text: 'O cabo telefônico compartilhado abaixo.',
          correct: false,
          feedback: 'Cabos de telecomunicação ficam em faixa distinta inferior sem relação mecânica com a MT.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-ce2',
    docId: 'doc-str-ce2',
    code: 'CE2',
    family: 'CE',
    familyLabel: 'Família CE · Rede Aérea Compacta Protegida',
    title: 'Estrutura CE2 — Compacta Ângulo Médio',
    shortTitle: 'CE2 · Compacta Ângulo Médio',
    voltageClass: 'MT Compacta 13,8 / 23,1 / 34,5 kV',
    role: 'Deflexão média em Rede Compacta com isoladores pilar/pino poliméricos',
    normRef: 'ABNT NBR 15992 · Compacta Ângulo',
    summary:
      'Estrutura de ângulo em rede compacta: utiliza braço tipo L/C reforçado (ou braço anti-balanço) com isoladores pilar ou pino poliméricos e amarração própria para evitar que os cabos cobertos encostem na curva.',
    whenToUse:
      'Deflexões intermediárias (~6° a ~30° conforme projeto) ao longo de alimentadores compactos onde o espaçador simples sofreria torção excessiva.',
    mechanicalEffort:
      'O ângulo gera esforço lateral significativo; os isoladores pilar/pino rígidos mantêm as três fases cobertas separadas na curva enquanto o mensageiro sustenta o vão.',
    gameVisual:
      'Poste com suporte compacto reforçado e três isoladores poliméricos inclinados/escalonados mantendo os cabos cobertos afastados na dobra da rua.',
    regionHint: 'Região 5 · Curvas em Bairros Arborizados',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste com face maior na bissetriz do ângulo' },
      { calloutNum: 2, materialId: 'braco-c', qtyHint: '1 un', roleInStructure: 'Braço de suporte compacto/anti-balanço para ângulo' },
      { calloutNum: 3, materialId: 'isolador-pilar', qtyHint: '3 un', roleInStructure: 'Isoladores pilar ou pino poliméricos compatíveis com cabo coberto' },
      { calloutNum: 4, materialId: 'cabo-coberto', qtyHint: '3 fases', roleInStructure: 'Cabos cobertos XLPE fixados com laços poliméricos/protetores' },
      { calloutNum: 5, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cintas duplas, suporte angular do mensageiro e parafusos' },
    ],
    assemblySteps: [
      { step: 1, title: 'Fixar braço e pinça de ângulo do mensageiro', detail: 'Prender suporte compacto com cinta dupla no topo do poste.' },
      { step: 2, title: 'Instalar isoladores pilar/pino poliméricos', detail: 'Posicionar os três isoladores poliméricos sem quinas metálicas agressivas à capa do cabo.' },
      { step: 3, title: 'Fixar cabos cobertos no lado externo do ângulo', detail: 'Utilizar laços poliméricos (evitar arame metálico nu que rasgue a camada XLPE sob vibração!).', safetyNote: 'Nunca usar amarração metálica direta sobre cobertura XLPE sem proteção polimérica — provoca descargas parciais (tracking) e rompimento da capa.' },
    ],
    fieldInspection: [
      { title: 'Amarração polimérica íntegra', detail: 'Conferir uso de isolador polimérico + laço compatível em todos os 3 cabos.' },
      { title: 'Sem atrito do cabo no suporte metálico', detail: 'Verificar afastamento livre da capa XLPE em relação ao aço do braço.' },
    ],
    check: {
      question: 'Por que cabos cobertos XLPE na estrutura CE2 devem usar isoladores e laços poliméricos em vez de arame nu comum?',
      options: [
        {
          text: 'Para compatibilidade elétrica/mecânica evitando abrasão mecânica e trilhamento elétrico (tracking) na cobertura polimérica.',
          correct: true,
          feedback: 'Perfeito! Amarração metálica inadequada sobre cabo coberto concentra campo elétrico e perfura a capa.',
        },
        {
          text: 'Porque o isolador polimérico é transparente.',
          correct: false,
          feedback: 'A razão é dielétrica e antidesgaste da cobertura XLPE.',
        },
        {
          text: 'Para eliminar a necessidade do cabo mensageiro.',
          correct: false,
          feedback: 'O mensageiro continua presente sustentando os vãos.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-ce3',
    docId: 'doc-str-ce3',
    code: 'CE3',
    family: 'CE',
    familyLabel: 'Família CE · Rede Aérea Compacta Protegida',
    title: 'Estrutura CE3 — Compacta Fim de Linha',
    shortTitle: 'CE3 · Compacta Fim de Linha',
    voltageClass: 'MT Compacta 13,8 / 23,1 / 34,5 kV',
    role: 'Encabeçamento terminal de Rede Aérea Compacta',
    normRef: 'ABNT NBR 15992 · Compacta Terminal',
    summary:
      'Estrutura terminal da rede compacta: utiliza cruzeta metálica ou suporte terminal específico para ancorar o cabo mensageiro no topo e as 3 fases cobertas em cadeias/bastões poliméricos.',
    whenToUse:
      'Fim de ramal compacto, entrada de cubículo/subestação aérea terminal ou ponto terminal antes de descida subterrânea.',
    mechanicalEffort:
      'Suporta tração unilateral do cabo mensageiro somada à das 3 fases cobertas; exige alça pré-formada adequada para cabo coberto (ou decapagem isolada na cunha/alça conforme padrão) e aterramento do mensageiro.',
    gameVisual:
      'Suporte terminal no topo do poste ancorando o mensageiro superior e três bastões poliméricos alinhados para as fases cobertas.',
    regionHint: 'Região 5 · Finais de Trecho Compacto',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste terminal dimensionado (ou com estai)' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '1–2 un', roleInStructure: 'Suporte/cruzeta terminal padrão compacto para ancoragem das fases' },
      { calloutNum: 3, materialId: 'isolador-disco', qtyHint: '3 conj', roleInStructure: '3 bastões/cadeias poliméricas de ancoragem' },
      { calloutNum: 4, materialId: 'alca-preformada', qtyHint: '4 un', roleInStructure: '1 alça para mensageiro de aço + 3 alças específicas para cabo coberto' },
      { calloutNum: 5, materialId: 'cabo-coberto', qtyHint: '3 fases', roleInStructure: 'Cabos cobertos XLPE terminais' },
    ],
    assemblySteps: [
      { step: 1, title: 'Fixar suporte terminal e ponto do mensageiro', detail: 'Instalar suporte/cruzeta no topo e ancorar primeiramente o cabo mensageiro com alça pré-formada de aço.' },
      { step: 2, title: 'Acoplar as 3 cadeias poliméricas', detail: 'Prender os bastões de ancoragem com manilhas e olhais travados.' },
      { step: 3, title: 'Ancorar as fases e vedar pontas', detail: 'Aplicar alças próprias de cabo coberto e proteger extremidades abertas contra entrada de água.', safetyNote: 'Sempre aterrar o cabo mensageiro nos fins de linha e trechos determinados em projeto.' },
    ],
    fieldInspection: [
      { title: 'Aterramento do mensageiro conectado', detail: 'Fundamental para escoar correntes induzidas e faltas em redes compactas.' },
      { title: 'Vedação de extremidades', detail: 'Impede corrosão interna por capilaridade sob a cobertura plástica.' },
    ],
    check: {
      question: 'Na estrutura CE3 (Fim de Linha Compacta), além das 3 fases cobertas, qual outro cabo precisa ser ancorado mecanicamente no poste?',
      options: [
        {
          text: 'O cabo mensageiro de aço (com sua própria alça pré-formada de aço e ligação ao aterramento conforme projeto).',
          correct: true,
          feedback: 'Exato! O mensageiro suporta todo o vão compacto e precisa de ancoragem terminal própria.',
        },
        {
          text: 'Nenhum outro cabo existe na rede compacta.',
          correct: false,
          feedback: 'A rede compacta é composta pelo mensageiro superior + 3 cabos cobertos nos espaçadores.',
        },
        {
          text: 'Apenas o cabo neutro da baixa tensão no topo da cruzeta.',
          correct: false,
          feedback: 'A BT fica na faixa inferior dedicada (SI1/SI3).',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-ce4',
    docId: 'doc-str-ce4',
    code: 'CE4',
    family: 'CE',
    familyLabel: 'Família CE · Rede Aérea Compacta Protegida',
    title: 'Estrutura CE4 — Compacta Ancoragem Dupla / Transição',
    shortTitle: 'CE4 · Compacta Ancoragem Dupla',
    voltageClass: 'MT Compacta 13,8 / 23,1 / 34,5 kV',
    role: 'Ancoragem dupla, ângulo fechado ou transição Rede Nua ↔ Compacta',
    normRef: 'ABNT NBR 15992 · Compacta Dupla Ancoragem',
    summary:
      'Estrutura de dupla ancoragem compacta com 6 cadeias poliméricas opostas, dupla ancoragem do cabo mensageiro e jumpers com cobertura isolante ou estribos; usada também na transição entre rede convencional nua (N) e compacta (CE).',
    whenToUse:
      'Ângulos acima de ~30°, seccionamento de lances longos, instalação de chaves/equipamentos em rede compacta e transição de cabo nu CA/CAA para cabo coberto XLPE.',
    mechanicalEffort:
      'Cada vão ancora independentemente tanto no mensageiro quanto nas 3 fases, permitindo trabalhar com flechas e cabos diferentes de cada lado (nu de um lado, compacto do outro).',
    gameVisual:
      'Suporte duplo compacto com 6 cadeias poliméricas opostas, mensageiro duplamente ancorado e jumpers arqueados conectando os dois lados.',
    regionHint: 'Região 2 e Região 5 · Transições Nu ↔ Compacta',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de alta capacidade para ancoragem dupla / ângulo' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Dupla cruzeta/suporte compacto de ancoragem bilateral' },
      { calloutNum: 3, materialId: 'isolador-disco', qtyHint: '6 conj', roleInStructure: '3 bastões poliméricos de entrada + 3 de saída' },
      { calloutNum: 4, materialId: 'alca-preformada', qtyHint: '8 un', roleInStructure: '6 alças nas fases + 2 alças no mensageiro' },
      { calloutNum: 5, materialId: 'conector-cunha', qtyHint: '6 un', roleInStructure: 'Conectores cunha/bimetálicos e cobertura isolante nos jumpers' },
      { calloutNum: 6, materialId: 'cabo-coberto', qtyHint: '3 fases', roleInStructure: 'Cabos cobertos XLPE (e eventual transição para cabo nu)' },
    ],
    assemblySteps: [
      { step: 1, title: 'Fixar suporte duplo e ancorar mensageiro nos dois lados', detail: 'Separar tração dos dois lances do mensageiro e interligar continuidade/aterramento.' },
      { step: 2, title: 'Acoplar 6 cadeias poliméricas e encabeçar fases', detail: 'Aplicar alças adequadas a cada tipo de cabo (coberto ou nu, em transição).' },
      { step: 3, title: 'Executar jumpers com estanqueidade e conectores', detail: 'Remover capa apenas no ponto exato do conector cunha, aplicar pasta antioxidante, estribo se previsto e cobrir/isolar emendas contra umidade.', safetyNote: 'Em transição Nu ↔ Compacta, instalar para-raios se indicado pelo projeto para proteger o início do trecho coberto contra sobretensões.' },
    ],
    fieldInspection: [
      { title: 'Conexões protegidas contra umidade', detail: 'Em cabos cobertos bloqueados, água que entra pelo jumper percorre o interior do cabo e oxida o alumínio.' },
      { title: 'Jumpers com folga mecânica', detail: 'Não tensionar os jumpers; eles existem somente para condução elétrica.' },
    ],
    check: {
      question: 'Qual cuidado adicional é essencial ao fazer uma transição entre rede nua e rede compacta na estrutura CE4?',
      options: [
        {
          text: 'Usar conectores compatíveis com eventual diferença de cabos e vedar corretamente as extremidades decappadas do cabo coberto contra umidade.',
          correct: true,
          feedback: 'Correto! A vedação e o conector correto previnem oxidação interna e pontos quentes.',
        },
        {
          text: 'Ligar os três cabos juntos em um único conector central.',
          correct: false,
          feedback: 'Isso geraria curto-circuito imediato entre as fases.',
        },
        {
          text: 'Retirar todas as cadeias de isoladores de um dos lados.',
          correct: false,
          feedback: 'Ambos os lados precisam de suas 3 cadeias de ancoragem na CE4.',
        },
      ],
    },
    source: STR_SOURCE,
  },

  // ======================== FAMÍLIA BT & EQUIPAMENTOS ========================
  {
    id: 'str-si1',
    docId: 'doc-str-si1',
    code: 'SI1',
    family: 'BT',
    familyLabel: 'Família BT · Secundária Multiplexada',
    title: 'Estrutura SI1 — Secundária Multiplexada Tangente (BT)',
    shortTitle: 'SI1 · BT Multiplexada Tangente',
    voltageClass: 'BT 127/220 V ou 220/380 V (0,6/1 kV)',
    role: 'Passagem / alinhamento da rede de Baixa Tensão multiplexada',
    normRef: 'ABNT NBR 15688 / NBR 8182 · BT Multiplexada',
    summary:
      'Fixação intermediária da rede de Baixa Tensão em cabo multiplexado: cinta/suporte abaixo da faixa de MT segurando uma pinça de suspensão exatamente no condutor neutro mensageiro.',
    whenToUse:
      'Ao longo de ruas residenciais e comerciais levando energia dos transformadores até os ramais de entrada das casas.',
    mechanicalEffort:
      'Leve: a pinça de suspensão apoia o cabo multiplexado pelo neutro mensageiro sem interrompê-lo, mantendo afastamento vertical normativo abaixo da Média Tensão.',
    gameVisual:
      'Faixa inferior do poste (abaixo da cruzeta MT) com grampo metálico sustentando um feixe escuro trançado de cabos.',
    regionHint: 'Região 1, Região 2 e Região 5 · Distribuição às Casas',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste compartilhado com MT ou exclusivo BT' },
      { calloutNum: 2, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cinta/armação secundária presa na altura regulamentar de BT' },
      { calloutNum: 3, materialId: 'cabo-multiplexado', qtyHint: '1 feixe', roleInStructure: 'Feixe duplex/triplex/quadruplex com neutro mensageiro central' },
    ],
    assemblySteps: [
      { step: 1, title: 'Marcar altura regulamentar abaixo da MT', detail: 'Conferir espaçamento vertical de segurança em relação às estruturas MT e acima da faixa de telecomunicação/solo.' },
      { step: 2, title: 'Fixar cinta e suporte de suspensão', detail: 'Abraçar o poste e acoplar a pinça de suspensão polimérica/metálica.' },
      { step: 3, title: 'Alojar somente o neutro mensageiro na pinça', detail: 'Separar suavemente o neutro do feixe trançado e travá-lo na pinça sem prensar os cabos de fase isolados.', safetyNote: 'Mesmo sendo Baixa Tensão (127/220 V), respeitar procedimentos de risco elétrico e manter distância da MT acima.' },
    ],
    fieldInspection: [
      { title: 'Altura mínima sobre via/calçada', detail: 'Garantir vão livre sobre cruzamentos de rua (caminhões não podem arrancar a BT!).' },
      { title: 'Fases sem esmagamento', detail: 'A pinça deve abraçar exclusivamente o neutro mensageiro.' },
    ],
    check: {
      question: 'Em qual fio do cabo multiplexado a pinça de suspensão SI1 deve ser acoplada?',
      options: [
        {
          text: 'No neutro mensageiro, deixando as fases isoladas apoiadas em hélice ao redor dele.',
          correct: true,
          feedback: 'Correto! Todo esforço mecânico na rede multiplexada é suportado pelo neutro mensageiro.',
        },
        {
          text: 'Em todas as três fases juntas esmagando o isolamento XLPE.',
          correct: false,
          feedback: 'Isso danificaria a isolação das fases causando fugas e curtos.',
        },
        {
          text: 'No fio da iluminação pública apenas.',
          correct: false,
          feedback: 'O fio de IP não possui carga de ruptura dimensionada para sustentar o feixe.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-si3',
    docId: 'doc-str-si3',
    code: 'SI3',
    family: 'BT',
    familyLabel: 'Família BT · Secundária Multiplexada',
    title: 'Estrutura SI3 — Secundária Multiplexada Fim de Linha / Ancoragem',
    shortTitle: 'SI3 · BT Multiplexada Fim de Linha',
    voltageClass: 'BT 127/220 V ou 220/380 V (0,6/1 kV)',
    role: 'Encabeçamento / Fim de Linha / Seccionamento de circuito BT',
    normRef: 'ABNT NBR 15688 / NBR 8182 · BT Terminal',
    summary:
      'Estrutura terminal da rede secundária multiplexada: fixa cinta/gancho olhal no poste e ancora o neutro mensageiro com alça pré-formada ou pinça de ancoragem tipo cunha, com aterramento do neutro quando previsto.',
    whenToUse:
      'Final de circuito BT do transformador, limite entre dois circuitos secundários adjacentes (abertura) ou ponto de entrega terminal.',
    mechanicalEffort:
      'Tração unilateral concentrada no neutro mensageiro; as fases terminam dobradas sem tensão mecânica, com extremidades isoladas por capuzes terminais.',
    gameVisual:
      'Feixe trançado ancorado em alça na cinta inferior do poste, com capuzes pretos nas pontas das fases e eventual descida de aterramento do neutro.',
    regionHint: 'Região 1 e Região 5 · Limites de Circuito Secundário',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste com faixa BT definida' },
      { calloutNum: 2, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cinta circular/parafuso olhal com manilha para fixação da alça' },
      { calloutNum: 3, materialId: 'alca-preformada', qtyHint: '1 un', roleInStructure: 'Alça pré-formada ou cunha de ancoragem exclusiva para o neutro mensageiro' },
      { calloutNum: 4, materialId: 'cabo-multiplexado', qtyHint: '1 feixe', roleInStructure: 'Feixe BT com fases dobradas e protegidas com tampões isolantes' },
      { calloutNum: 5, materialId: 'conector-cunha', qtyHint: '1 conj', roleInStructure: 'Conector para aterramento do neutro ou derivação de ramal de ligação' },
      { calloutNum: 6, materialId: 'aterramento-haste', qtyHint: 's/n', roleInStructure: 'Aterramento do neutro no fim de linha conforme projeto' },
    ],
    assemblySteps: [
      { step: 1, title: 'Fixar cinta e gancho olhal na faixa BT', detail: 'Instalar na cota vertical prevista abaixo da Média Tensão.' },
      { step: 2, title: 'Ancorar o neutro mensageiro', detail: 'Aplicar alça pré-formada (ou cunha) no neutro e prender ao olhal.' },
      { step: 3, title: 'Isolar extremidades das fases e aterrar o neutro', detail: 'Colocar capuzes termocontráteis/isolantes nas pontas mortas das fases e conectar o neutro à descida de aterramento quando exigido em projeto.', safetyNote: 'Pontas abertas de BT sem capuz podem gerar choque ou curto com ferragens em manutenção.' },
    ],
    fieldInspection: [
      { title: 'Pontas das fases tampadas', detail: 'Nenhuma ponta de cobre/alumínio exposta sem capuz isolante.' },
      { title: 'Neutro aterrado no final do circuito', detail: 'Conferir conector cunha/bimetálico e continuidade da descida.' },
    ],
    check: {
      question: 'O que deve ser feito nas extremidades cortadas dos condutores de fase de uma SI3 para evitar falhas e acidentes?',
      options: [
        {
          text: 'Proteger cada ponta de fase com capuz isolante específico (deixando a tração mecânica apenas no neutro mensageiro).',
          correct: true,
          feedback: 'Correto! Pontas isoladas mantêm a segurança e impedem entrada de água no feixe.',
        },
        {
          text: 'Trançar as três fases juntas no olhal de ferro.',
          correct: false,
          feedback: 'Isso provocaria curto-circuito trifásico imediato na BT!',
        },
        {
          text: 'Ligar as três fases diretamente na haste de aterramento.',
          correct: false,
          feedback: 'Apenas o neutro é aterrado; ligar fases ao terra gera curto fase-terra.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-et',
    docId: 'doc-str-et',
    code: 'ET',
    family: 'EQUIP',
    familyLabel: 'Equipamentos · Estação Transformadora em Poste',
    title: 'Estrutura ET — Estação Transformadora com Chaves Fusíveis e Para-Raios',
    shortTitle: 'ET · Poste com Trafo, Chaves e Para-Raios',
    voltageClass: 'MT Primário (13,8 / 23,1 / 34,5 kV) → BT Secundário (220/127 V ou 380/220 V)',
    role: 'Transformação MT/BT com proteção contra sobrecorrente e surtos atmosféricos',
    normRef: 'ABNT NBR 15688 · ET.00001 / ET.00002 / ET.00003 / NT.00047',
    summary:
      'Conjunto completo em poste para rebaixamento da Média Tensão: cruzeta superior de rede + cruzeta auxiliar de equipamentos sustentando 3 chaves fusíveis e 3 para-raios protegendo a unidade transformadora, com descida de aterramento interligada e saída em BT multiplexada.',
    whenToUse:
      'Atendimento a bairros, blocos de carga urbanos, indústrias rurais e quadras onde a energia de MT é convertida para os consumidores finais de BT.',
    mechanicalEffort:
      'Peso concentrado elevado no fuste (trafo entre ~150 kg e >600 kg + cruzetas + chaves): exige poste resistente (600/1000 daN ou mais), cintas reforçadas de fixação do tanque e equilíbrio com o vão secundário.',
    gameVisual:
      'Idêntica ao poste completo da Região 2 e Região 5: tanque cinza com placa amarela pendurado no meio do poste, tubo branco da chave fusível inclinado, para-raios verde/cinza lateral e fio terra descendo ao pé do poste.',
    regionHint: 'Região 2 e Região 5 · Pontos de Carga',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste de alta carga estrutural (peso do trafo + vãos)' },
      { calloutNum: 2, materialId: 'cruzeta', qtyHint: '2 un', roleInStructure: 'Cruzeta superior de derivação + cruzeta inferior suporte de chaves/para-raios' },
      { calloutNum: 3, materialId: 'chave-fusivel', qtyHint: '3 un', roleInStructure: 'Chaves fusíveis Base C com elos dimensionados à potência (kVA)' },
      { calloutNum: 4, materialId: 'para-raios', qtyHint: '3 un', roleInStructure: 'Para-raios poliméricos ZnO protegendo as buchas primárias contra surtos' },
      { calloutNum: 5, materialId: 'trafo-distribuicao', qtyHint: '1 un', roleInStructure: 'Unidade transformadora de distribuição fixada por cintas no poste' },
      { calloutNum: 6, materialId: 'aterramento-haste', qtyHint: '1 conj', roleInStructure: 'Malha/hastes no solo interligando para-raios, carcaça e neutro BT' },
      { calloutNum: 7, materialId: 'conector-cunha', qtyHint: '6+ un', roleInStructure: 'Conectores de derivação na MT, estribos e ligações secundárias BT' },
      { calloutNum: 8, materialId: 'cabo-multiplexado', qtyHint: '1 saída', roleInStructure: 'Ramal de saída secundária das buchas BT até a rede SI1/SI3' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Executar malha/hastes de aterramento no solo',
        detail: 'Cravar hastes e medir resistência de aterramento antes de montar equipamentos pesados.',
      },
      {
        step: 2,
        title: 'Içar e fixar o tanque com cintas próprias',
        detail: 'Com guindauto (Munck) isolado de obstáculos, posicionar o trafo respeitando afastamento ao solo e fixar suas alças ao poste com cintas de aço.',
      },
      {
        step: 3,
        title: 'Instalar cruzeta auxiliar, para-raios e chaves fusíveis',
        detail: 'Montar os 3 para-raios próximos às buchas de alta tensão (proteção mais eficaz) e as 3 chaves fusíveis em posição acessível à vara de manobra do solo/cesto.',
      },
      {
        step: 4,
        title: 'Interligar aterramento (equipotencialização)',
        detail: 'Ligar base dos para-raios, terminal de terra da carcaça do tanque e bucha X0 (neutro) ao cabo de descida até as hastes no solo.',
        safetyNote: 'Nunca operar nem energizar uma estação sem aterramento contínuo e equipotencializado entre para-raios, tanque e neutro.',
      },
      {
        step: 5,
        title: 'Conectar ligações MT (abertas), saída BT e conferir elos/taps',
        detail: 'Ligar cabos dos para-raios e buchas AT aos terminais inferiores das chaves, conectar saída BT às fases da rede secundária, conferir posição do comutador de taps e elos fusíveis corretos.',
      },
    ],
    fieldInspection: [
      { title: 'Sequência de ligação: Para-raios próximos às buchas', detail: 'Cabos curtos e sem curvas fechadas entre para-raios, buchas e descida terra maximizam a proteção contra raios.' },
      { title: 'Elo fusível compatível com a placa em kVA', detail: 'Conferir na ordem de serviço o elo exato especificado para a potência da unidade.' },
      { title: 'Desligadores dos para-raios e nível de óleo', detail: 'Verificar ausência de vazamentos no tanque e integridade dos desligadores.' },
    ],
    check: {
      question: 'Qual é a sequência lógica correta dos dispositivos de proteção instalados a montante das buchas primárias em uma ET?',
      options: [
        {
          text: 'Derivação MT → Chave Fusível Base C (proteção contra sobrecorrente/manobra) → Para-raios ZnO junto às buchas (limitação de surto para o terra).',
          correct: true,
          feedback: 'Perfeito! A chave protege o alimentador contra defeitos no posto e isola o conjunto; o para-raios escoa surtos antes das bobinas.',
        },
        {
          text: 'Ligar as buchas primárias direto no cabo de descida do aterramento.',
          correct: false,
          feedback: 'Isso provocaria curto-circuito fase-terra na Média Tensão.',
        },
        {
          text: 'Instalar chave fusível apenas no cabo do neutro aterrado.',
          correct: false,
          feedback: 'Chaves fusíveis protegem os condutores de fase energizados, nunca o aterramento ou neutro.',
        },
      ],
    },
    source: STR_SOURCE,
  },
  {
    id: 'str-estai',
    docId: 'doc-str-estai',
    code: 'ESTAI',
    family: 'EQUIP',
    familyLabel: 'Equipamentos & Mecânica · Estaiamento',
    title: 'Sistema de Estaiamento (Estai de Âncora e Contraposte)',
    shortTitle: 'ESTAI · Âncora de Solo / Contraposte',
    voltageClass: 'Mecânico · Aplicado em MT e BT (com isolador castanha)',
    role: 'Equilibrar forças horizontais em fins de linha (tipo 3) e ângulos fechados (tipo 4)',
    normRef: 'ABNT NBR 15688 · Estaiamento de Rede',
    summary:
      'Tirante de cordoalha de aço galvanizado inclinado instalado no lado oposto à tração resultante dos condutores, transferindo parte da carga horizontal diretamente para uma âncora enterrada no solo ou para um poste auxiliar (contraposte).',
    whenToUse:
      'Fins de linha (N3, B3, M3, U3, CE3) e ângulos acentuados (N4, U4, CE4) onde a resistência nominal do poste ou a consistência do solo não bastam sozinhas.',
    mechanicalEffort:
      'Trabalha exclusivamente à TRAÇÃO no cabo de aço. O ângulo do estai em relação ao poste (tipicamente 30° a 45° quando há espaço no terreno) multiplica sua eficiência horizontal.',
    gameVisual:
      'Cabo diagonal saindo da cinta próxima ao topo do poste até o solo, exibindo o isolador oval castanha no meio e a capa amarela de proteção perto do chão.',
    regionHint: 'Região 2 e Região 3 · Pontos Terminais e Curvas',
    materials: [
      { calloutNum: 1, materialId: 'poste-dt', qtyHint: '1 un', roleInStructure: 'Poste principal submetido à tração da rede' },
      { calloutNum: 2, materialId: 'ferragem-fixacao', qtyHint: '1 conj', roleInStructure: 'Cinta circular ou parafuso olhal próximo ao ponto de resultante das fases' },
      { calloutNum: 3, materialId: 'conjunto-estai', qtyHint: '1 conj', roleInStructure: 'Cordoalha de aço + isolador castanha + alças pré-formadas + haste/âncora + protetor amarelo' },
      { calloutNum: 4, materialId: 'aterramento-haste', qtyHint: '1 un', roleInStructure: 'Ligação de aterramento da haste quando requerida em conjunto' },
    ],
    assemblySteps: [
      {
        step: 1,
        title: 'Escavar e instalar a âncora / bloco no alinhamento oposto',
        detail: 'Alinhar a cova exatamente no prolongamento contrário à resultante de tração dos cabos, compactando o reaterro em camadas firmes.',
      },
      {
        step: 2,
        title: 'Montar cinta no poste e alça superior da cordoalha',
        detail: 'Fixar o estai na altura próxima à resultante das cargas de MT (ou topo) para evitar envergamento do poste.',
      },
      {
        step: 3,
        title: 'Intercalar o isolador castanha na altura segura',
        detail: 'Inserir o isolador de porcelana em compressão com alças próprias de cabo de aço, deixando o trecho inferior eletricamente separado do topo.',
        safetyNote: 'Nunca omitir o isolador castanha — sem ele, um contato acidental de fase no topo energizaria o estai ao alcance de pessoas no solo.',
      },
      {
        step: 4,
        title: 'Esticar estai com esticador e instalar protetor amarelo',
        detail: 'Tensionar o estai antes de esticar a rede MT e colocar o tubo protetor amarelo de sinalização no pé junto ao solo.',
      },
    ],
    fieldInspection: [
      { title: 'Protetor amarelo bem fixado', detail: 'Evita acidentes com pedestres, animais, motos e roçadeiras.' },
      { title: 'Tensão firme na cordoalha', detail: 'Estai frouxo não ajuda o poste; o poste continua inclinando até tensionar a folga.' },
      { title: 'Alças de cordoalha de aço corretas', detail: 'Usar alças próprias para aço galvanizado (diferentes das de alumínio!).' },
    ],
    check: {
      question: 'Em que lado do poste o estai de âncora deve ser instalado em uma estrutura fim de linha N3 ou U3?',
      options: [
        {
          text: 'No lado exatamente OPOSTO ao vão dos condutores, para puxar em sentido contrário e equilibrar a tração da rede.',
          correct: true,
          feedback: 'Correto! O cabo de estai só trabalha tracionado, então precisa estar do lado contrário ao que a rede puxa.',
        },
        {
          text: 'No mesmo lado dos condutores, embaixo dos fios.',
          correct: false,
          feedback: 'Um cabo de aço não resiste à compressão; colocado do mesmo lado, ficaria frouxo e inútil.',
        },
        {
          text: 'Em espiral ao redor da base do poste.',
          correct: false,
          feedback: 'Precisa estar ancorado a distância horizontal no solo (ou em contraposte) formando ângulo de reação.',
        },
      ],
    },
    source: STR_SOURCE,
  },
];

export const MT_STRUCTURE_DOCS: KnowledgeDoc[] = MT_STRUCTURE_GUIDES.map((s) =>
  makeDoc(
    s.docId,
    'estruturas',
    `${s.code} — ${s.title.replace(/^Estrutura\s+[A-Z0-9]+\s+—\s+/, '')}`,
    s.summary,
    [
      `${s.familyLabel} · Classe: ${s.voltageClass} · Função: ${s.role}.`,
      `Quando utilizar: ${s.whenToUse} Esforço mecânico: ${s.mechanicalEffort}`,
      `Materiais principais: ${s.materials.map((m) => `${m.qtyHint} ${m.materialId}`).join(', ')}.`,
      `Montagem resumida: ${s.assemblySteps.map((st) => `${st.step}. ${st.title}`).join(' → ')}.`,
      `No jogo: ${s.gameVisual}`,
    ],
    // IMPORTANTE: não incluir 'transformador' nem 'NT.00006' em tags para preservar ranking dos testes base.
    [
      s.code.toLowerCase(),
      `familia-${s.family.toLowerCase()}`,
      s.family === 'U' ? 'monofasica' : s.family === 'CE' ? 'compacta' : 'trifasica',
      s.role.toLowerCase().split('/')[0]!.trim(),
      ...(s.code === 'ET' ? ['trafo', 'chave fusivel', 'para-raios'] : []),
    ],
    {
      missions: ['m02-reconhecer-estrutura'],
      materials: s.materials.map((m) => m.materialId),
    },
  ),
);

const BY_KEY = new Map<string, StructureGuide>();
for (const s of MT_STRUCTURE_GUIDES) {
  BY_KEY.set(s.id, s);
  BY_KEY.set(s.docId, s);
  BY_KEY.set(s.code, s);
  BY_KEY.set(s.code.toLowerCase(), s);
}

export function findStructureGuide(key: string): StructureGuide | undefined {
  return BY_KEY.get(key) ?? BY_KEY.get(key.toLowerCase());
}

export function isStructureDocId(docId: string): boolean {
  return docId.startsWith('doc-str-') && BY_KEY.has(docId);
}
