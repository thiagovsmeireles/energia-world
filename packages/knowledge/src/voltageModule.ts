import { makeDoc } from './docFactory';
import type { EquatorialQuickCheck } from './equatorial';
import type { KnowledgeDoc } from './types';

export type VoltageDiagramKind =
  | 'ohm-power'
  | 'voltage-levels'
  | 'three-phase'
  | 'power-triangle'
  | 'voltage-drop'
  | 'insulation-nbi'
  | 'step-touch'
  | 'nr10-zones';

export interface VoltageConcept {
  term: string;
  formula?: string;
  explanation: string;
}

export interface VoltageLesson {
  id: string;
  docId: string;
  code: string;
  title: string;
  subtitle: string;
  diagramKind: VoltageDiagramKind;
  summary: string;
  concepts: VoltageConcept[];
  practicalExamples: { title: string; scenario: string }[];
  safetyChecklist: { title: string; detail: string }[];
  check: EquatorialQuickCheck;
  regionHint: string;
  source: string;
}

const VOLT_SOURCE =
  'Módulo Didático de Tensão e Eletrotécnica ENERGIA WORLD · Base ABNT NBR 5410/14039, NR-10 e fundamentos de distribuição — material de estudo.';

export const VOLTAGE_LESSONS: VoltageLesson[] = [
  {
    id: 'ten-01',
    docId: 'doc-ten-01',
    code: 'TEN-01',
    title: 'Tensão Elétrica (DDP), Corrente, Resistência e Lei de Ohm',
    subtitle: 'Grandezas fundamentais que explicam o funcionamento de qualquer rede',
    diagramKind: 'ohm-power',
    summary:
      'Entenda o que é tensão elétrica (diferença de potencial em Volts), corrente elétrica (fluxo de cargas em Ampères), resistência/impedância (Ohms) e como a Lei de Ohm conecta as três grandezas.',
    concepts: [
      {
        term: 'Tensão Elétrica (V ou U — Volt [V])',
        formula: 'V = R × I',
        explanation:
          'É a força eletromotriz ou diferença de potencial (DDP) entre dois pontos capaz de impulsionar elétrons livres pelo circuito. Sem diferença de potencial entre dois pontos, não há corrente.',
      },
      {
        term: 'Corrente Elétrica (I — Ampère [A])',
        formula: 'I = V / R',
        explanation:
          'É o fluxo ordenado de cargas que atravessa a seção de um condutor por segundo. Na distribuição brasileira predomina Corrente Alternada (CA) senoidal a 60 Hz (inverte o sentido 120 vezes por segundo).',
      },
      {
        term: 'Resistência e Impedância (R e Z — Ohm [Ω])',
        formula: 'R = ρ × (L / S)',
        explanation:
          'Oposição à passagem de corrente. Quanto maior o comprimento (L) do alimentador ou menor a bitola/seção (S), maior a resistência e maior o aquecimento (Efeito Joule: P = R × I²). Em CA soma-se a reatância indutiva (Z = √(R² + X²)).',
      },
      {
        term: 'Valor Eficaz (RMS) vs. Pico',
        formula: 'Vpico = √2 × Vrms ≈ 1,414 × Vrms',
        explanation:
          'Uma tomada de 220 V eficazes atinge picos de ~311 V a cada ciclo; uma linha de 13,8 kV eficazes fase-fase tem tensão de pico ainda maior, exigindo isoladores compatíveis.',
      },
    ],
    practicalExamples: [
      {
        title: 'Por que fio fino aquece em conexão ruim?',
        scenario:
          'Um conector mal apertado eleva a resistência local R. Quando a corrente I passa, a potência dissipada em calor cresce com P = R × I², causando ponto quente e rompimento do jumper.',
      },
      {
        title: 'Por que pássaros pousam em um único fio sem levar choque?',
        scenario:
          'As duas patas estão praticamente no mesmo potencial elétrico (DDP ≈ 0 V). O choque ocorre quando há diferença de potencial entre duas partes do corpo (ex.: tocar fase e cruzeta aterrada, ou tocar duas fases).',
      },
    ],
    safetyChecklist: [
      { title: 'Tensão existe mesmo sem corrente circulando', detail: 'Um cabo energizado em aberto (chave aberta à frente) continua com tensão perigosa até a terra mesmo com corrente zero.' },
      { title: 'Retorno e indução', detail: 'Linhas desligadas próximas a circuitos paralelos energizados podem apresentar tensão induzida; confirmar ausência de tensão e aterrar sempre.' },
      { title: 'Instrumento correto para cada classe', detail: 'Multímetros comuns de BT jamais devem encostar em circuitos de Média Tensão; usar detectores de tensão MT específicos em vara isolada.' },
    ],
    check: {
      question: 'Se a tensão aplicada a uma carga resistiva dobra mantendo a mesma resistência, o que acontece com a corrente elétrica pela Lei de Ohm?',
      options: [
        {
          text: 'A corrente elétrica também dobra (I = V / R), pois corrente é diretamente proporcional à tensão.',
          correct: true,
          feedback: 'Exato! E a potência dissipada quadruplica, pois P = V² / R.',
        },
        {
          text: 'A corrente cai pela metade.',
          correct: false,
          feedback: 'A corrente cai pela metade se a resistência dobrar mantendo a tensão constante.',
        },
        {
          text: 'A resistência cai para zero automaticamente.',
          correct: false,
          feedback: 'Resistência é propriedade física do material/geometria (salvo aquecimento leve).',
        },
      ],
    },
    regionHint: 'Região 1 · Centro de Treinamento (Laboratório Básico)',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-02',
    docId: 'doc-ten-02',
    code: 'TEN-02',
    title: 'Classes e Níveis de Tensão no Sistema Elétrico (BT, MT e AT)',
    subtitle: 'Por que transmitimos e distribuímos em kV para depois rebaixar para 127/220 V',
    diagramKind: 'voltage-levels',
    summary:
      'Conheça a hierarquia das tensões do setor elétrico brasileiro: geração, transmissão em Alta/Extra-Alta Tensão (69 kV a 500+ kV), distribuição primária em Média Tensão (13,8 / 23,1 / 34,5 kV) e distribuição secundária em Baixa Tensão (127/220 V ou 220/380 V).',
    concepts: [
      {
        term: 'Baixa Tensão — BT (≤ 1.000 V CA)',
        formula: '127 / 220 V ou 220 / 380 V',
        explanation:
          'Chega aos padrões de entrada residenciais e comerciais pela rede multiplexada (SI1/SI3). Segurança crítica: 127/220 V já é suficiente para causar fibrilação ventricular fatal em contato direto!',
      },
      {
        term: 'Média Tensão — MT (1 kV a 36,2 kV típicos na distribuição)',
        formula: '13,8 kV · 23,1 kV · 34,5 kV',
        explanation:
          'Forma os alimentadores urbanos e rurais (estruturas N, B, M, U e CE). Leva blocos de potência de vários MVA por quilômetros até os transformadores de poste (ET).',
      },
      {
        term: 'Alta Tensão — AT (≥ 69 kV na subtransmissão/transmissão)',
        formula: '69 kV · 138 kV · 230 kV · 500 kV',
        explanation:
          'Interliga usinas e subestações regionais (Região 4). Nas subestações de distribuição, transformadores de potência rebaixam 69/138 kV para 13,8 kV ou 34,5 kV.',
      },
      {
        term: 'Por que elevar a tensão reduz perdas?',
        formula: 'I = P / (√3 · V · cosφ)  →  Perdas = 3 · R · I²',
        explanation:
          'Para transportar a mesma potência (ex.: 1 MW), multiplicar a tensão por 10 reduz a corrente por 10 e reduz as perdas térmicas nos cabos por 100 vezes (10²), permitindo cabos mais finos e econômicos.',
      },
    ],
    practicalExamples: [
      {
        title: 'Exemplo numérico: 138 kV → 13,8 kV → 220 V',
        scenario:
          'Na subestação da Região 4 entra 138 kV (corrente baixa para grande potência), sai em alimentadores 13,8 kV (estruturas N1/CE1 da Região 2) e no poste ET do bairro o trafo reduz para 220/127 V até as casas.',
      },
      {
        title: 'Por que regiões rurais extensas usam 34,5 kV?',
        scenario:
          'Em distâncias rurais longas, subir a MT de 13,8 kV para 34,5 kV reduz corrente e queda de tensão em mais de 6 vezes para a mesma carga.',
      },
    ],
    safetyChecklist: [
      { title: 'Nunca confundir faixa MT com BT no mesmo poste', detail: 'A cruzeta superior conduz kV (Média Tensão); a rede multiplexada abaixo conduz BT (127/220 V); telecomunicações ficam na faixa inferior.' },
      { title: 'Baixa Tensão não é inofensiva', detail: 'Estatisticamente, grande parte dos acidentes graves ocorre em BT por excesso de confiança e ausência de luvas isolantes classe 00/0.' },
      { title: 'Isolação do poste e ferragens', detail: 'Quanto maior a classe kV, maior a cadeia de isoladores (mais saias/discos) e maior a distância mínima exigida pela NR-10.' },
    ],
    check: {
      question: 'Qual é o principal motivo técnico pelo qual a energia percorre quilômetros em 13,8 kV ou 34,5 kV antes de ser reduzida para 220/127 V perto dos clientes?',
      options: [
        {
          text: 'Tensão mais alta permite transportar a mesma potência com corrente bem menor, reduzindo drasticamente as perdas térmicas (R × I²) e a queda de tensão nos cabos.',
          correct: true,
          feedback: 'Perfeito! Se distribuíssemos quilômetros em 127 V, os cabos seriam grossos como troncos e metade da energia viraria calor.',
        },
        {
          text: 'Porque os transformadores não funcionam em 220 V.',
          correct: false,
          feedback: 'O secundário do transformador justamente entrega 220/127 V ou 380/220 V na última ponta.',
        },
        {
          text: 'Porque 13,8 kV dispensa o uso de postes e isoladores.',
          correct: false,
          feedback: 'Pelo contrário: exige isolação reforçada compatível com kV.',
        },
      ],
    },
    regionHint: 'Região 4 · Subestação e Região 2 · Alimentadores',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-03',
    docId: 'doc-ten-03',
    code: 'TEN-03',
    title: 'Sistemas Monofásico, Bifásico e Trifásico — Estrela (Y) vs. Triângulo (Δ)',
    subtitle: 'Tensão de Fase (Vf), Tensão de Linha (Vl = √3 · Vf), defasagem 120° e papel do neutro',
    diagramKind: 'three-phase',
    summary:
      'Entenda por que a rede MT tem 3 fios (fases A, B, C defasadas de 120°) e como o transformador em Estrela Aterrada (Y) gera simultaneamente duas tensões utilizáveis no secundário BT (ex.: 127 V fase-neutro e 220 V fase-fase).',
    concepts: [
      {
        term: 'Sistema Trifásico Equilibrado (Fases A, B, C a 120°)',
        formula: 'Vl = √3 × Vf ≈ 1,732 × Vf',
        explanation:
          'As três senoides atingem seu pico deslocadas de 120° elétricos entre si. Por causa desse ângulo (soma vetorial), a tensão entre duas fases (Tensão de Linha Vl) vale 1,732 vezes a tensão entre fase e neutro (Tensão de Fase Vf).',
      },
      {
        term: 'Ligação Estrela com Neutro (Y aterrado)',
        formula: 'Vf = 127 V → Vl = 220 V  |  Vf = 220 V → Vl = 380 V',
        explanation:
          'Usada no secundário dos transformadores de distribuição: o ponto central comum forma o Neutro (aterrado na saída e em pontos da rede). Permite atender cargas monofásicas (F+N), bifásicas (2F+N) e trifásicas (3F+N).',
      },
      {
        term: 'Ligação Triângulo / Delta (Δ)',
        formula: '3 condutores (sem neutro físico interno)',
        explanation:
          'Muito usada no enrolamento primário (13,8 kV) dos transformadores trifásicos em postes (3 chaves fusíveis, 3 fases N1). Cada bobina primária recebe a tensão cheia de linha (13,8 kV).',
      },
      {
        term: 'Rede Monofásica / Bifásica (Família U)',
        formula: '1 fase + retorno (MRT) ou 2 fases MT',
        explanation:
          'Em ramais rurais U1–U4 leva-se apenas 1 fase (com tensão fase-neutro/terra: 7,96 kV em sistema 13,8 kV Y-aterrado) ou 2 fases até o trafo rural.',
      },
    ],
    practicalExamples: [
      {
        title: 'Por que 127 V + 127 V dão 220 V e NÃO 254 V?',
        scenario:
          'Porque as duas fases estão defasadas de 120° no tempo (e não 180°)! A soma vetorial dá 127 × √3 = 220 V. Já em redes monofásicas 2 fios derivadas de trafo centro-taps rural 127/254 V (180°), fase-fase soma 254 V.',
      },
      {
        title: 'O perigo do Neutro Rompido em circuito trifásico BT',
        scenario:
          'Se o neutro se rompe em um ramal com cargas desequilibradas entre as fases A e B, o ponto neutro flutua e pode mandar >180 V em tomadas 127 V de uma casa e <80 V em outra, queimando equipamentos!',
      },
    ],
    safetyChecklist: [
      { title: 'Nunca abrir neutro sob carga sem by-pass/desligamento', detail: 'Interromper o neutro com cargas ligadas provoca sobretensão severa nas unidades consumidoras.' },
      { title: 'Conferir relação do padrão regional (127/220 V vs. 220/380 V)', detail: 'Cada concessionária/estado tem padrão secundário definido em NT.00001; sempre confirmar com aparelho.' },
      { title: 'Sequência de fases (A-B-C)', detail: 'Em redes trifásicas com motores ou interligações de circuitos, inverter duas fases inverte a rotação ou fecha curto em paralelo!' },
    ],
    check: {
      question: 'Em uma rede secundária Estrela (Y) com tensão de fase de 220 V (fase-neutro), qual é a tensão entre duas fases diferentes (tensão de linha)?',
      options: [
        {
          text: 'Aproximadamente 380 V (pois 220 V × √3 ≈ 381 V devido à defasagem de 120°).',
          correct: true,
          feedback: 'Correto! 220/380 V e 127/220 V seguem exatamente o fator √3 ≈ 1,732 do sistema trifásico.',
        },
        {
          text: 'Exatamente 440 V.',
          correct: false,
          feedback: '440 V seria o dobro (defasagem de 180°); em sistema trifásico a defasagem é 120° (× √3).',
        },
        {
          text: '127 V.',
          correct: false,
          feedback: '127 V é tensão fase-neutro de sistemas 127/220 V.',
        },
      ],
    },
    regionHint: 'Região 1 · Centro de Treinamento e Região 2 · Redes MT/BT',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-04',
    docId: 'doc-ten-04',
    code: 'TEN-04',
    title: 'Potência Ativa (kW), Reativa (kVAr), Aparente (kVA) e Fator de Potência',
    subtitle: 'O Triângulo de Potências e como cargas industriais carregam cabos e transformadores',
    diagramKind: 'power-triangle',
    summary:
      'Nem toda corrente elétrica que circula na rede gera trabalho útil: motores e reatores demandam potência reativa para seus campos magnéticos. Entenda P (kW), Q (kVAr), S (kVA) e o Fator de Potência (cos φ).',
    concepts: [
      {
        term: 'Potência Ativa (P — kW)',
        formula: 'P = √3 × V × I × cos φ',
        explanation:
          'Parcela que realiza trabalho real: iluminação, aquecimento, movimento mecânico nos motores e calor.',
      },
      {
        term: 'Potência Reativa (Q — kVAr)',
        formula: 'Q = √3 × V × I × sen φ',
        explanation:
          'Energia que vai e volta entre a rede e os campos magnéticos (motores, transformadores) ou elétricos (capacitores). Não vira trabalho útil, mas consome capacidade dos cabos!',
      },
      {
        term: 'Potência Aparente (S — kVA)',
        formula: 'S = √(P² + Q²) = √3 × V × I',
        explanation:
          'Potência total que a rede, chaves e transformadores precisam suportar. É por isso que placas de transformadores vêm em kVA (ex.: 45 kVA, 75 kVA, 112,5 kVA).',
      },
      {
        term: 'Fator de Potência (FP = P / S = cos φ)',
        formula: 'Referência regulatória: FP ≥ 0,92',
        explanation:
          'Quanto mais próximo de 1,0, menor a corrente necessária para entregar a mesma potência ativa P e menores as perdas na rede.',
      },
    ],
    practicalExamples: [
      {
        title: 'Banco de Capacitores no alimentador',
        scenario:
          'Instalando capacitores em paralelo em redes com muitos motores indutivos, compensa-se a potência reativa Q localmente, reduzindo a corrente que vem da subestação e melhorando o perfil de tensão.',
      },
      {
        title: 'Sobrecarga de transformador mesmo com baixo kW',
        scenario:
          'Um trafo de 75 kVA com Fator de Potência muito baixo (ex.: 0,70) já atinge 100% da corrente nominal entregando apenas 52,5 kW úteis!',
      },
    ],
    safetyChecklist: [
      { title: 'Capacitores mantêm carga CC após desligamento', detail: 'Bancos de capacitores MT armazenam energia letal mesmo fora da rede — aguardar tempo de descarga por resistores internos e curto-circuitar antes de tocar.' },
      { title: 'Não abrir circuito sob alta corrente indutiva sem dispositivo próprio', detail: 'Cargas indutivas geram arco elétrico persistente na abertura; usar loadbuster em chaves não preparadas para abertura em carga.' },
      { title: 'Conferir placa em kVA no projeto', detail: 'Sempre comparar demanda prevista em kVA com a potência nominal do transformador.' },
    ],
    check: {
      question: 'Se um grupo de motores consome 40 kW ativos com Fator de Potência baixo (0,80), qual é a potência aparente S que exige do transformador?',
      options: [
        {
          text: '50 kVA (pois S = P / FP = 40 / 0,80 = 50 kVA, além de gerar 30 kVAr reativos).',
          correct: true,
          feedback: 'Perfeito! Triângulo clássico 3-4-5: 40 kW, 30 kVAr e 50 kVA.',
        },
        {
          text: '32 kVA.',
          correct: false,
          feedback: 'A potência aparente S é sempre maior ou igual à potência ativa P (P ≤ S).',
        },
        {
          text: '40 kVA exatamente.',
          correct: false,
          feedback: 'S = P somente quando FP = 1,0 (carga puramente resistiva).',
        },
      ],
    },
    regionHint: 'Região 4 · Subestação e Região 5 · Cargas Industriais',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-05',
    docId: 'doc-ten-05',
    code: 'TEN-05',
    title: 'Queda de Tensão, Bitola de Condutores e Regulação na Rede',
    subtitle: 'Por que o último cliente da ponta da linha sofre com tensão baixa no horário de pico',
    diagramKind: 'voltage-drop',
    summary:
      'À medida que a corrente percorre quilômetros de cabo até a extremidade do alimentador ou ramal secundário, parte da tensão é perdida na impedância da linha (ΔV = I · Z). Aprenda os fatores que agravam ou corrigem a queda de tensão.',
    concepts: [
      {
        term: 'Queda de Tensão na Linha (ΔV)',
        formula: 'ΔV% ∝ (Momento de Carga: kW · m) / V²',
        explanation:
          'A queda de tensão percentual cresce diretamente com a distância (m) e com a carga (kW/kVA), e cai drasticamente com o quadrado da tensão nominal (V²) e com o aumento da bitola do condutor.',
      },
      {
        term: 'Fatores que Reduzem a Queda de Tensão',
        formula: '↑ Bitola (mm²) · ↓ Comprimento · Equilibrar Fases',
        explanation:
          'Usar bitola maior reduz R; reequilibrar cargas entre fases A, B e C corta corrente de retorno no neutro BT; instalar outro trafo ou regulador de tensão no meio do alimentador divide os vãos longos.',
      },
      {
        term: 'Comutador de Taps do Transformador',
        formula: 'Ajuste típico ±2 × 2,5% (sem tensão)',
        explanation:
          'Permite compensar o perfil do trecho elevando levemente a tensão secundária em fins de ramal (com cautela para não gerar sobretensão em horário de carga leve/madrugada!).',
      },
    ],
    practicalExamples: [
      {
        title: 'Motor de poço rural não parte no fim da tarde',
        scenario:
          'Em ramal BT muito comprido e cabo fino, a corrente de partida do motor multiplica ΔV, derrubando a tensão abaixo do mínimo admissível (PRODIST Módulo 8). Solução de projeto: estender MT até perto da carga (U1/ET) ou reforçar cabo.',
      },
      {
        title: 'Desequilíbrio entre fases na rua',
        scenario:
          'Se dezenas de casas foram ligadas só na fase A do multiplexado enquanto B e C ficaram vazias, a fase A afunda em tensão e o neutro passa a conduzir corrente alta, dobrando a queda de tensão!',
      },
    ],
    safetyChecklist: [
      { title: 'Mudança de Tap exige trafo desenergizado', detail: 'Em transformadores de poste comuns, o comutador de taps só pode ser manobrado SEM tensão — girar em carga causa explosão do tanque!' },
      { title: 'Conexões frouxas simulam queda de tensão', detail: 'Antes de condenar o trafo ou bitola, checar conectores de derivação oxidados.' },
      { title: 'Conformidade com níveis de tensão (PRODIST)', detail: 'Manter atendimento dentro das faixas adequada/precária previstas em norma técnica vigente.' },
    ],
    check: {
      question: 'Qual medida reduz pela raiz o problema de queda de tensão em um ramal secundário BT muito longo (300+ metros) com carga crescendo?',
      options: [
        {
          text: 'Levar a Média Tensão (ex.: U1/N1) mais próximo do centro de carga ou reequilibrar/aumentar bitola conforme estudo elétrico.',
          correct: true,
          feedback: 'Correto! Encurtar a BT levando MT até o centro de carga é a solução estrutural clássica.',
        },
        {
          text: 'Trocar o elo fusível por um fio de cobre grosso.',
          correct: false,
          feedback: 'Elo não altera queda de tensão e improvisar fio de cobre elimina a proteção contra incêndio e explosão do trafo!',
        },
        {
          text: 'Colocar todas as casas na mesma fase para igualar.',
          correct: false,
          feedback: 'Concentrar tudo numa fase piora drasticamente a queda de tensão e sobrecarrega uma bobina só.',
        },
      ],
    },
    regionHint: 'Região 2 · Rede de Distribuição e Região 5 · Expansão',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-06',
    docId: 'doc-ten-06',
    code: 'TEN-06',
    title: 'Isolação Elétrica, NBI e Afastamento por Nível de Tensão',
    subtitle: 'Por que 34,5 kV exige isoladores maiores e distâncias maiores que 13,8 kV',
    diagramKind: 'insulation-nbi',
    summary:
      'O ar também conduz eletricidade quando o campo elétrico supera sua rigidez dielétrica (~30 kV/cm em ar seco). Conheça o Nível Básico de Isolamento (NBI), distância de escoamento na superfície dos isoladores e por que a geometria da rede cresce com a tensão.',
    concepts: [
      {
        term: 'Rigidez Dielétrica e Ruptura do Ar (Arco)',
        formula: 'Quanto maior o kV → maior distância segura fase-fase e fase-terra',
        explanation:
          'Mesmo sem encostar fisicamente no fio, aproximar uma peça metálica ou o corpo humano abaixo da distância crítica ioniza o ar e inicia um arco elétrico violento.',
      },
      {
        term: 'NBI — Nível Básico de Impulso Atmosférico',
        formula: 'Ex.: Classe 15 kV (NBI ~95–110 kV) · 36,2 kV (NBI ~170–200 kV)',
        explanation:
          'Capacidade dos isoladores, cruzetas e buchas de suportar surtos rápidos de raios e manobras sem perfuração ou descarga externa (flashover).',
      },
      {
        term: 'Distância de Escoamento (Saias do Isolador)',
        formula: 'Mais saias/discos em áreas litorâneas ou poluídas',
        explanation:
          'Salinidade, poeira e umidade formam caminho condutor na superfície do isolador. As saias dobram o caminho superficial (escoamento) evitando corrente de fuga e trilhamento.',
      },
    ],
    practicalExamples: [
      {
        title: 'Por que regiões de praia usam isoladores poliméricos maiores?',
        scenario:
          'A névoa salina reduz a isolação superficial da porcelana suja, causando centelhamento visível à noite e eventual quebra de isolador. Isoladores poliméricos hidrofóbicos com maior distância de escoamento mitigam esse efeito.',
      },
      {
        title: 'Comparando classe 15 kV vs. 36,2 kV',
        scenario:
          'Um bastão de ancoragem de 13,8 kV é visivelmente mais curto (menos saias) do que um bastão de 34,5 kV, cuja cruzeta e espaçamentos entre fases também são maiores.',
      },
    ],
    safetyChecklist: [
      { title: 'Umidade reduz distância de isolamento', detail: 'Em neblina, chuva leve ou ar salino, o ar e varas sujas conduzem com mais facilidade — respeitar regras climáticas de Linha Viva.' },
      { title: 'Limpeza de bastões e mantas isolantes', detail: 'Ferramentas isoladas contaminadas com poeira/umidade perdem rigidez dielétrica e devem ser testadas e limpas antes do uso.' },
      { title: 'Nunca misturar classe 15 kV em rede de 23,1 ou 34,5 kV', detail: 'Conferir a classe nominal gravada no isolador no ato da retirada no almoxarifado.' },
    ],
    check: {
      question: 'Por que isoladores de porcelana e poliméricos possuem diversas "saias" onduladas em vez de serem um cilindro liso?',
      options: [
        {
          text: 'Para aumentar a distância de escoamento superficial contra umidade, poeira e salinidade, mantendo regiões secas protegidas sob as abas.',
          correct: true,
          feedback: 'Correto! As saias alongam o caminho pela superfície e quebram a película contínua de água da chuva.',
        },
        {
          text: 'Para acumular água da chuva e esfriar o cabo.',
          correct: false,
          feedback: 'Pelo contrário: o formato em saia impede formação de filete contínuo de água conduzindo até o pino.',
        },
        {
          text: 'Somente para encaixar chaves de boca na montagem.',
          correct: false,
          feedback: 'As saias são estritamente dielétricas (distância de escoamento e queda de tensão superficial).',
        },
      ],
    },
    regionHint: 'Região 1 · Almoxarifado e Região 2 · Redes MT',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-07',
    docId: 'doc-ten-07',
    code: 'TEN-07',
    title: 'Tensão de Passo, Tensão de Toque, Arco Elétrico e Aterramento',
    subtitle: 'Por que um cabo caído no chão cria um "funil mortal" invisível ao redor',
    diagramKind: 'step-touch',
    summary:
      'Quando uma fase energizada toca o solo ou a carcaça de uma estrutura sem aterramento adequado, a corrente se espalha pelo terreno gerando gradientes perigosos de tensão na superfície do chão (Tensão de Passo) e entre objetos metálicos e o solo (Tensão de Toque).',
    concepts: [
      {
        term: 'Tensão de Passo (Up)',
        formula: 'DDP entre os dois pés separados (~1 metro) no solo',
        explanation:
          'Ao cair um cabo energizado no chão, o ponto de contato fica em kV e o potencial decai em anéis concêntricos pelo solo. Dar passos largos faz um pé ficar em potencial muito maior que o outro — corrente letal sobe por uma perna e desce pela outra!',
      },
      {
        term: 'Tensão de Toque (Ut)',
        formula: 'DDP entre a mão tocando uma estrutura e os pés no chão',
        explanation:
          'Ocorre quando alguém toca um poste, cerca metálica, estai sem isolador ou veículo energizado em contato com a rede enquanto está pisando no solo em potencial diferente.',
      },
      {
        term: 'Equipotencialização e Aterramento Temporário',
        formula: 'Toda a zona de trabalho no mesmo potencial (ΔV ≈ 0 V)',
        explanation:
          'Em Linha Morta, após desligar e testar ausência de tensão, instala-se o conjunto de aterramento temporário nos dois lados da tarefa (montante e jusante), unindo fases, neutro e terra para eliminar diferenças de potencial.',
      },
    ],
    practicalExamples: [
      {
        title: 'Cabo partido no chão — conduta de isolamento da área',
        scenario:
          'Jamais se aproxime de cabo rompido mesmo que não solte faíscas (pode haver religamento automático em segundos!). Isole o perímetro com distância segura e acione o Centro de Operações para bloqueio e desligamento.',
      },
      {
        title: 'Evacuação de emergência em veículo tocado por cabo MT',
        scenario:
          'Permanecer dentro da cabine se não houver incêndio. Se for inevitável sair (risco de fogo), jamais tocar simultaneamente na lataria e no solo (Tensão de Toque): saltar com os dois pés juntos e afastar-se em pequenos pulos ou arrastando os pés sem separar.',
      },
    ],
    safetyChecklist: [
      { title: 'Religadores automáticos religam sem aviso', detail: 'Um cabo silencioso no asfalto pode reenergizar após 1, 5 ou 15 segundos por religamento automático da subestação!' },
      { title: 'Cercas rurais cruzando redes MT', detail: 'Cercas metálicas devem ser seccionadas e aterradas conforme norma para não propagar tensão por quilômetros se um fio cair.' },
      { title: 'Tapete/botina isolante e equipotencialização', detail: 'Reduzem risco de choque em manobras de cubículos, painéis e aterramento temporário.' },
    ],
    check: {
      question: 'Por que nunca se deve correr normalmente perto de um cabo de Média Tensão caído no solo, mantendo os dois pés juntos se precisar se afastar em emergência?',
      options: [
        {
          text: 'Para evitar a Tensão de Passo: pés separados tocam pontos do solo em potenciais elétricos diferentes, fazendo corrente fatal atravessar as pernas.',
          correct: true,
          feedback: 'Correto! Pés juntos garantem que ambos estejam praticamente no mesmo potencial elétrico.',
        },
        {
          text: 'Para não assustar o religador da subestação.',
          correct: false,
          feedback: 'A preocupação física é o gradiente de potencial no solo (tensão de passo).',
        },
        {
          text: 'Porque o cabo funciona como ímã apenas quando se corre.',
          correct: false,
          feedback: 'O risco é o gradiente de potencial elétrico espalhado pela resistência do solo.',
        },
      ],
    },
    regionHint: 'Região 3 · Campo Operacional e Segurança',
    source: VOLT_SOURCE,
  },
  {
    id: 'ten-08',
    docId: 'doc-ten-08',
    code: 'TEN-08',
    title: 'Zonas de Risco / Controlada (NR-10) e Regras de Desenergização',
    subtitle: 'Distâncias de segurança, Linha Viva vs. Linha Morta e as 5 Regras de Ouro',
    diagramKind: 'nr10-zones',
    summary:
      'Relaciona diretamente o nível de tensão (kV) aos limites das Zonas de Risco e Zona Controlada (NR-10 conceitual) e consolida a diferença entre os métodos Linha Viva (energizado) e Linha Morta (desenergizado).',
    concepts: [
      {
        term: 'Zona de Risco vs. Zona Controlada (NR-10)',
        formula: 'Raio de segurança cresce proporcionalmente com a Tensão (kV)',
        explanation:
          'Ao redor de qualquer ponto energizado existe uma Zona de Risco interna (acesso estritamente restrito a trabalhadores autorizados com técnicas de Linha Viva e bloqueio/isolação adequada) envolvida por uma Zona Controlada externa, além da Zona Livre.',
      },
      {
        term: 'As Etapas da Desenergização Segura (Linha Morta)',
        formula: 'Seccionamento → Impedimento de Religamento → Constatação → Aterramento Temporário → Proteção/Sinalização',
        explanation:
          'Somente uma instalação que cumpriu todas as etapas formais de desenergização (seguidas pelo procedimento oficial da empresa e autorização do COD/COI) é considerada efetivamente desenergizada para trabalho seguro.',
      },
      {
        term: 'Trilha Linha Viva (Ao Contato / À Distância)',
        formula: 'Cesto aéreo isolado · Bastões isolantes · Mantas e EPIs ensaiados',
        explanation:
          'Execução com a rede energizada exige equipe especificamente qualificada, capacitada e autorizada em Linha Viva, bloqueio de religamento automático (quando aplicável pelo procedimento), cobertura isolante rigorosa e ferramental dielétrico ensaiado.',
      },
    ],
    practicalExamples: [
      {
        title: 'Por que o jogo separa equipes Linha Viva e Linha Morta?',
        scenario:
          'Uma atividade em Linha Morta que pula a constatação de ausência de tensão ou o aterramento temporário não está segura — qualquer retorno de gerador particular clandestino pode reenergizar o trecho!',
      },
      {
        title: 'Backfeed (realimentação por gerador de cliente ou microgeração)',
        scenario:
          'Mesmo com chave fusível aberta, um gerador mal interligado em uma fazenda ou loja pode elevar tensão de volta no transformador de 220 V para 13,8 kV na rede! Por isso o aterramento temporário nos dois lados é inegociável.',
      },
    ],
    safetyChecklist: [
      { title: 'Direito de recusa ativa', detail: 'Se faltar APR, autorização, bloqueio de religamento ou houver divergência em campo, parar imediatamente e acionar a supervisão.' },
      { title: 'Inspeção de cesto isolado e ferramentas', detail: 'Conferir laudo dielétrico em dia, ausência de trincas ou umidade antes da elevação.' },
      { title: 'Sinalização e isolamento da área no solo', detail: 'Cones, fitas zebradas e posicionamento seguro do caminhão protegem a equipe e terceiros.' },
    ],
    check: {
      question: 'Mesmo após abrir a chave seccionadora ou fusível da rede, por que ainda é obrigatório testar ausência de tensão e instalar o aterramento temporário antes de trabalhar em Linha Morta?',
      options: [
        {
          text: 'Para eliminar risco de energização acidental, retorno por geradores particulares (backfeed), cruzamento de circuitos ou tensão induzida.',
          correct: true,
          feedback: 'Perfeito! Apenas desligar nunca garante circuito morto — testar e aterrar temporariamente protege vidas.',
        },
        {
          text: 'Para economizar energia do alimentador.',
          correct: false,
          feedback: 'São barreiras de segurança vital contra retorno ou reenergização acidental.',
        },
        {
          text: 'Somente quando chove.',
          correct: false,
          feedback: 'A sequência completa de desenergização é obrigatória em qualquer condição climática.',
        },
      ],
    },
    regionHint: 'Região 1 · Sala de Supervisão e Centro de Treinamento',
    source: VOLT_SOURCE,
  },
];

export const VOLTAGE_DOCS: KnowledgeDoc[] = VOLTAGE_LESSONS.map((v) =>
  makeDoc(
    v.docId,
    'eletrotecnica',
    `${v.code} — ${v.title}`,
    v.summary,
    [
      v.subtitle,
      ...v.concepts.map((c) => `${c.term}${c.formula ? ` [${c.formula}]` : ''}: ${c.explanation}`),
      ...v.practicalExamples.map((e) => `Exemplo prático — ${e.title}: ${e.scenario}`),
    ],
    // IMPORTANTE: não incluir 'transformador' nem 'NT.00006' em tags.
    [
      v.code.toLowerCase(),
      'tensão',
      'eletrotécnica',
      'lei de ohm',
      ...(v.code === 'TEN-03' ? ['trifásico', 'estrela', 'triângulo'] : []),
      ...(v.code === 'TEN-08' ? ['nr-10', 'desenergização'] : []),
    ],
    {
      missions: ['m05-fundamentos'],
    },
  ),
);

const BY_KEY = new Map<string, VoltageLesson>();
for (const l of VOLTAGE_LESSONS) {
  BY_KEY.set(l.id, l);
  BY_KEY.set(l.docId, l);
  BY_KEY.set(l.code, l);
  BY_KEY.set(l.code.toLowerCase(), l);
}

export function findVoltageLesson(key: string): VoltageLesson | undefined {
  return BY_KEY.get(key) ?? BY_KEY.get(key.toLowerCase());
}

export function isVoltageDocId(docId: string): boolean {
  return docId.startsWith('doc-ten-') && BY_KEY.has(docId);
}
