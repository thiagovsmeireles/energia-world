import { makeDoc } from './docFactory';
import type { CategoryId, KnowledgeDoc } from './types';

export type EquatorialKind = 'NT' | 'ET';

export interface EquatorialFieldPoint {
  title: string;
  detail: string;
}

export interface EquatorialCheckOption {
  text: string;
  correct: boolean;
  feedback: string;
}

export interface EquatorialQuickCheck {
  question: string;
  options: EquatorialCheckOption[];
}

export interface EquatorialGuide {
  docId: string;
  code: string;
  kind: EquatorialKind;
  category: CategoryId;
  title: string;
  shortTitle: string;
  scope: string;
  regionHint: string;
  summary: string;
  highlights: string[];
  fieldPoints: EquatorialFieldPoint[];
  tags: string[];
  relatedMissions?: string[];
  relatedMaterials?: string[];
  relatedDocs?: string[];
  portalUrl: string;
  check: EquatorialQuickCheck;
}

const PORTAL = 'https://www.equatorialenergia.com.br';

/**
 * Acervo didático resumido a partir de títulos e escopos públicos das Normas Técnicas (NT)
 * e Especificações Técnicas (ET) do Grupo Equatorial Energia.
 * Não contém valores elétricos inventados nem substitui a norma oficial vigente.
 */
export const EQUATORIAL_GUIDES: EquatorialGuide[] = [
  {
    docId: 'doc-eqtl-nt00001',
    code: 'NT.00001.EQTL',
    kind: 'NT',
    category: 'redes',
    title: 'NT.00001.EQTL — Fornecimento de Energia Elétrica em Baixa Tensão',
    shortTitle: 'Fornecimento em Baixa Tensão',
    scope: 'Atendimento Individual · Rede Secundária (BT)',
    regionHint: 'Região 5 · Cidade em Expansão',
    summary:
      'Estabelece os critérios e padrões construtivos para ligação de unidades consumidoras individuais em baixa tensão nas distribuidoras do Grupo Equatorial.',
    highlights: [
      'Define o ponto de entrega, tipos de atendimento (aéreo ou subterrâneo conforme localidade) e organização do padrão de entrada.',
      'Orienta a compatibilidade entre ramal de ligação, poste/pontalete particular, caixa de medição, proteção e aterramento.',
      'Padroniza documentação e condições prévias para solicitação de ligação nova, alteração de carga ou vistoria.',
    ],
    fieldPoints: [
      {
        title: 'Visibilidade e acesso da medição',
        detail: 'Caixas de medição e proteção devem permanecer acessíveis, íntegras e sem obstruções na divisa prevista em padrão.',
      },
      {
        title: 'Continuidade do aterramento do padrão',
        detail: 'Conferir integridade visual da haste, conexões e eletroduto antes de liberar a inspeção do ponto de entrega.',
      },
      {
        title: 'Altura e ancoragem do ramal',
        detail: 'A fixação do ramal deve respeitar a estrutura indicada no projeto/padrão da unidade sem esforços anormais.',
      },
    ],
    tags: ['baixa tensão', 'bt', 'padrão de entrada', 'medição', 'ramal'],
    relatedMissions: ['m02-reconhecer-estrutura'],
    relatedMaterials: ['condutor', 'poste'],
    relatedDocs: ['doc-eqtl-nt00030', 'doc-eqtl-nt00047'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual é o foco principal da NT.00001.EQTL no atendimento ao consumidor?',
      options: [
        {
          text: 'Padronizar o fornecimento e o padrão de entrada de unidades individuais em baixa tensão.',
          correct: true,
          feedback: 'Correto! A NT.00001.EQTL trata dos critérios e padrões construtivos para atendimento individual em BT.',
        },
        {
          text: 'Definir arranjos de subestações de alta tensão até 138 kV.',
          correct: false,
          feedback: 'Subestações de alta tensão são tratadas especificamente na NT.00027.EQTL.',
        },
        {
          text: 'Substituir as especificações de postes de concreto no almoxarifado.',
          correct: false,
          feedback: 'Postes de concreto têm especificação própria (ET.00140); a NT.00001 foca o atendimento em BT.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00002',
    code: 'NT.00002.EQTL',
    kind: 'NT',
    category: 'redes',
    title: 'NT.00002.EQTL — Fornecimento de Energia Elétrica em Média Tensão',
    shortTitle: 'Fornecimento em Média Tensão',
    scope: 'Atendimento MT · 13,8 kV, 23,1 kV e 34,5 kV',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Fixa as exigências técnicas para conexão e entrada de energia de consumidores atendidos em média tensão (13,8 kV, 23,1 kV e 34,5 kV).',
    highlights: [
      'Abrange arranjos de subestações transformadoras de consumidor (aéreas ou abrigadas) e ponto de derivação na rede primária.',
      'Estabelece requisitos de proteção, medição em média ou baixa tensão, seccionamento e identificação de segurança.',
      'Detalha o fluxo de análise e aprovação de projeto elétrico particular junto à concessionária antes da execução.',
    ],
    fieldPoints: [
      {
        title: 'Projeto aprovado em mãos',
        detail: 'Qualquer execução de entrada em média tensão exige conferência contra o projeto previamente aprovado pela distribuidora.',
      },
      {
        title: 'Separação física e sinalização',
        detail: 'Cubículos, portas e áreas de transformação requerem placas de advertência e bloqueios previstos na norma.',
      },
      {
        title: 'Compatibilidade com a classe de tensão local',
        detail: 'Verificar se o alimentador da região opera em 13,8 kV, 23,1 kV ou 34,5 kV antes da especificação de equipamentos.',
      },
    ],
    tags: ['média tensão', 'mt', '13,8 kv', '23,1 kv', '34,5 kv', 'consumidor'],
    relatedMaterials: ['transformador', 'chave-fusivel', 'para-raios'],
    relatedDocs: ['doc-eqtl-nt00027', 'doc-eqtl-et021'],
    portalUrl: PORTAL,
    check: {
      question: 'O que a NT.00002.EQTL exige antes da execução de uma entrada consumidora em média tensão?',
      options: [
        {
          text: 'Análise e aprovação prévia do projeto pela distribuidora, compatível com a tensão local.',
          correct: true,
          feedback: 'Isso mesmo! Entradas em MT dependem de projeto aprovado e conformidade com a classe de tensão.',
        },
        {
          text: 'Apenas a instalação direta de um ramal secundário sem proteção.',
          correct: false,
          feedback: 'Atendimento em média tensão possui exigências próprias de proteção, seccionamento e projeto.',
        },
        {
          text: 'Exclusivamente levantamento topográfico rural.',
          correct: false,
          feedback: 'Topografia auxilia projetos (NT.00010), mas não substitui o projeto elétrico de entrada em MT.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00004',
    code: 'NT.00004.EQTL',
    kind: 'NT',
    category: 'projetos',
    title: 'NT.00004.EQTL — Empreendimentos de Múltiplas Unidades (EMUC)',
    shortTitle: 'Múltiplas Unidades (EMUC)',
    scope: 'Condomínios, Edifícios e Loteamentos',
    regionHint: 'Região 5 · Cidade em Expansão',
    summary:
      'Regulamenta o fornecimento de energia para edificações coletivas, condomínios e agrupamentos com múltiplas unidades consumidoras.',
    highlights: [
      'Organiza a disposição de quadros de medição agrupados, barramentos e proteção geral do empreendimento.',
      'Define critérios de acesso para leitura/inspeção, ventilação e segurança dos recintos de medição.',
      'Alinha responsabilidades entre empreendedor, projetista e concessionária na entrega da obra.',
    ],
    fieldPoints: [
      {
        title: 'Identificação individual das unidades',
        detail: 'Cada medidor e disjuntor deve possuir identificação clara e permanente correspondendo à unidade consumidora.',
      },
      {
        title: 'Centro de medição desobstruído',
        detail: 'Recintos coletivos precisam de espaço de circulação, iluminação e acesso desimpedido para inspeção.',
      },
      {
        title: 'Previsão de demanda global',
        detail: 'O projeto deve considerar cargas comuns, reserva técnica e eventual necessidade de transformação dedicada.',
      },
    ],
    tags: ['emuc', 'condomínio', 'edifício', 'medição agrupada', 'empreendimento'],
    relatedMissions: ['m09-interpretar-projeto'],
    relatedDocs: ['doc-eqtl-nt00001', 'doc-eqtl-nt00030'],
    portalUrl: PORTAL,
    check: {
      question: 'Em obras classificadas na NT.00004.EQTL (EMUC), qual cuidado é essencial nos quadros de medição?',
      options: [
        {
          text: 'Identificação permanente de cada unidade e acesso desobstruído para leitura e inspeção.',
          correct: true,
          feedback: 'Exato! Organização, acesso seguro e identificação evitam erros de ligação e falhas operacionais.',
        },
        {
          text: 'Dispensar identificação individual quando as caixas estiverem agrupadas.',
          correct: false,
          feedback: 'A ausência de identificação gera risco de troca de circuitos e dificulta manutenção.',
        },
        {
          text: 'Instalar os quadros em local fechado sem previsão de acesso técnico.',
          correct: false,
          feedback: 'A norma exige condições adequadas de acesso ao centro de medição.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00005',
    code: 'NT.00005.EQTL',
    kind: 'NT',
    category: 'projetos',
    title: 'NT.00005.EQTL — Critérios de Projetos de Redes de Distribuição',
    shortTitle: 'Critérios de Projetos de Rede',
    scope: 'Planejamento · Redes Aéreas MT e BT',
    regionHint: 'Região 5 · Cidade em Expansão',
    summary:
      'Define as diretrizes gerais de concepção, seleção de tecnologia e requisitos ambientais para projetos de extensão ou melhoria de redes de distribuição.',
    highlights: [
      'Orienta quando adotar rede convencional, multiplexada ou rede aérea compacta protegida.',
      'Considera graus de corrosividade atmosférica (litorânea, industrial, urbana, rural) na escolha de materiais.',
      'Padroniza apresentação de pranchas, memoriais, listas de materiais e compatibilização com interferências urbanas.',
    ],
    fieldPoints: [
      {
        title: 'Mapeamento de corrosividade',
        detail: 'Áreas litorâneas ou industriais pedem materiais e ferragens compatíveis com a severidade ambiental descrita no projeto.',
      },
      {
        title: 'Arborização e fachada predial',
        detail: 'Trechos arborizados ou estreitos direcionam o projeto para tecnologias protegidas/compactas com menor risco de toque.',
      },
      {
        title: 'Lista de materiais vinculada às estruturas',
        detail: 'Todo código estrutural da prancha deve fechar exatamente com a lista de retirada no almoxarifado.',
      },
    ],
    tags: ['projeto', 'critérios', 'corrosividade', 'extensão de rede', 'planejamento'],
    relatedMissions: ['m09-interpretar-projeto'],
    relatedDocs: ['doc-projetos-leitura', 'doc-eqtl-nt00006', 'doc-eqtl-nt00018'],
    portalUrl: PORTAL,
    check: {
      question: 'Por que a NT.00005.EQTL destaca a classificação de corrosividade do local no projeto?',
      options: [
        {
          text: 'Para selecionar ferragens, postes e condutores adequados à durabilidade exigida no ambiente.',
          correct: true,
          feedback: 'Correto! Ambientes salinos ou industriais exigem especificação adequada contra degradação precoce.',
        },
        {
          text: 'Apenas para definir a cor da pintura dos veículos da frota.',
          correct: false,
          feedback: 'A corrosividade ambiental impacta diretamente a especificação técnica da rede e dos materiais.',
        },
        {
          text: 'Para eliminar a necessidade de inspeção de materiais no almoxarifado.',
          correct: false,
          feedback: 'A conferência de materiais no almoxarifado continua indispensável antes da saída a campo.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00006',
    code: 'NT.00006.EQTL',
    kind: 'NT',
    category: 'estruturas',
    title: 'NT.00006.EQTL — Padrão de Estruturas Aéreas 13,8 kV e BT',
    shortTitle: 'Estruturas Aéreas 13,8 kV e BT',
    scope: 'Rede Convencional · 13,8 kV e Baixa Tensão',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Padroniza os desenhos e montagens de estruturas convencionais de rede aérea de distribuição em 13,8 kV (condutores nus) e baixa tensão.',
    highlights: [
      'Agrupa famílias de montagem primária: tangente, ângulo, ancoragem/fim de linha, derivação e equipamentos.',
      'Reúne padrões de rede secundária multiplexada e convencional, incluindo estaiamento e aterramentos associados.',
      'Diferencia montagens conforme níveis de corrosividade e aplicação em áreas urbanas ou rurais.',
    ],
    fieldPoints: [
      {
        title: 'Identificação correta da família estrutural',
        detail: 'Tangente, ancoragem e derivação usam combinações distintas de isoladores, cruzetas e ferragens.',
      },
      {
        title: 'Esforços mecânicos e estaiamento',
        detail: 'Mudanças de direção e fins de linha demandam atenção especial à ancoragem prevista na prancha.',
      },
      {
        title: 'Compatibilidade com o almoxarifado',
        detail: 'Consultar a lista padrão da estrutura na norma antes de separar isoladores, pinos e conectores.',
      },
    ],
    tags: ['13,8 kv', 'estrutura', 'cruzeta', 'convencional', 'bt', 'poste'],
    relatedMissions: ['m02-reconhecer-estrutura'],
    relatedMaterials: ['poste', 'cruzeta', 'isolador', 'condutor'],
    relatedDocs: ['doc-estrutura-componentes', 'doc-eqtl-nt00018', 'doc-eqtl-et140-142'],
    portalUrl: PORTAL,
    check: {
      question: 'O que a NT.00006.EQTL organiza para equipes de projeto e construção em 13,8 kV?',
      options: [
        {
          text: 'Desenhos padronizados e listas de montagem de estruturas convencionais primárias e secundárias.',
          correct: true,
          feedback: 'Perfeito! Ela é a referência principal de estruturas convencionais de 13,8 kV e baixa tensão.',
        },
        {
          text: 'Regras exclusivas para geração solar residencial.',
          correct: false,
          feedback: 'A conexão de micro e minigeração distribuída é tratada na NT.00020.EQTL.',
        },
        {
          text: 'Procedimentos de telemetria de telecomunicações sem relação com postes.',
          correct: false,
          feedback: 'A NT.00006 trata especificamente de estruturas de distribuição aérea elétrica.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00010',
    code: 'NT.00010.EQTL',
    kind: 'NT',
    category: 'projetos',
    title: 'NT.00010.EQTL — Serviços Topográficos para Redes e Linhas',
    shortTitle: 'Serviços Topográficos',
    scope: 'Levantamento de Campo · Georreferenciamento',
    regionHint: 'Região 3 · Campo Operacional',
    summary:
      'Estabelece os requisitos técnicos para execução de levantamentos topográficos destinados a projetos de redes e linhas de distribuição.',
    highlights: [
      'Define critérios de levantamento planialtimétrico, georreferenciamento e amarração a marcos oficiais.',
      'Orienta o registro fiel de travessias, benfeitorias, cercas, árvores e interferências ao longo do traçado.',
      'Padroniza cadernetas, plantas topográficas e memoriais descritivos entregues para a engenharia.',
    ],
    fieldPoints: [
      {
        title: 'Registro completo de interferências',
        detail: 'Omissões de obstáculos (outras redes, acessos, cursos d’água) geram retrabalho na locação dos postes.',
      },
      {
        title: 'Piqueteamento e marcos visíveis',
        detail: 'Pontos locados em campo devem corresponder exatamente às coordenadas da planta de projeto.',
      },
      {
        title: 'Segurança no acesso a propriedades',
        detail: 'Atividades em campo rural ou faixas de domínio exigem planejamento de deslocamento e comunicação prévia.',
      },
    ],
    tags: ['topografia', 'georreferenciamento', 'traçado', 'campo', 'levantamento'],
    relatedMissions: ['m09-interpretar-projeto'],
    relatedDocs: ['doc-eqtl-nt00005'],
    portalUrl: PORTAL,
    check: {
      question: 'Por que o levantamento topográfico da NT.00010.EQTL registra interferências ao longo do traçado?',
      options: [
        {
          text: 'Para que o projeto preveja corretamente desvios, travessias e locação segura das estruturas.',
          correct: true,
          feedback: 'Exato! Dados fidedignos de campo evitam conflitos durante a construção da rede.',
        },
        {
          text: 'Apenas para calcular impostos prediais dos vizinhos.',
          correct: false,
          feedback: 'O objetivo técnico é subsidiar a locação e segurança da rede/linha projetada.',
        },
        {
          text: 'Para dispensar a leitura do projeto pela equipe executora.',
          correct: false,
          feedback: 'O projeto e as plantas resultantes continuam sendo documentos-chave na execução.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00016',
    code: 'NT.00016.EQTL',
    kind: 'NT',
    category: 'redes',
    title: 'NT.00016.EQTL — Compartilhamento de Infraestrutura Aérea',
    shortTitle: 'Compartilhamento de Postes',
    scope: 'Ocupação de Postes · Telecomunicações e Terceiros',
    regionHint: 'Região 5 · Cidade em Expansão',
    summary:
      'Disciplina o uso compartilhado de postes da rede de distribuição por prestadoras de telecomunicações e outros ocupantes autorizados.',
    highlights: [
      'Define a faixa de ocupação reservada à infraestrutura de terceiros, separada da zona elétrica de BT e MT.',
      'Exige identificação nos cabos, organização em reservas técnicas e ausência de amarrações improvisadas.',
      'Requer autorização formal e regularidade estrutural antes do lançamento de novos cabos nos postes.',
    ],
    fieldPoints: [
      {
        title: 'Separação entre faixa de energia e telecom',
        detail: 'Cabos de terceiros fora da faixa autorizada aumentam o risco durante intervenções na rede elétrica.',
      },
      {
        title: 'Esforço adicional no poste',
        detail: 'Excesso de cabos sem aprovação compromete a estabilidade mecânica das estruturas da rede.',
      },
      {
        title: 'Identificação de ocupantes',
        detail: 'Plaquetação correta agiliza notificações e manutenção coordenada na zona urbana.',
      },
    ],
    tags: ['compartilhamento', 'telecom', 'postes', 'faixa de ocupação', 'infraestrutura'],
    relatedMaterials: ['poste'],
    relatedDocs: ['doc-eqtl-nt00006', 'doc-eqtl-et140-142'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual princípio central garante segurança no compartilhamento de postes segundo a NT.00016.EQTL?',
      options: [
        {
          text: 'Ocupar apenas a faixa autorizada com projeto aprovado, respeitando o afastamento da rede elétrica.',
          correct: true,
          feedback: 'Isso mesmo! Organização, identificação e respeito às faixas evitam acidentes e sobrecarga mecânica.',
        },
        {
          text: 'Fixar cabos de comunicação junto às cruzetas de média tensão.',
          correct: false,
          feedback: 'Cabos de terceiros nunca devem invadir a área de energia elétrica da estrutura.',
        },
        {
          text: 'Dispensar identificação dos cabos para agilizar o lançamento.',
          correct: false,
          feedback: 'A norma exige identificação clara dos ocupantes regulares.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00018',
    code: 'NT.00018.EQTL',
    kind: 'NT',
    category: 'estruturas',
    title: 'NT.00018.EQTL — Redes de Distribuição Compactas',
    shortTitle: 'Redes Aéreas Compactas',
    scope: 'Rede Protegida · 13,8 kV, 23,1 kV e 34,5 kV',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Estabelece os padrões construtivos de redes aéreas compactas com condutores cobertos e espaçadores poliméricos em média tensão.',
    highlights: [
      'Aplica-se especialmente em áreas urbanas densas, corredores arborizados ou com restrição de espaço.',
      'Utiliza cabo mensageiro de sustentação, espaçadores losangulares, braços específicos e isoladores poliméricos.',
      'Contribui para reduzir desligamentos provocados por contato momentâneo de galhos e otimiza a faixa de montagem.',
    ],
    fieldPoints: [
      {
        title: 'Condutor coberto não é isolado para toque',
        detail: 'Apesar da cobertura protetora contra contatos eventuais de vegetação, trata-se de rede de média tensão energizada!',
      },
      {
        title: 'Alinhamento de espaçadores e anéis de amarração',
        detail: 'Componentes poliméricos devem estar corretamente encaixados e fixados conforme o arranjo da estrutura.',
      },
      {
        title: 'Compatibilidade dos acessórios',
        detail: 'Pinos, braços e conectores específicos da rede compacta diferem dos usados na rede nua convencional.',
      },
    ],
    tags: ['rede compacta', 'espaçador', 'cabo coberto', 'mensageiro', 'arborização'],
    relatedMissions: ['m02-reconhecer-estrutura'],
    relatedMaterials: ['poste', 'isolador', 'condutor'],
    relatedDocs: ['doc-eqtl-nt00006', 'doc-eqtl-et117-155'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual cuidado conceitual fundamental toda equipe deve lembrar sobre cabos cobertos de rede compacta?',
      options: [
        {
          text: 'Cabo coberto oferece proteção mecânica/operacional contra toques eventuais, mas NÃO substitui isolação plena nem libera toque manual.',
          correct: true,
          feedback: 'Excelente! Rede compacta continua sendo circuito de média tensão com todos os riscos elétricos associados.',
        },
        {
          text: 'Pode ser manuseado sem ferramentas ou procedimentos porque possui capa externa.',
          correct: false,
          feedback: 'Nunca! A cobertura não garante isolação segura ao contato humano.',
        },
        {
          text: 'Não utiliza postes nem sistema de sustentação por mensageiro.',
          correct: false,
          feedback: 'A rede compacta apoia-se em cabo mensageiro e espaçadores montados nos postes.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00020',
    code: 'NT.00020.EQTL',
    kind: 'NT',
    category: 'diagramas',
    title: 'NT.00020.EQTL — Conexão de Micro e Minigeração Distribuída (MMGD)',
    shortTitle: 'Geração Distribuída (MMGD)',
    scope: 'Acesso MMGD · Energia Solar / Paralelismo',
    regionHint: 'Região 5 · Cidade em Expansão',
    summary:
      'Define os procedimentos, requisitos técnicos e documentação para acesso de sistemas de micro e minigeração distribuída à rede da distribuidora.',
    highlights: [
      'Abrange geração fotovoltaica e demais fontes distribuídas conectadas em baixa ou média tensão.',
      'Estabelece requisitos de proteção contra ilhamento, inversão de fluxo e sincronismo seguro com a rede.',
      'Padroniza placas de advertência obrigatórias na entrada consumidora e diagrama unifilar para homologação.',
    ],
    fieldPoints: [
      {
        title: 'Atenção redobrada ao risco de retroalimentação',
        detail: 'Locais com MMGD possuem dupla fonte potencial (rede + geração local); placas de aviso alertam a equipe em campo.',
      },
      {
        title: 'Homologação antes da conexão em paralelo',
        detail: 'Nenhum sistema de geração pode operar em paralelo sem parecer/vistoria aprovada pela distribuidora.',
      },
      {
        title: 'Sinalização no padrão de entrada',
        detail: 'A conferência inclui verificar a existência da placa de advertência indicando geração própria.',
      },
    ],
    tags: ['mmgd', 'geração distribuída', 'solar', 'fotovoltaica', 'inversor', 'diagrama'],
    relatedDocs: ['doc-eqtl-nt00001', 'doc-eqtl-nt00002', 'doc-diagrama-unifilar'],
    portalUrl: PORTAL,
    check: {
      question: 'Por que a NT.00020.EQTL exige placa de advertência visível em unidades com geração distribuída?',
      options: [
        {
          text: 'Para alertar equipes de operação e manutenção sobre a existência de fonte própria de geração além da rede.',
          correct: true,
          feedback: 'Exato! A sinalização previne riscos ligados à presença de múltiplas fontes no ponto de entrega.',
        },
        {
          text: 'Apenas para fins de marketing ambiental na fachada.',
          correct: false,
          feedback: 'A placa tem função crítica de segurança e identificação operacional.',
        },
        {
          text: 'Para dispensar proteção contra ilhamento nos inversores.',
          correct: false,
          feedback: 'Funções de proteção e anti-ilhamento continuam obrigatórias na instalação.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00022',
    code: 'NT.00022.EQTL',
    kind: 'NT',
    category: 'estruturas',
    title: 'NT.00022.EQTL — Padrão de Estruturas Aéreas 23,1 kV e 34,5 kV',
    shortTitle: 'Estruturas Aéreas 23,1 / 34,5 kV',
    scope: 'Rede Convencional MT Superior · Urbana e Rural',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Padroniza estruturas de redes aéreas convencionais operando nas classes de tensão de 23,1 kV e 34,5 kV em áreas urbanas, rurais e de alta corrosividade.',
    highlights: [
      'Apresenta arranjos específicos para níveis de tensão maiores que 13,8 kV, refletindo em isoladores e geometria das cruzetas.',
      'Classifica estruturas por função mecânica (passagem, ângulo, ancoragem, equipamento e derivação).',
      'Orienta transição de materiais para regiões expostas a maior poluição ou salinidade.',
    ],
    fieldPoints: [
      {
        title: 'Não misturar materiais de 15 kV em redes 34,5 kV',
        detail: 'Isoladores, para-raios e chaves fusíveis precisam corresponder exatamente à classe de tensão do circuito.',
      },
      {
        title: 'Vãos rurais extensos e estaiamento',
        detail: 'Redes de 23,1/34,5 kV em áreas rurais frequentemente operam com vãos longos e esforços mecânicos elevados.',
      },
      {
        title: 'Conferência de ficha técnica na saída da equipe',
        detail: 'Checar a lista da estrutura específica da NT.00022 antes de embarcar ferragens no caminhão.',
      },
    ],
    tags: ['23,1 kv', '34,5 kv', 'estruturas', 'rural', 'urbana', 'média tensão'],
    relatedMaterials: ['poste', 'cruzeta', 'isolador'],
    relatedDocs: ['doc-eqtl-nt00006', 'doc-eqtl-nt00002'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual erro grave é evitado ao consultar especificamente a NT.00022.EQTL em redes de 34,5 kV?',
      options: [
        {
          text: 'Aplicar isoladores, chaves ou ferragens dimensionados apenas para 13,8 kV em uma rede de classe superior.',
          correct: true,
          feedback: 'Correto! Cada classe de tensão tem isolação, espaçamentos e equipamentos próprios.',
        },
        {
          text: 'Pintar o poste de uma cor diferente da padrão.',
          correct: false,
          feedback: 'A preocupação principal é compatibilidade elétrica, mecânica e de isolação da estrutura.',
        },
        {
          text: 'Instalar iluminação pública sem transformador.',
          correct: false,
          feedback: 'A NT.00022 trata do padrão estrutural de redes primárias em 23,1 kV e 34,5 kV.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00027',
    code: 'NT.00027.EQTL',
    kind: 'NT',
    category: 'diagramas',
    title: 'NT.00027.EQTL — Padrão Construtivo de Subestações de Alta Tensão',
    shortTitle: 'Subestações de Alta Tensão',
    scope: 'Subestações · 24,2 kV até 138 kV',
    regionHint: 'Região 4 · Subestação',
    summary:
      'Estabelece diretrizes e padrões para projetos construtivos, arranjos eletromecânicos e instalações de subestações com tensão primária até 138 kV.',
    highlights: [
      'Cobre setorização de pátio, barramentos, disjuntores, chaves seccionadoras, transformadores de potência e pórticos.',
      'Contempla casa de comando, painéis de proteção/controle, serviços auxiliares e malha de aterramento.',
      'Padroniza entregáveis civis e eletromecânicos para subestações novas ou ampliações.',
    ],
    fieldPoints: [
      {
        title: 'Leitura do diagrama unifilar antes de entrar no pátio',
        detail: 'Identificar setores energizados, disjuntores, seccionadoras e pontos de seccionamento visível no painel.',
      },
      {
        title: 'Acesso restrito e sinalização de áreas',
        detail: 'Subestações AT exigem cercamento, identificação de equipamentos por tag operacional e controle rigoroso de acesso.',
      },
      {
        title: 'Sistemas de proteção e alarme',
        detail: 'Painéis de relés e serviços auxiliares devem ser verificados apenas por profissionais qualificados e autorizados.',
      },
    ],
    tags: ['subestação', 'alta tensão', '138 kv', 'disjuntor', 'seccionadora', 'pátio'],
    relatedMissions: ['m10-subestacao'],
    relatedMaterials: ['transformador'],
    relatedDocs: ['doc-diagrama-unifilar', 'doc-eqtl-et021'],
    portalUrl: PORTAL,
    check: {
      question: 'No ENERGIA WORLD (Região 4 — Subestação), qual é a função didática ao observar os equipamentos descritos na NT.00027.EQTL?',
      options: [
        {
          text: 'Reconhecer transformadores, disjuntores, seccionadoras, painéis e sua correspondência no diagrama unifilar.',
          correct: true,
          feedback: 'Isso mesmo! Entender a arquitetura da subestação conecta o mapa físico ao diagrama.',
        },
        {
          text: 'Aprender a religar painéis sem autorização operacional.',
          correct: false,
          feedback: 'O jogo reforça que intervenções reais exigem autorização formal e qualificação.',
        },
        {
          text: 'Substituir a conferência de malha de aterramento por inspeção visual do muro.',
          correct: false,
          feedback: 'A malha de aterramento e a proteção fazem parte crítica dos requisitos de engenharia.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00030',
    code: 'NT.00030.EQTL',
    kind: 'NT',
    category: 'materiais',
    title: 'NT.00030.EQTL — Padrões Construtivos de Caixas de Medição e Proteção',
    shortTitle: 'Caixas de Medição e Proteção',
    scope: 'Materiais Padronizados · Poliméricas e Metálicas',
    regionHint: 'Região 1 · Vila Energia (Almoxarifado)',
    summary:
      'Define requisitos construtivos, ensaios, características mecânicas e de segurança das caixas destinadas a acomodar medidores e disjuntores.',
    highlights: [
      'Especifica materiais aceitos (poliméricos ou metálicos conforme aplicação), visor de leitura e locais de selagem/lacre.',
      'Prevê resistência mecânica, proteção contra intempéries e proteção contra acessos indevidos ao interior energizado.',
      'Serve como base para inspeção de recebimento no almoxarifado e homologação de modelos comerciais.',
    ],
    fieldPoints: [
      {
        title: 'Integridade do visor e pontos de lacre',
        detail: 'Caixas trincadas, sem tampa de proteção ou com pontos de selagem danificados devem ser segregadas na conferência.',
      },
      {
        title: 'Compatibilidade com o tipo de atendimento',
        detail: 'Monofásico, bifásico, trifásico ou agrupamento possuem compartimentos dimensionados conforme a norma.',
      },
      {
        title: 'Identificação do fabricante homologado',
        detail: 'Conferir marcação gravada no corpo da caixa com os modelos aprovados pela distribuidora.',
      },
    ],
    tags: ['caixa de medição', 'polimérica', 'disjuntor', 'lacre', 'almoxarifado'],
    relatedMissions: ['m03-conferencia-materiais'],
    relatedDocs: ['doc-eqtl-nt00001', 'doc-eqtl-nt00004'],
    portalUrl: PORTAL,
    check: {
      question: 'Durante uma conferência de caixa de medição da NT.00030.EQTL, o que deve motivar recusa imediata do item?',
      options: [
        {
          text: 'Trincas no invólucro, visor danificado, ausência de pontos de lacre ou divergência do modelo especificado.',
          correct: true,
          feedback: 'Correto! A caixa protege pessoas, equipamentos e integridade da medição contra intempéries e violações.',
        },
        {
          text: 'A caixa possuir visor transparente para leitura externa.',
          correct: false,
          feedback: 'O visor íntegro para leitura é justamente uma exigência funcional esperada.',
        },
        {
          text: 'Estar embalada no almoxarifado para separação da OS.',
          correct: false,
          feedback: 'Conferir embalagem e modelo faz parte da rotina normal do almoxarifado.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00037',
    code: 'NT.00037.EQTL',
    kind: 'NT',
    category: 'redes',
    title: 'NT.00037.EQTL — Rede Aérea 15 kV com Secundário Blindado (RSB)',
    shortTitle: 'Secundário Blindado (RSB)',
    scope: 'Tecnologia de Rede · Confiabilidade e Proteção',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Padroniza estruturas de rede aérea de distribuição 15 kV associadas a arquitetura com Secundário Blindado (RSB).',
    highlights: [
      'Integra transformadores/conjuntos de proteção dedicados à arquitetura blindada para melhoria de qualidade e redução de perdas.',
      'Define disposição de caixas de medição/proteção em nível elevado ou compartilhado e descida protegida dos condutores.',
      'Padroniza ferragens, suportes e aterramento próprios das estruturas com configuração RSB.',
    ],
    fieldPoints: [
      {
        title: 'Reconhecimento visual no campo',
        detail: 'Estruturas RSB apresentam caixas e proteções secundárias concentradas e blindagem nos condutores de descida.',
      },
      {
        title: 'Atenção aos pontos de bloqueio e sinalização',
        detail: 'Qualquer intervenção exige identificar o circuito associado e manter a integridade das blindagens e aterramentos.',
      },
      {
        title: 'Conferência específica de acessórios',
        detail: 'Ferragens de fixação de gabinetes e conectores blindados são específicos dessa família estrutural.',
      },
    ],
    tags: ['rsb', 'secundário blindado', '15 kv', 'confiabilidade', 'perdas'],
    relatedDocs: ['doc-eqtl-nt00006', 'doc-eqtl-nt00030'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual é o objetivo central da arquitetura RSB tratada na NT.00037.EQTL?',
      options: [
        {
          text: 'Elevar confiabilidade e segurança da rede secundária, reduzindo vulnerabilidades e perdas não técnicas.',
          correct: true,
          feedback: 'Exato! A configuração RSB protege o secundário e concentra pontos de controle na estrutura.',
        },
        {
          text: 'Substituir torres de transmissão de 500 kV.',
          correct: false,
          feedback: 'A norma aplica-se a redes de distribuição de 15 kV com secundário blindado.',
        },
        {
          text: 'Eliminar a necessidade de projeto para ligações em edifícios.',
          correct: false,
          feedback: 'Empreendimentos coletivos continuam seguindo a NT.00004.EQTL.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-nt00047',
    code: 'NT.00047.EQTL',
    kind: 'NT',
    category: 'seguranca',
    title: 'NT.00047.EQTL — Critérios e Padronização de Aterramento',
    shortTitle: 'Padronização de Aterramento',
    scope: 'Segurança e Proteção · Redes e Instalações',
    regionHint: 'Região 3 · Campo Operacional',
    summary:
      'Consolida critérios e padrões construtivos de aterramento aplicáveis às redes de distribuição aéreas, equipamentos de proteção e conexões associadas.',
    highlights: [
      'Descreve esquemas conceituais de aterramento de neutro, carcaças de equipamentos, para-raios e ferragens específicas.',
      'Padroniza disposição de hastes, condutores de descida, conexões e proteção mecânica contra danos ou furtos.',
      'Reforça o papel do aterramento no escoamento de surtos, atuação da proteção e segurança das pessoas.',
    ],
    fieldPoints: [
      {
        title: 'Inspeção visual do condutor de descida',
        detail: 'Descida rompida, solta ou com conexão oxidada compromete tanto a proteção dos equipamentos quanto a segurança.',
      },
      {
        title: 'Distinção entre aterramento permanente e temporário',
        detail: 'O aterramento fixo da estrutura NÃO dispensa análise de risco nem procedimentos específicos de aterramento temporário em Linha Morta.',
      },
      {
        title: 'Material compatível nas conexões',
        detail: 'Conectores e hastes seguem especificações próprias (como ET.00101) para evitar corrosão galvânica.',
      },
    ],
    tags: ['aterramento', 'neutro', 'haste', 'segurança', 'para-raios', 'proteção'],
    relatedMissions: ['m04-riscos-campo', 'm07-planejamento-lm'],
    relatedDocs: ['doc-eqtl-et101-102-147', 'doc-proc-linha-morta', 'doc-seg-direito-recusa'],
    portalUrl: PORTAL,
    check: {
      question: 'Se a equipe observar um condutor de descida de aterramento rompido no pé do poste, o que deve fazer?',
      options: [
        {
          text: 'Sinalizar a condição insegura, não improvisar e comunicar imediatamente ao responsável / centro de operação.',
          correct: true,
          feedback: 'Perfeito! Descida de aterramento rompida é condição de risco que exige controle e reparo normatizado.',
        },
        {
          text: 'Ignorar porque o transformador ou para-raios não depende de terra.',
          correct: false,
          feedback: 'Para-raios, neutros e carcaças dependem diretamente de aterramento íntegro para proteção.',
        },
        {
          text: 'Emendar com arame comum encontrado no terreno.',
          correct: false,
          feedback: 'Jamais improvisar materiais fora da especificação técnica em sistema de aterramento.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-et001-008',
    code: 'ET.00001 / ET.00008.EQTL',
    kind: 'ET',
    category: 'equipamentos',
    title: 'ET.00001 / ET.00008.EQTL — Transformadores de Distribuição (Óleo e Seco)',
    shortTitle: 'Especificação: Transformadores',
    scope: 'Equipamentos · Óleo Mineral (ET.00001) e Seco (ET.00008)',
    regionHint: 'Região 2 · Rede e Subestação',
    summary:
      'Especificam requisitos construtivos, ensaios, placa de identificação e acessórios de transformadores de distribuição imersos em óleo mineral e encapsulados a seco.',
    highlights: [
      'ET.00001.EQTL aplica-se a unidades imersas em óleo mineral isolante para uso externo/aéreo em poste ou plataforma.',
      'ET.00008.EQTL contempla transformadores a seco, típicos de subestações abrigadas e instalações internas com menor risco de incêndio.',
      'Definem exigências de buchas, ganchos de içamento, placa de dados indelével, aterramento do tanque e inspeções de fábrica.',
    ],
    fieldPoints: [
      {
        title: 'Conferência de placa no almoxarifado',
        detail: 'Checar potência, tensões nominais, frequência, número de série e integridade física das buchas antes da carga.',
      },
      {
        title: 'Sinais de vazamento ou trinca',
        detail: 'Em unidades a óleo, manchas no tanque, válvulas ou gaxetas indicam necessidade de segregação e inspeção.',
      },
      {
        title: 'Içamento apenas pelos pontos projetados',
        detail: 'Movimentação por guindauto utiliza exclusivamente os olhais de suspensão especificados no equipamento.',
      },
    ],
    tags: ['equatorial', 'et.00001', 'et.00008', 'oleo-mineral', 'seco', 'equipamento', 'especificacao'],
    relatedMissions: ['m03-conferencia-materiais'],
    relatedMaterials: ['transformador'],
    relatedDocs: ['doc-equip-transformador', 'doc-eqtl-nt00002'],
    portalUrl: PORTAL,
    check: {
      question: 'Onde costuma ser aplicado o equipamento especificado na ET.00008.EQTL (tipo seco) em comparação à ET.00001.EQTL (óleo mineral)?',
      options: [
        {
          text: 'Principalmente em subestações abrigadas e ambientes internos onde se busca reduzir risco ligado a líquido isolante inflamável.',
          correct: true,
          feedback: 'Correto! Unidades a seco são características de recintos abrigados/internos, enquanto as a óleo predominam em redes aéreas.',
        },
        {
          text: 'Apenas em cercas elétricas rurais.',
          correct: false,
          feedback: 'Ambas as especificações tratam de transformadores de distribuição de energia elétrica.',
        },
        {
          text: 'Exclusivamente dentro de caminhões de linha viva.',
          correct: false,
          feedback: 'São equipamentos da rede elétrica ou subestação, não ferramentas embarcadas.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-et002-003-177',
    code: 'ET.00002 / ET.00003 / ET.00177',
    kind: 'ET',
    category: 'equipamentos',
    title: 'ET.00002, ET.00003 e ET.00177.EQTL — Para-raios e Chave Fusível',
    shortTitle: 'Para-raios e Chave Fusível',
    scope: 'Proteção de Rede · MT, BT e Seccionamento',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Reúnem as especificações técnicas para para-raios de distribuição MT (ET.00002), chaves fusíveis base C (ET.00003) e para-raios de baixa tensão (ET.00177).',
    highlights: [
      'Para-raios MT e BT protegem equipamentos e redes contra sobretensões atmosféricas e de manobra.',
      'A chave fusível base C realiza proteção contra sobrecorrentes e permite seccionamento visível de ramais e equipamentos.',
      'Definem características dos invólucros poliméricos/porcelana, desligadores automáticos, suportes e ensaios tipo.',
    ],
    fieldPoints: [
      {
        title: 'Inspeção do desligador automático do para-raios',
        detail: 'Em campo, um desligador atuado (rabicho solto) sinaliza equipamento avariado para registro e substituição programada.',
      },
      {
        title: 'Cartucho e contatos da chave fusível',
        detail: 'Na conferência do almoxarifado, verificar alinhamento das molas de contato e integridade do tubo porta-fusível.',
      },
      {
        title: 'Não confundir proteção de MT com BT',
        detail: 'ET.00002 (MT) e ET.00177 (BT) possuem aplicações e níveis de isolação completamente distintos.',
      },
    ],
    tags: ['para-raios', 'chave fusível', 'base c', 'et.00002', 'et.00003', 'et.00177', 'proteção'],
    relatedMissions: ['m02-reconhecer-estrutura', 'm03-conferencia-materiais'],
    relatedMaterials: ['para-raios', 'chave-fusivel'],
    relatedDocs: ['doc-estrutura-componentes', 'doc-eqtl-nt00047'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual dupla de funções a chave fusível (ET.00003.EQTL) desempenha na rede de distribuição?',
      options: [
        {
          text: 'Proteção contra sobrecorrentes por elo fusível e possibilidade de seccionamento visível da derivação.',
          correct: true,
          feedback: 'Exato! Quando o cartucho abre, além de interromper faltas, cria uma abertura visível.',
        },
        {
          text: 'Transformar média tensão em baixa tensão no ramal.',
          correct: false,
          feedback: 'A transformação de nível de tensão é função do transformador de distribuição.',
        },
        {
          text: 'Medir o consumo mensal em quilowatt-hora do imóvel.',
          correct: false,
          feedback: 'A medição de consumo cabe ao medidor instalado na caixa padrão.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-et021',
    code: 'ET.00021.EQTL',
    kind: 'ET',
    category: 'equipamentos',
    title: 'ET.00021.EQTL — Subestação Blindada e Cubículos de Média Tensão',
    shortTitle: 'Subestação Blindada (Cubículos)',
    scope: 'Conjunto Metálico · Proteção, Manobra e Intertravamento',
    regionHint: 'Região 4 · Subestação',
    summary:
      'Especifica conjuntos de manobra e controle em invólucro metálico (subestações blindadas/cubículos) utilizados em instalações de média tensão.',
    highlights: [
      'Agrupa compartimentos isolados para barramento, disjuntor/chave de manobra, transformadores de medição e baixa tensão/relés.',
      'Exige intertravamentos mecânicos que impedem abertura de portas com compartimento energizado ou manobras indevidas.',
      'Preza por grau de proteção adequado contra poeira/umidade e alívio controlado de arco interno.',
    ],
    fieldPoints: [
      {
        title: 'Respeitar os intertravamentos de fábrica',
        detail: 'Se uma trava impedir a abertura de compartimento, nunca forçar: significa condição bloqueada por segurança.',
      },
      {
        title: 'Visores de inspeção e sinótico frontal',
        detail: 'Painéis trazem indicadores de estado aberto/fechado e sinóticos que devem coincidir com o diagrama da subestação.',
      },
      {
        title: 'Ambiente limpo e seco na sala de cubículos',
        detail: 'Umidade e poeira em compartimentos isolados comprometem o desempenho dielétrico ao longo do tempo.',
      },
    ],
    tags: ['et.00021', 'subestação blindada', 'cubículo', 'cabine', 'intertravamento'],
    relatedMissions: ['m10-subestacao'],
    relatedDocs: ['doc-eqtl-nt00027', 'doc-diagrama-unifilar'],
    portalUrl: PORTAL,
    check: {
      question: 'Para que servem os intertravamentos mecânicos descritos para conjuntos blindados na ET.00021.EQTL?',
      options: [
        {
          text: 'Bloquear sequências perigosas de manobra ou abertura de portas enquanto partes vivas estiverem energizadas.',
          correct: true,
          feedback: 'Perfeito! Intertravamentos são barreiras de projeto contra erro humano em cubículos blindados.',
        },
        {
          text: 'Aumentar a velocidade dos veículos no pátio externo.',
          correct: false,
          feedback: 'Intertravamentos protegem o operador durante manobras e acessos ao painel.',
        },
        {
          text: 'Substituir o uso de EPI em subestações.',
          correct: false,
          feedback: 'Barreiras mecânicas somam proteção, mas nunca dispensam EPI e autorização formal.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-et140-142',
    code: 'ET.00140 / ET.00142.EQTL',
    kind: 'ET',
    category: 'materiais',
    title: 'ET.00140 e ET.00142.EQTL — Postes Duplo T e Cruzetas de Concreto',
    shortTitle: 'Postes e Cruzetas de Concreto',
    scope: 'Estruturas Pré-Moldadas · Recebimento e Identificação',
    regionHint: 'Região 1 · Vila Energia (Almoxarifado)',
    summary:
      'Estabelecem requisitos técnicos para fabricação, marcação e inspeção de postes de concreto armado duplo T (ET.00140) e cruzetas de concreto armado (ET.00142).',
    highlights: [
      'Determinam gravações legíveis em baixo ou alto relevo (comprimento, carga nominal, fabricante, data e traço de engastamento).',
      'Definem limites visuais de acabamento, furos passantes desobstruídos e ausência de armadura exposta ou trincas estruturais.',
      'Orientam cuidados no empilhamento, transporte e içamento para evitar impactos e flechas excessivas.',
    ],
    fieldPoints: [
      {
        title: 'Conferência da placa/gravação no poste',
        detail: 'Altura nominal e esforço mecânico gravados no poste precisam bater exatamente com a Ordem de Serviço antes de sair.',
      },
      {
        title: 'Traço de engastamento e furação',
        detail: 'Checar integridade da marca de engastamento e alinhamento da furação para passagem das ferragens na montagem.',
      },
      {
        title: 'Armadura exposta ou lascamento severo',
        detail: 'Peças trincadas ou com ferragem aparente devem ser reprovadas na inspeção do pátio.',
      },
    ],
    tags: ['poste', 'cruzeta', 'duplo t', 'concreto', 'et.00140', 'et.00142'],
    relatedMissions: ['m03-conferencia-materiais', 'm02-reconhecer-estrutura'],
    relatedMaterials: ['poste', 'cruzeta'],
    relatedDocs: ['doc-eqtl-nt00006', 'doc-materiais-almox'],
    portalUrl: PORTAL,
    check: {
      question: 'O que o almoxarife e o encarregado devem conferir na gravação de um poste duplo T (ET.00140.EQTL)?',
      options: [
        {
          text: 'Se comprimento, resistência nominal, traço de engastamento e integridade do concreto conferem com a OS e estão legíveis.',
          correct: true,
          feedback: 'Exato! A identificação gravada garante que a estrutura correta seja levada para o esforço previsto em projeto.',
        },
        {
          text: 'Apenas se o poste está molhado pela chuva.',
          correct: false,
          feedback: 'A conferência técnica verifica especificações dimensionais, carga nominal e ausência de avarias.',
        },
        {
          text: 'Se a furação foi tampada com cimento antes da entrega.',
          correct: false,
          feedback: 'A furação padronizada deve permanecer limpa e desobstruída para montagem das ferragens.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-et101-102-147',
    code: 'ET.00101 / ET.00102 / ET.00147',
    kind: 'ET',
    category: 'materiais',
    title: 'ET.00101, ET.00102 e ET.00147.EQTL — Haste, Pré-formados e Conector Cunha',
    shortTitle: 'Haste, Pré-formados e Conector Cunha',
    scope: 'Conexões e Aterramento · Acessórios de Rede',
    regionHint: 'Região 1 · Vila Energia (Almoxarifado)',
    summary:
      'Especificam hastes de aterramento (ET.00101), laços e alças pré-formados em aço (ET.00102) e conectores tipo cunha em alumínio (ET.00147).',
    highlights: [
      'ET.00101: garante camada protetora, rigidez para cravação e compatibilidade de diâmetro com conectores de aterramento.',
      'ET.00102: define pré-formados com código de cores conforme bitola do cabo para amarração segura sem danificar os fios.',
      'ET.00147: padroniza conectores tipo cunha aplicados com ferramenta específica para contato elétrico firme sob vibração.',
    ],
    fieldPoints: [
      {
        title: 'Código de cor nos pré-formados',
        detail: 'Cada pré-formado atende uma faixa exata de bitola; verificar a etiqueta e marcação de cor na retirada.',
      },
      {
        title: 'Conjunto corpo + cunha completo',
        detail: 'Conector cunha deve sair do almoxarifado com corpo e cunha correspondentes em bitola e embalagem íntegra.',
      },
      {
        title: 'Revestimento íntegro da haste',
        detail: 'Hastes de aterramento com empenamento ou descascamento comprometido não devem ir para campo.',
      },
    ],
    tags: ['haste', 'pré-formado', 'conector cunha', 'et.00101', 'et.00102', 'et.00147'],
    relatedMissions: ['m03-conferencia-materiais'],
    relatedMaterials: ['condutor'],
    relatedDocs: ['doc-eqtl-nt00047', 'doc-materiais-almox'],
    portalUrl: PORTAL,
    check: {
      question: 'Por que os pré-formados (ET.00102.EQTL) possuem identificação por cores e faixa de aplicação?',
      options: [
        {
          text: 'Para garantir acoplamento exato à bitola do cabo, evitando folga mecânica ou esmagamento do condutor.',
          correct: true,
          feedback: 'Isso mesmo! Usar pré-formado incompatível reduz a retenção mecânica e pode danificar os tentos do cabo.',
        },
        {
          text: 'Para indicar qual caminhão da frota deve transportá-los.',
          correct: false,
          feedback: 'A identificação refere-se à bitola e compatibilidade técnica com o cabo.',
        },
        {
          text: 'Para substituir o uso de isoladores na cruzeta.',
          correct: false,
          feedback: 'Pré-formados fixam o cabo ao isolador ou estrutura; não substituem o isolador.',
        },
      ],
    },
  },
  {
    docId: 'doc-eqtl-et117-155',
    code: 'ET.00117 / ET.00155.EQTL',
    kind: 'ET',
    category: 'materiais',
    title: 'ET.00117 e ET.00155.EQTL — Acessórios de Rede Compacta e Terminal MT',
    shortTitle: 'Pino Compacto e Terminal MT',
    scope: 'Rede Compacta e Transições · Isolação Polimérica e Frio',
    regionHint: 'Região 2 · Rede de Distribuição',
    summary:
      'Detalham pinos metálicos para isoladores poliméricos de rede compacta (ET.00117) e terminais de média tensão contráteis a frio (ET.00155).',
    highlights: [
      'ET.00117: garante geometria da rosca, resistência mecânica e galvanização para fixação de isoladores em redes compactas.',
      'ET.00155: especifica kits contráteis a frio usados em transições aéreo-subterrâneas e conexões isoladas de cabos de média tensão.',
      'Reforçam limpeza, integridade da embalagem dos kits e uso rigoroso das instruções do fabricante homologado.',
    ],
    fieldPoints: [
      {
        title: 'Kit contrátil a frio com validade e integridade',
        detail: 'Qualquer violação de embalagem, falta de componente de vedação ou fita semicondutora inviabiliza a aplicação.',
      },
      {
        title: 'Rosca polimérica versus rosca metálica',
        detail: 'Conferir compatibilidade entre o pino especificado (ET.00117) e o isolador polimérico da estrutura.',
      },
      {
        title: 'Pontos críticos de transição',
        detail: 'Transições entre rede aérea e cabo isolado concentram solicitações elétricas elevadas e pedem atenção total na inspeção.',
      },
    ],
    tags: ['et.00117', 'et.00155', 'pino', 'isolador polimérico', 'terminal mt', 'contrátil a frio'],
    relatedMissions: ['m02-reconhecer-estrutura', 'm03-conferencia-materiais'],
    relatedMaterials: ['isolador', 'condutor'],
    relatedDocs: ['doc-eqtl-nt00018', 'doc-estrutura-componentes'],
    portalUrl: PORTAL,
    check: {
      question: 'Qual verificação no almoxarifado é indispensável ao separar um terminal de média tensão contrátil a frio (ET.00155.EQTL)?',
      options: [
        {
          text: 'Conferir classe de tensão/bitola, lacre da embalagem e presença completa de todos os itens do kit.',
          correct: true,
          feedback: 'Perfeito! Kits incompletos ou fora da bitola comprometem totalmente a confiabilidade da terminação.',
        },
        {
          text: 'Remover a espiral de sustentação interna antes de levar para a obra.',
          correct: false,
          feedback: 'Jamais retirar o núcleo/espiral no almoxarifado — isso aciona a retração antes da aplicação.',
        },
        {
          text: 'Substituir as fitas do kit por fita isolante comum.',
          correct: false,
          feedback: 'Componentes de controle de campo elétrico nunca podem ser improvisados.',
        },
      ],
    },
  },
];

const GUIDE_MAP = new Map(EQUATORIAL_GUIDES.map((g) => [g.docId, g]));

/** Constrói KnowledgeDoc compatível com todo o monorepo, busca e invariantes de teste. */
export function makeEquatorialDoc(guide: EquatorialGuide): KnowledgeDoc {
  const paragraphs = [
    `${guide.code} — ${guide.scope} (${guide.regionHint}).`,
    guide.summary,
    `Principais temas cobertos: ${guide.highlights.join(' ')}`,
    `Pontos-chave de atenção: ${guide.fieldPoints.map((p) => `${p.title}: ${p.detail}`).join(' ')}`,
    `Fonte pública de referência: Grupo Equatorial Energia (${guide.portalUrl}). Este resumo educativo não substitui a consulta à revisão vigente publicada pela concessionária.`,
  ];

  const compactCode = guide.code.toLowerCase().replace(/[^a-z0-9]/g, '');
  const codeTag = guide.code.toLowerCase();
  const base = makeDoc(
    guide.docId,
    guide.category,
    guide.title,
    guide.summary,
    paragraphs,
    Array.from(new Set([...guide.tags, 'equatorial', codeTag, compactCode])),
    {
      missions: guide.relatedMissions,
      materials: guide.relatedMaterials,
    },
  );

  const source = `Grupo Equatorial Energia — ${guide.code} (resumo educativo ENERGIA WORLD; consultar revisão vigente em ${guide.portalUrl})`;
  return {
    ...base,
    source,
    technicalOwner: 'Acervo Público Equatorial (Resumo Educativo)',
  };
}

export const EQUATORIAL_DOCS: KnowledgeDoc[] = EQUATORIAL_GUIDES.map(makeEquatorialDoc);

export function findEquatorialGuide(docId: string): EquatorialGuide | undefined {
  return GUIDE_MAP.get(docId);
}

export function isEquatorialDocId(docId: string): boolean {
  return GUIDE_MAP.has(docId);
}
