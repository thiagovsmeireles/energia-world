import type { RegionId } from '@energia/shared';

export type PoleDefectId =
  | 'isolador_trincado'
  | 'elo_fusivel_rompido'
  | 'conector_ponto_quente'
  | 'alca_frouxa_rural'
  | 'aterramento_rompido'
  | 'espacador_deslocado'
  | 'neutro_bt_terminal';

export interface PoleDefectSpec {
  id: PoleDefectId;
  title: string;
  severity: 'CRÍTICA' | 'ALTA' | 'PROGRAMADA';
  symptom: string;
  safetyQuestion: string;
  safetyOptions: { text: string; correct: boolean; feedback: string }[];
  diagnosisQuestion: string;
  diagnosisOptions: { text: string; correct: boolean; feedback: string }[];
  requiredMaterialId: string;
  materialChoices: [string, string, string];
  verificationChecklist: { title: string; detail: string }[];
}

export interface PoleMeta {
  poleId: string;
  poleCode: string;
  structureCode: string;
  region: RegionId;
  voltage: string;
  circuit: string;
  poleSpec: string;
  defectId?: PoleDefectId;
  notes?: string;
}

export const POLE_DEFECTS: PoleDefectSpec[] = [
  {
    id: 'isolador_trincado',
    title: 'Isolador de pino trincado com centelhamento',
    severity: 'ALTA',
    symptom: 'Saias de porcelana com rachadura visível e ruído de descarga superficial (tracking) no pino lateral da cruzeta.',
    safetyQuestion: 'Antes de iniciar a substituição deste isolador em rede de 13,8 kV, qual conduta é obrigatória?',
    safetyOptions: [
      {
        text: 'Realizar APR, isolar a área e atuar somente conforme método autorizado (Linha Viva isolada ou Linha Morta com constatação e aterramento temporário).',
        correct: true,
        feedback: 'Correto! Nenhuma intervenção em MT começa sem análise de risco, isolamento de área e método autorizado.',
      },
      {
        text: 'Subir direto de escada sem luva isolante e tirar o laço com alicate comum.',
        correct: false,
        feedback: 'Risco fatal! Em 13,8 kV a distância de escoamento rompida exige técnica e ferramental isolado ou desenergização completa.',
      },
      {
        text: 'Jogar água no isolador para parar o chiado antes de subir.',
        correct: false,
        feedback: 'Jamais molhar isolador trincado energizado: a água cria arco elétrico e curto fase-terra!',
      },
    ],
    diagnosisQuestion: 'Qual é o risco imediato se o isolador trincado continuar operando sem substituição?',
    diagnosisOptions: [
      {
        text: 'Ruptura dielétrica completa sob umidade ou chuva, fechando curto fase-terra para a cruzeta e desligando o alimentador.',
        correct: true,
        feedback: 'Exato! A trinca acumula umidade/poeira até romper a rigidez dielétrica.',
      },
      {
        text: 'Apenas redução da velocidade do vento no vão.',
        correct: false,
        feedback: 'O defeito é dielétrico e mecânico, com risco real de curto e queda do condutor.',
      },
      {
        text: 'O isolador se repara sozinho quando esquenta.',
        correct: false,
        feedback: 'O aquecimento por descarga parcial agrava a fissura na porcelana.',
      },
    ],
    requiredMaterialId: 'isolador-pino',
    materialChoices: ['isolador-pino', 'espacador-losangular', 'cabo-multiplexado'],
    verificationChecklist: [
      { title: 'Rosca assentada no pino sem folga', detail: 'Conferir bocal limpo e firme no pino da cruzeta.' },
      { title: 'Laço pré-formado novo e fechado', detail: 'Nunca reutilizar laço antigo deformado ao trocar o isolador.' },
      { title: 'Afastamento fase-fase e cruzeta conferido', detail: 'Inspecionar visualmente antes da liberação/reenergização.' },
    ],
  },
  {
    id: 'elo_fusivel_rompido',
    title: 'Chave fusível Base C aberta em posto de transformação (ET)',
    severity: 'CRÍTICA',
    symptom: 'Porta-fusível da fase central pendurado aberto após surto na rede; clientes do circuito secundário sem energia.',
    safetyQuestion: 'Ao encontrar uma chave fusível aberta em campo antes do transformador, qual o primeiro passo antes de simplesmente religar?',
    safetyOptions: [
      {
        text: 'Sinalizar a área e inspecionar visualmente o trafo, para-raios, ramal BT e cabos à procura da causa do curto antes de manobrar com vara isolada.',
        correct: true,
        feedback: 'Perfeito! Religar chave fusível sobre um defeito permanente causa explosão de arco e risco à equipe.',
      },
      {
        text: 'Substituir o elo por um pedaço de fio de cobre grosso para não abrir mais.',
        correct: false,
        feedback: 'Jamais "jumpear" chave fusível! Remove a proteção e pode explodir o tanque do transformador.',
      },
      {
        text: 'Empurrar o cartucho com a mão sem vara de manobra.',
        correct: false,
        feedback: 'Manobra de chave MT exige vara telescópica isolada, EPIs completos e autorização operacional.',
      },
    ],
    diagnosisQuestion: 'Que componente deve ser inspecionado junto à chave quando a abertura ocorre após descarga atmosférica?',
    diagnosisOptions: [
      {
        text: 'O desligador automático dos para-raios ZnO, as buchas do trafo e eventuais curtos na saída BT.',
        correct: true,
        feedback: 'Exato! Surtos podem danificar o para-raios ou causar descarga nas buchas/saída.',
      },
      {
        text: 'Somente a pintura da placa amarela do poste.',
        correct: false,
        feedback: 'A investigação deve cobrir proteção contra surtos, isolação e carga do transformador.',
      },
      {
        text: 'O nível de ar dos pneus do caminhão.',
        correct: false,
        feedback: 'Checagem do veículo é importante no pátio, mas a falha está na proteção MT/BT do posto.',
      },
    ],
    requiredMaterialId: 'chave-fusivel',
    materialChoices: ['chave-fusivel', 'mao-francesa', 'pino-topo'],
    verificationChecklist: [
      { title: 'Elo fusível calibrado conforme kVA', detail: 'Conferir corrente nominal do elo na ordem de serviço (ex.: H/K/T).' },
      { title: 'Contatos da Base C limpos e alinhados', detail: 'Porta-fusível travando perfeitamente na mola superior.' },
      { title: 'Autorização do Centro de Operações (COD)', detail: 'Informar manobra de fechamento e confirmar tensão normalizada.' },
    ],
  },
  {
    id: 'conector_ponto_quente',
    title: 'Ponto quente e oxidação em conector do jumper (Ancoragem N4)',
    severity: 'ALTA',
    symptom: 'Termovisor detectou aquecimento anormal no conector inferior da fase B com coloração escurecida no jumper.',
    safetyQuestion: 'Como evitar que o jumper entre as cadeias volte a aquecer durante o reparo?',
    safetyOptions: [
      {
        text: 'Escovar o condutor até brilho metálico, aplicar composto antioxidante, instalar conector cunha adequado e garantir folga sem tração no jumper.',
        correct: true,
        feedback: 'Correto! Limpeza do óxido de alumínio + composto inibidor + conector de pressão constante resolvem pontos quentes.',
      },
      {
        text: 'Passar fita isolante comum por cima do conector quente para esconder a cor.',
        correct: false,
        feedback: 'Fita não reduz resistência elétrica; o calor vai derreter a fita e partir o cabo.',
      },
      {
        text: 'Encostar os dois cabos lado a lado sem conector nenhum.',
        correct: false,
        feedback: 'Contato frouxo cria centelhamento imediato e rompimento de fase.',
      },
    ],
    diagnosisQuestion: 'Por que um mau contato no conector gera tanto calor mesmo sob corrente normal do alimentador?',
    diagnosisOptions: [
      {
        text: 'Porque a resistência elétrica elevada na interface oxidadada dissipa energia em calor pelo Efeito Joule (P = R × I²).',
        correct: true,
        feedback: 'Exato! Pequenos aumentos em R multiplicados por I² superaquecem o ponto de junção.',
      },
      {
        text: 'Porque o alumínio fica mais frio quando oxida.',
        correct: false,
        feedback: 'Óxido de alumínio é altamente resistivo e dificulta a passagem de corrente.',
      },
      {
        text: 'Porque o isolador de disco produz calor.',
        correct: false,
        feedback: 'O aquecimento ocorre na junção elétrica metálica (conector), não no isolador.',
      },
    ],
    requiredMaterialId: 'conector-cunha',
    materialChoices: ['conector-cunha', 'conjunto-estai', 'isolador-pilar'],
    verificationChecklist: [
      { title: 'Escovação e pasta antioxidante aplicadas', detail: 'Superfícies metálicas limpas antes do travamento.' },
      { title: 'Cunha travada até o batente', detail: 'Verificar encaixe perfeito compatível com bitola tronco/jumper.' },
      { title: 'Curvatura do jumper afastada da cruzeta', detail: 'Manter distância elétrica regulamentar às ferragens.' },
    ],
  },
  {
    id: 'alca_frouxa_rural',
    title: 'Laço / Alça pré-formada solta em ramal monofásico (U1/U3)',
    severity: 'ALTA',
    symptom: 'Após ventania forte, o condutor único ameaça escapar do topo do poste por folga na amarração.',
    safetyQuestion: 'Ao substituir a alça ou laço pré-formado neste ramal rural, o que deve ser verificado na peça nova?',
    safetyOptions: [
      {
        text: 'Usar peça nova da cor/faixa exata da bitola do condutor e jamais reutilizar alça já tracionada anteriormente.',
        correct: true,
        feedback: 'Correto! Alças são de uso único e dimensionadas pelo código de cor conforme diâmetro do cabo.',
      },
      {
        text: 'Amarrar com arame farpado da cerca ao lado.',
        correct: false,
        feedback: 'Arame comum corta os fios de alumínio sob vibração e não garante retenção mecânica.',
      },
      {
        text: 'Reaproveitar a alça velha enrolando-a mais forte com alicate.',
        correct: false,
        feedback: 'Alça usada perde o abrasivo interno e a elasticidade da hélice, podendo escorregar.',
      },
    ],
    diagnosisQuestion: 'Em uma estrutura U1 bem montada, onde fica apoiado o condutor único?',
    diagnosisOptions: [
      {
        text: 'Diretamente no isolador de pino rosqueado sobre o pino de topo, sem cruzeta.',
        correct: true,
        feedback: 'Perfeito! U1 é a estrutura monofásica de topo de poste sem cruzeta.',
      },
      {
        text: 'No centro de duas cruzetas de 2,4 metros.',
        correct: false,
        feedback: 'Dupla cruzeta pertence a N2/N3/N4, não à U1.',
      },
      {
        text: 'Diretamente na sapata de concreto do poste.',
        correct: false,
        feedback: 'Jamais no concreto; fica sempre no topo isolado.',
      },
    ],
    requiredMaterialId: 'alca-preformada',
    materialChoices: ['alca-preformada', 'trafo-distribuicao', 'braco-c'],
    verificationChecklist: [
      { title: 'Código de cor conferido com a bitola', detail: 'Compatibilidade exata com cabo CAA rural.' },
      { title: 'Pinos de topo sem folga', detail: 'Conferir torque nos parafusos passantes do ápice.' },
      { title: 'Pernas da hélice totalmente assentadas', detail: 'Nenhuma ponta metálica solta.' },
    ],
  },
  {
    id: 'aterramento_rompido',
    title: 'Descida de aterramento rompida na base do poste',
    severity: 'CRÍTICA',
    symptom: 'Cabo de cobre de descida seccionado próximo ao eletroduto inferior, deixando para-raios e neutro sem ligação firme à haste.',
    safetyQuestion: 'Por que uma descida de aterramento rompida em poste com transformador ou para-raios exige tratamento prioritário?',
    safetyOptions: [
      {
        text: 'Porque impede o escoamento seguro de surtos e pode gerar tensões de toque e passo perigosas no solo e ferragens.',
        correct: true,
        feedback: 'Exato! Sem continuidade à haste no solo, tanto a proteção quanto a equipotencialização ficam comprometidas.',
      },
      {
        text: 'Porque o cabo de descida segura o poste em pé contra o vento.',
        correct: false,
        feedback: 'O papel mecânico de travamento é do engastamento/estai; o aterramento é proteção elétrica.',
      },
      {
        text: 'Não oferece risco nenhum enquanto estiver fazendo sol.',
        correct: false,
        feedback: 'Desequilíbrios de neutro, curtos e manobras acontecem mesmo em tempo seco.',
      },
    ],
    diagnosisQuestion: 'Quais pontos devem permanecer interligados e equipotencializados nesta descida terra?',
    diagnosisOptions: [
      {
        text: 'Base dos para-raios ZnO, tanque metálico do trafo (se houver), neutro secundário e haste cravada no solo.',
        correct: true,
        feedback: 'Correto! A equipotencialização evita diferença de potencial perigosa entre equipamentos e terra.',
      },
      {
        text: 'As três fases energizadas de 13,8 kV diretamente à haste.',
        correct: false,
        feedback: 'Ligar fases ao terra gera curto-circuito trifásico franco!',
      },
      {
        text: 'Apenas a placa amarela do número do poste.',
        correct: false,
        feedback: 'A placa é apenas identificação visual.',
      },
    ],
    requiredMaterialId: 'aterramento-haste',
    materialChoices: ['aterramento-haste', 'isolador-disco', 'cabo-coberto'],
    verificationChecklist: [
      { title: 'Conexão firme na haste enterrada', detail: 'Usar conector apropriado (cunha/bronze) e revisar resistência conforme NT.00047.' },
      { title: 'Proteção mecânica do condutor de descida', detail: 'Instalar canaleta/eletroduto firme junto ao poste.' },
      { title: 'Equipotencialização conferida', detail: 'Confirmar ligação contínua até neutro e para-raios.' },
    ],
  },
  {
    id: 'espacador_deslocado',
    title: 'Espaçador losangular deslocado em Rede Compacta (CE1)',
    severity: 'PROGRAMADA',
    symptom: 'Queda de galho inclinou um espaçador losangular e soltou o anel elastomérico de uma das fases cobertas.',
    safetyQuestion: 'Mesmo o cabo sendo coberto (XLPE preto), qual regra de segurança vale ao intervir neste espaçador energizado?',
    safetyOptions: [
      {
        text: 'Tratar os cabos cobertos exatamente como Média Tensão energizada: a cobertura XLPE NÃO isola para contato humano.',
        correct: true,
        feedback: 'Regra de ouro! Cabo coberto não é cabo isolado para toque — manter métodos de Linha Viva ou desenergizar.',
      },
      {
        text: 'Segurar o cabo coberto com luva de vaqueta comum porque tem capa preta.',
        correct: false,
        feedback: 'Erro gravíssimo! A cobertura XLPE não suporta tensão de toque em 13,8/34,5 kV.',
      },
      {
        text: 'Cortar o cabo mensageiro de aço para abaixar os cabos até a calçada.',
        correct: false,
        feedback: 'O mensageiro sustenta todo o vão; cortá-lo derruba a rede sobre a via.',
      },
    ],
    diagnosisQuestion: 'O que acontece se o espaçador danificado ou sem anéis deixar os cabos cobertos roçando entre si ou no galho?',
    diagnosisOptions: [
      {
        text: 'Abrasão mecânica e trilhamento elétrico (tracking) perfuram a cobertura XLPE, evoluindo para curto entre fases.',
        correct: true,
        feedback: 'Correto! O espaçador mantém o afastamento geométrico essencial no vão.',
      },
      {
        text: 'Os cabos geram mais energia solar.',
        correct: false,
        feedback: 'Atrito contínuo degrada a cobertura polimérica e gera falha.',
      },
      {
        text: 'Nada, porque os cabos nunca balançam ao vento.',
        correct: false,
        feedback: 'Ventos e trepidação provocam choque mútuo caso falte o espaçador ou os anéis.',
      },
    ],
    requiredMaterialId: 'espacador-losangular',
    materialChoices: ['espacador-losangular', 'cabo-nu', 'cruzeta'],
    verificationChecklist: [
      { title: 'Berço superior preso ao mensageiro', detail: 'Anel elastomérico completo travando no cabo de aço.' },
      { title: '3 fases cobertas alinhadas nos vértices', detail: 'Sem torção entre fases e com capa XLPE íntegra.' },
      { title: 'Poda preventiva realizada pela equipe autorizada', detail: 'Remover interferência contínua do galho.' },
    ],
  },
  {
    id: 'neutro_bt_terminal',
    title: 'Ancoragem BT multiplexada frouxa / ponta de fase exposta (SI3)',
    severity: 'PROGRAMADA',
    symptom: 'No fim de linha secundário, uma ponta de fase isolada perdeu o capuz protetor e o feixe apresenta flecha excessiva.',
    safetyQuestion: 'Qual cabo do feixe multiplexado suporta toda a tração da ancoragem na estrutura SI3?',
    safetyOptions: [
      {
        text: 'O condutor neutro mensageiro (com alça/cunha própria); as fases isoladas nunca devem ser tracionadas.',
        correct: true,
        feedback: 'Correto! O neutro mensageiro carrega todo o esforço mecânico sem esmagar o isolamento das fases.',
      },
      {
        text: 'Qualquer uma das fases pretas isoladas.',
        correct: false,
        feedback: 'Tracionar fases isoladas danifica o XLPE e rompe os tentos.',
      },
      {
        text: 'Amarrar todo o feixe junto com arame recozido no poste.',
        correct: false,
        feedback: 'Arame recozido corta a isolação e não atende à norma de BT multiplexada.',
      },
    ],
    diagnosisQuestion: 'Por que toda extremidade aberta de fase em fim de linha BT (SI3) precisa de capuz isolante?',
    diagnosisOptions: [
      {
        text: 'Para evitar contato acidental com ferragens/pessoas e impedir infiltração de umidade por dentro da isolação.',
        correct: true,
        feedback: 'Exato! Protege contra choque, curto-circuito e corrosão interna do condutor.',
      },
      {
        text: 'Apenas para combinar a cor com o poste.',
        correct: false,
        feedback: 'Tem função direta de segurança elétrica e estanqueidade.',
      },
      {
        text: 'Para aumentar a tensão de 220 V para 13,8 kV.',
        correct: false,
        feedback: 'Capuz é acessório isolante passivo, não transforma tensão.',
      },
    ],
    requiredMaterialId: 'cabo-multiplexado',
    materialChoices: ['cabo-multiplexado', 'pino-topo', 'para-raios'],
    verificationChecklist: [
      { title: 'Alça/cunha aplicada exclusivamente no neutro', detail: 'Fases folgadas e organizadas sem esmagamento.' },
      { title: 'Capuzes isolantes nas pontas das fases', detail: 'Nenhuma extremidade metálica exposta.' },
      { title: 'Altura livre sobre a via conferida', detail: 'Sem risco para caminhões ou pedestres.' },
    ],
  },
];

export function findPoleDefect(id: string | undefined): PoleDefectSpec | undefined {
  if (!id) return undefined;
  return POLE_DEFECTS.find((d) => d.id === id);
}

export function resolvePoleMeta(
  region: RegionId,
  index: number,
  props: Record<string, string | number | boolean>,
): PoleMeta {
  const kind = String(props.kind ?? 'normal');
  const line = String(props.line ?? 'tronco');
  const fallbackStruct =
    kind === 'trafo'
      ? 'ET'
      : line === 'ramal'
        ? 'SI1'
        : line === 'nova'
          ? 'CE1'
          : 'N1';
  const structureCode = String(props.structureCode ?? fallbackStruct);
  const prefix = region === 'vila' ? 'VL' : region === 'rede' ? 'MT' : region === 'campo' ? 'CP' : region === 'cidade' ? 'CD' : 'SE';
  const poleCode = String(props.poleCode ?? `${prefix}-${String(index + 1).padStart(2, '0')}`);
  const voltage = String(
    props.voltage ??
      (structureCode === 'SI1' || structureCode === 'SI3'
        ? 'BT 220/127 V'
        : structureCode === 'U1' || structureCode === 'U3'
          ? 'MT 13,8 / 34,5 kV (Mono)'
          : 'MT 13,8 kV'),
  );
  const circuit = String(props.circuit ?? (line === 'ramal' ? 'BT-02 Residencial' : line === 'nova' ? 'AL-03 Compacta' : 'AL-01 Tronco'));
  const poleSpec = String(props.poleSpec ?? (structureCode === 'ET' || structureCode.endsWith('3') || structureCode.endsWith('4') ? 'DT 11m / 600 daN' : 'DT 11m / 300 daN'));
  const defectId = typeof props.defectId === 'string' && findPoleDefect(props.defectId) ? (props.defectId as PoleDefectId) : undefined;
  const notes = typeof props.notes === 'string' ? props.notes : undefined;

  return {
    poleId: `pole-${region}-${poleCode.toLowerCase()}`,
    poleCode,
    structureCode,
    region,
    voltage,
    circuit,
    poleSpec,
    defectId,
    notes,
  };
}
