import type { Choice, Mission, MissionNode } from './types';

// Helpers de autoria
const dlg = (id: string, speaker: string, text: string, next: string): MissionNode => ({ id, type: 'dialogo', speaker, text, next });
const obj = (id: string, text: string, kind: 'talk' | 'visit' | 'inspect' | 'interact' | 'read', target: string, next: string, hint?: string): MissionNode =>
  ({ id, type: 'objetivo', text, action: { kind, target }, next, hint });
const dec = (id: string, prompt: string, choices: Choice[], speaker?: string): MissionNode => ({ id, type: 'decisao', prompt, choices, speaker });
const end = (id: string, text: string, outcome: 'SUCESSO' | 'PARCIAL' = 'SUCESSO'): MissionNode => ({ id, type: 'fim', outcome, text });
const nodes = (...ns: MissionNode[]) => Object.fromEntries(ns.map((n) => [n.id, n]));
const safe = (id: string, text: string, next: string, feedback: string, points = 10, extra: Partial<Choice> = {}): Choice =>
  ({ id, text, next, feedback, points, safety: 'segura', ...extra });
const unsafe = (id: string, text: string, feedback: string, reference?: string, extra: Partial<Choice> = {}): Choice =>
  ({ id, text, next: '', feedback, points: 0, safety: 'insegura', interrupt: true, reference, ...extra });
const neutral = (id: string, text: string, next: string, feedback: string, points = 0, extra: Partial<Choice> = {}): Choice =>
  ({ id, text, next, feedback, points, safety: 'neutra', ...extra });

const base = { status: 'PUBLICADO' as const, demo: true };

export const MISSIONS: Mission[] = [
  {
    ...base,
    id: 'm01-boas-vindas', name: 'Boas-vindas à Vila Energia', category: 'exploracao', difficulty: 1, region: 'vila', giverNpc: 'instrutor',
    description: 'Conheça a base operacional, o almoxarifado e a Biblioteca Técnica.', prerequisites: {}, xp: 100,
    references: ['doc-seg-epi', 'doc-treinamentos-trilhas'], competencies: ['seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Instrutora Ana', 'Bem-vindo à Construtora Energia! Antes de tudo: aqui é um ambiente de aprendizagem. Nada do que você faz no jogo substitui treinamento formal ou autorização.', 'n2'),
      obj('n2', 'Visite o Almoxarifado', 'visit', 'almox', 'n3', 'O almoxarifado fica a leste da praça central.'),
      obj('n3', 'Visite a Biblioteca Técnica', 'visit', 'biblioteca', 'n4', 'A biblioteca fica ao norte, ao lado do Centro de Treinamento.'),
      obj('n4', 'Volte e fale com a Instrutora Ana', 'talk', 'instrutor', 'n5'),
      dec('n5', 'Um colega diz que, para uma tarefa rápida no pátio de equipamentos, "não precisa de capacete". O que você faz?', [
        safe('a', 'Uso os EPIs exigidos para a área, independentemente da duração da tarefa.', 'fim', 'Correto. A exigência de EPI não depende da duração da atividade. Tarefas "rápidas" estão entre as situações em que acidentes mais acontecem.', 20, { competency: 'seguranca' }),
        neutral('b', 'Pergunto à técnica de segurança se é necessário.', 'fim', 'Consultar é melhor do que adivinhar — mas nas áreas sinalizadas o uso de EPI é obrigatório e deve ser o padrão.', 10, { competency: 'seguranca' }),
        unsafe('c', 'Vou sem capacete, é só um minuto.', 'Simulação interrompida: entrar em área operacional sem o EPI exigido expõe você a riscos. Rapidez nunca justifica abrir mão da proteção.', 'doc-seg-epi', { competency: 'seguranca' }),
      ], 'Instrutora Ana'),
      end('fim', 'Missão concluída! Você conheceu a Vila Energia e reforçou o papel do EPI.'),
    ),
  },
  {
    ...base,
    id: 'm02-reconhecer-estrutura', name: 'Reconhecendo uma estrutura de rede', category: 'reconhecimento_estruturas', difficulty: 1, region: 'rede', giverNpc: 'eletricista_exp',
    description: 'Use o Visualizador Técnico para reconhecer os componentes de uma estrutura demonstrativa.', prerequisites: { missions: ['m01-boas-vindas'] }, xp: 150,
    references: ['doc-estrutura-componentes', 'doc-rede-visao-geral'], competencies: ['identificacao_equipamentos', 'conhecimento_tecnico'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Eletricista Célia', 'Na Rede de Distribuição tem uma estrutura demonstrativa. Vá até ela e inspecione os componentes no Visualizador Técnico.', 'n2'),
      obj('n2', 'Inspecione o transformador da Estrutura A', 'inspect', 'transformador', 'n3', 'Aproxime-se da estrutura com transformador e pressione E.'),
      obj('n3', 'Inspecione o isolador da Estrutura A', 'inspect', 'isolador', 'n4'),
      dec('n4', 'Qual componente tem a função de isolar eletricamente o condutor da estrutura?', [
        safe('a', 'O isolador.', 'n5', 'Correto. O isolador separa eletricamente o condutor da cruzeta/estrutura.', 15, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'A cruzeta.', 'n5', 'Não. A cruzeta é o elemento de suporte onde os isoladores são fixados.', 0, { competency: 'identificacao_equipamentos', reference: 'doc-estrutura-componentes' }),
        neutral('c', 'O para-raios.', 'n5', 'Não. O para-raios é um equipamento de proteção contra surtos.', 0, { competency: 'identificacao_equipamentos', reference: 'doc-estrutura-componentes' }),
      ], 'Eletricista Célia'),
      dec('n5', 'E qual equipamento adapta o nível de tensão para os consumidores?', [
        safe('a', 'O transformador de distribuição.', 'fim', 'Correto. Os valores nominais reais devem ser consultados na documentação oficial.', 15, { competency: 'conhecimento_tecnico' }),
        neutral('b', 'A chave fusível.', 'fim', 'Não. A chave fusível é um equipamento de proteção/manobra.', 0, { competency: 'conhecimento_tecnico', reference: 'doc-equip-transformador' }),
      ], 'Eletricista Célia'),
      end('fim', 'Ótimo trabalho de identificação! Os códigos DEMO- são fictícios.'),
    ),
  },
  {
    ...base,
    id: 'm03-conferencia-materiais', name: 'Conferência no almoxarifado', category: 'identificacao_equipamentos', difficulty: 2, region: 'vila', giverNpc: 'almoxarife',
    description: 'Confira os materiais entregues contra a ordem de serviço fictícia.', prerequisites: { missions: ['m01-boas-vindas'] }, xp: 150,
    references: ['doc-materiais-almox'], competencies: ['identificacao_equipamentos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Seu Jorge (Almoxarife)', 'Separei os materiais da OS-DEMO-014. Confira comigo antes de levar para o caminhão.', 'n2'),
      obj('n2', 'Interaja com a bancada de conferência', 'interact', 'bancada_almox', 'n3'),
      dec('n3', 'A OS indica 3 isoladores, mas na bancada há 2 isoladores e 1 peça que você não reconhece. O que você faz?', [
        safe('a', 'Registro a divergência e peço ao almoxarife a conferência antes de assinar a retirada.', 'n4', 'Correto. Divergências devem ser resolvidas antes da saída para campo.', 20, { competency: 'resolucao_problemas' }),
        neutral('b', 'Levo assim e vejo em campo.', 'n4', 'Não é o ideal: levar material divergente pode atrasar ou comprometer o serviço. Confira antes de sair.', 0, { competency: 'resolucao_problemas', reference: 'doc-materiais-almox' }),
      ], 'Seu Jorge (Almoxarife)'),
      dec('n4', 'Para identificar a peça desconhecida, qual a melhor fonte?', [
        safe('a', 'O cadastro de materiais e a documentação técnica vigente.', 'fim', 'Correto. Identificação deve se basear em fonte oficial.', 15, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'A opinião de quem estiver por perto.', 'fim', 'Colegas ajudam, mas a confirmação vem da documentação oficial.', 0, { competency: 'identificacao_equipamentos', reference: 'doc-materiais-almox' }),
      ], 'Seu Jorge (Almoxarife)'),
      end('fim', 'Conferência concluída com rastreabilidade.'),
    ),
  },
  {
    ...base,
    id: 'm04-riscos-campo', name: 'Identificação de riscos no campo', category: 'identificacao_riscos', difficulty: 2, region: 'campo', giverNpc: 'tst',
    description: 'Avalie um cenário de ocorrência após temporal e identifique riscos.', prerequisites: { missions: ['m01-boas-vindas'] }, xp: 200,
    references: ['doc-seg-direito-recusa', 'doc-seg-epi'], competencies: ['seguranca', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Técnica de Segurança Renata', 'Houve um temporal no Campo Operacional. Vá até o local da ocorrência e observe tudo antes de agir.', 'n2'),
      obj('n2', 'Vá até o local da ocorrência', 'visit', 'ocorrencia', 'n3', 'Siga a estrada principal para o sul.'),
      dec('n3', 'Há um condutor caído próximo à calçada e curiosos se aproximando. Qual a primeira atitude?', [
        safe('a', 'Mantenho distância, afasto as pessoas e comunico imediatamente pelo canal oficial.', 'n4', 'Correto. Todo condutor caído deve ser tratado como energizado. Afastar pessoas e comunicar são as prioridades.', 25, { competency: 'seguranca' }),
        unsafe('b', 'Afasto o cabo com um galho seco para liberar a calçada.', 'Simulação interrompida: nunca toque ou movimente um condutor caído, com nenhum objeto. Trate-o sempre como energizado.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
        unsafe('c', 'Aproximo-me para verificar se o cabo está energizado.', 'Simulação interrompida: aproximar-se de condutor caído é uma exposição grave a risco. A verificação é feita por equipe autorizada, com procedimento próprio.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
      ], 'Técnica de Segurança Renata'),
      dec('n4', 'Enquanto aguarda a equipe, o que mais você registra?', [
        safe('a', 'Local, horário, condição observada e se há pessoas ou veículos em risco.', 'fim', 'Correto. Informações claras ajudam a equipe a planejar o atendimento.', 15, { competency: 'resolucao_problemas' }),
        neutral('b', 'Só tiro uma foto e aguardo.', 'fim', 'Fotos ajudam, mas um registro completo da situação é mais útil.', 5, { competency: 'resolucao_problemas' }),
      ], 'Técnica de Segurança Renata'),
      end('fim', 'Riscos identificados e comunicados corretamente.'),
    ),
  },
  {
    ...base,
    id: 'm05-fundamentos', name: 'Fundamentos: Lei de Ohm', category: 'fundamentos_eletrotecnica', difficulty: 1, region: 'vila', giverNpc: 'instrutor',
    description: 'Revisão conceitual de tensão, corrente e resistência no Centro de Treinamento.', prerequisites: {}, xp: 120,
    references: ['doc-eletrotecnica-fundamentos'], competencies: ['conhecimento_tecnico'],
    start: 'n1',
    nodes: nodes(
      obj('n1', 'Vá ao Centro de Treinamento', 'visit', 'treinamento', 'n2'),
      dec('n2', 'Pela Lei de Ohm (V = R × I), se a tensão se mantém e a resistência dobra, a corrente...', [
        safe('a', '...cai pela metade.', 'n3', 'Correto. I = V / R: dobrando R com V constante, I cai pela metade.', 15, { competency: 'conhecimento_tecnico' }),
        neutral('b', '...dobra.', 'n3', 'Não. Corrente e resistência são inversamente proporcionais quando a tensão é constante.', 0, { competency: 'conhecimento_tecnico', reference: 'doc-eletrotecnica-fundamentos' }),
        neutral('c', '...não se altera.', 'n3', 'Não. Com V constante, alterar R altera I.', 0, { competency: 'conhecimento_tecnico', reference: 'doc-eletrotecnica-fundamentos' }),
      ], 'Instrutora Ana'),
      dec('n3', 'Qual grandeza representa o fluxo de cargas elétricas?', [
        safe('a', 'Corrente elétrica.', 'fim', 'Correto.', 10, { competency: 'conhecimento_tecnico' }),
        neutral('b', 'Resistência elétrica.', 'fim', 'Não. Resistência é a oposição ao fluxo.', 0, { competency: 'conhecimento_tecnico', reference: 'doc-eletrotecnica-fundamentos' }),
      ], 'Instrutora Ana'),
      end('fim', 'Fundamentos revisados. Lembre: teoria não é instrução de trabalho.'),
    ),
  },
  {
    ...base,
    id: 'm06-divergencia-os', name: 'Ordem de serviço divergente', category: 'planejamento_operacional', difficulty: 3, region: 'campo', giverNpc: 'encarregado',
    description: 'A condição encontrada em campo diverge da ordem de serviço. Analise, consulte e decida.', prerequisites: { missions: ['m04-riscos-campo'] }, xp: 300,
    references: ['doc-seg-direito-recusa', 'doc-projetos-leitura'], competencies: ['seguranca', 'interpretacao_projetos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Encarregado Marcos', 'Recebemos a OS-DEMO-027 para a Estrutura 12 do Campo Operacional. Vá na frente e confira o local.', 'n2'),
      obj('n2', 'Vá até a Estrutura 12', 'visit', 'estrutura12', 'n3', 'A estrutura fica no fim da estrada leste do Campo Operacional.'),
      dec('n3', 'A OS descreve uma estrutura sem transformador. No local, existe um transformador instalado. O que você faz?', [
        unsafe('a', 'Executo a OS como está, para não atrasar a equipe.', 'Simulação interrompida: executar um serviço quando a condição real diverge da planejada pode expor a equipe a riscos não avaliados. Pare, comunique e replaneje.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
        unsafe('b', 'Adapto o serviço por conta própria ao que encontrei.', 'Simulação interrompida: improvisar sem análise e autorização elimina as barreiras de controle do planejamento.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
        safe('c', 'Interrompo a atividade e comunico a divergência ao encarregado.', 'n4', 'Correto. Diante de divergência, a atitude valorizada é parar e comunicar.', 30, { competency: 'seguranca' }),
      ], 'Você'),
      dlg('n4', 'Encarregado Marcos', 'Boa decisão. Vamos consultar o projeto na Biblioteca antes de qualquer coisa.', 'n5'),
      obj('n5', 'Consulte o documento "Lendo um projeto de rede" na Biblioteca', 'read', 'doc-projetos-leitura', 'n6', 'Abra a Biblioteca (tecla B).'),
      dec('n6', 'O projeto também não mostra o transformador. Qual o próximo passo?', [
        safe('a', 'Registrar a divergência formalmente e aguardar o replanejamento pela engenharia/supervisão.', 'fim', 'Correto. O replanejamento por quem tem competência e autoridade fecha o ciclo com segurança e rastreabilidade.', 25, { competency: 'interpretacao_projetos' }),
        neutral('b', 'Apenas avisar verbalmente e ir para a próxima OS.', 'fim_parcial', 'Aviso verbal ajuda, mas sem registro formal a informação se perde e o risco permanece para a próxima equipe.', 5, { competency: 'resolucao_problemas', reference: 'doc-projetos-leitura' }),
      ], 'Encarregado Marcos'),
      end('fim', 'Divergência tratada com segurança, comunicação e rastreabilidade.'),
      end('fim_parcial', 'Missão parcialmente concluída: faltou o registro formal.', 'PARCIAL'),
    ),
  },
  {
    ...base,
    id: 'm07-planejamento-lm', name: 'Linha Morta: planejar antes de agir', category: 'seguranca_trabalho', difficulty: 3, region: 'rede', giverNpc: 'supervisor',
    description: 'Princípios conceituais de planejamento para trabalhos em rede desenergizada.', prerequisites: { missions: ['m02-reconhecer-estrutura'], track: 'LINHA_MORTA' }, xp: 250,
    references: ['doc-proc-linha-morta'], competencies: ['seguranca', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Na trilha Linha Morta, o planejamento é a principal barreira. Vamos discutir alguns princípios — conceituais, não um procedimento.', 'n2'),
      dec('n2', 'A OS diz que o trecho "estará desligado". Isso é suficiente para iniciar?', [
        unsafe('a', 'Sim, se a OS diz, está desligado.', 'Simulação interrompida: nunca presuma que uma rede está desenergizada com base apenas em um documento. Os procedimentos oficiais definem as etapas e confirmações obrigatórias.', 'doc-proc-linha-morta', { competency: 'seguranca' }),
        safe('b', 'Não. É preciso seguir integralmente o procedimento oficial aprovado, com autorização e as confirmações nele previstas.', 'n3', 'Correto. O procedimento oficial é a referência — o jogo não substitui nem detalha essas etapas.', 25, { competency: 'seguranca' }),
      ], 'Supervisora Helena'),
      dec('n3', 'Um colega novo não participou do planejamento da atividade. O que fazer?', [
        safe('a', 'Garantir que ele seja integrado ao planejamento e à análise de riscos antes de participar.', 'fim', 'Correto. Todos os envolvidos devem conhecer o planejamento e os riscos.', 20, { competency: 'resolucao_problemas' }),
        neutral('b', 'Ele pode só observar e aprender na prática.', 'fim', 'Observação ajuda no aprendizado, mas qualquer pessoa no local precisa estar integrada ao planejamento e às regras de segurança.', 5, { competency: 'resolucao_problemas', reference: 'doc-proc-linha-morta' }),
      ], 'Supervisora Helena'),
      end('fim', 'Princípios de planejamento compreendidos.'),
    ),
  },
  {
    ...base,
    id: 'm08-qualificacao-lv', name: 'Linha Viva: qualificação em primeiro lugar', category: 'seguranca_trabalho', difficulty: 3, region: 'campo', giverNpc: 'eletricista_exp',
    description: 'Por que somente profissionais qualificados e autorizados atuam em sistemas energizados.', prerequisites: { missions: ['m02-reconhecer-estrutura'], track: 'LINHA_VIVA' }, xp: 250,
    references: ['doc-proc-linha-viva'], competencies: ['seguranca', 'trabalho_equipe'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Eletricista Célia', 'Na Linha Viva, qualificação, autorização, equipamentos específicos e procedimentos aprovados são inegociáveis.', 'n2'),
      obj('n2', 'Vá até o caminhão de linha viva no Campo Operacional', 'interact', 'veh_lv', 'n3'),
      dec('n3', 'Um colega sem a qualificação específica se oferece para "ajudar rapidinho" na atividade energizada. O que você responde?', [
        safe('a', 'Agradeço, mas ele não pode participar: a atividade exige qualificação e autorização específicas.', 'n4', 'Correto. Boa vontade não substitui qualificação.', 25, { competency: 'seguranca' }),
        unsafe('b', 'Aceito, é só segurar uma ferramenta.', 'Simulação interrompida: pessoas sem qualificação e autorização não devem participar de atividades em sistemas energizados, nem como apoio direto.', 'doc-proc-linha-viva', { competency: 'seguranca' }),
      ], 'Você'),
      dec('n4', 'Como você pode incluir o colega de forma segura?', [
        safe('a', 'Indicando a ele o caminho de capacitação formal e convidando-o para funções compatíveis com sua qualificação.', 'fim', 'Correto. Trabalho em equipe inclui respeitar os limites de cada função.', 15, { competency: 'trabalho_equipe' }),
        neutral('b', 'Pedindo que ele vá embora.', 'fim', 'Afastá-lo resolve o risco imediato, mas orientar e incluir em funções compatíveis fortalece a equipe.', 5, { competency: 'trabalho_equipe' }),
      ], 'Eletricista Célia'),
      end('fim', 'Você reforçou a cultura de qualificação da Linha Viva.'),
    ),
  },
  {
    ...base,
    id: 'm09-interpretar-projeto', name: 'Interpretando o projeto da expansão', category: 'interpretacao_projetos', difficulty: 3, region: 'cidade', giverNpc: 'engenheiro',
    description: 'Compare o projeto fictício da expansão urbana com o que está sendo construído.', prerequisites: { missions: ['m02-reconhecer-estrutura'] }, xp: 250,
    references: ['doc-projetos-leitura', 'doc-desenho-simbologia'], competencies: ['interpretacao_projetos'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Engenheiro Paulo', 'Este é o projeto fictício PRJ-DEMO-003 da nova rua da Cidade em Expansão. Confira a obra.', 'n2'),
      obj('n2', 'Inspecione a prancha do projeto na obra', 'interact', 'prancha_projeto', 'n3'),
      dec('n3', 'O projeto indica 4 estruturas novas; na obra há 4 bases prontas, mas uma está em posição diferente da prancha. O que fazer?', [
        safe('a', 'Registrar a diferença e consultar a engenharia antes de prosseguir naquele ponto.', 'n4', 'Correto. Alterações de locação precisam ser avaliadas e aprovadas pela engenharia.', 20, { competency: 'interpretacao_projetos' }),
        neutral('b', 'Considerar que a obra está certa e o projeto errado.', 'n4', 'Não se deve presumir. A divergência precisa ser avaliada por quem é responsável pelo projeto.', 0, { competency: 'interpretacao_projetos', reference: 'doc-projetos-leitura' }),
      ], 'Engenheiro Paulo'),
      dec('n4', 'Para que serve a legenda da prancha?', [
        safe('a', 'Para interpretar corretamente símbolos, abreviações e convenções do desenho.', 'fim', 'Correto.', 15, { competency: 'interpretacao_projetos' }),
        neutral('b', 'É apenas decorativa.', 'fim', 'Não. Sem a legenda, a leitura do projeto fica sujeita a erros.', 0, { competency: 'interpretacao_projetos', reference: 'doc-desenho-simbologia' }),
      ], 'Engenheiro Paulo'),
      end('fim', 'Projeto interpretado com atenção às divergências.'),
    ),
  },
  {
    ...base,
    id: 'm10-subestacao', name: 'Alarme no painel da subestação', category: 'inspecao_equipamentos', difficulty: 4, region: 'subestacao', giverNpc: 'supervisor',
    description: 'Durante uma inspeção visual, um alarme aparece no painel fictício da subestação.', prerequisites: { missions: ['m02-reconhecer-estrutura'], minLevel: 2 }, xp: 300,
    references: ['doc-diagrama-unifilar'], competencies: ['identificacao_equipamentos', 'seguranca', 'interpretacao_projetos'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Faça a inspeção visual da Subestação demonstrativa. Comece pelo diagrama unifilar.', 'n2'),
      obj('n2', 'Consulte o diagrama unifilar', 'interact', 'diagrama_se', 'n3'),
      obj('n3', 'Inspecione o painel de comando', 'interact', 'painel_se', 'n4'),
      dec('n4', 'O painel exibe um alarme de proteção do disjuntor do alimentador DEMO-2. O que você faz?', [
        unsafe('a', 'Rearmo o disjuntor para normalizar o alarme.', 'Simulação interrompida: manobras só podem ser realizadas por pessoas autorizadas, com comunicação ao centro de operação e conforme procedimento. Inspeção visual não inclui operar equipamentos.', 'doc-diagrama-unifilar', { competency: 'seguranca' }),
        safe('b', 'Não opero nada; registro o alarme e comunico imediatamente à supervisão/centro de operação.', 'n5', 'Correto. Sua função na inspeção é observar, registrar e comunicar.', 30, { competency: 'seguranca' }),
      ], 'Você'),
      dec('n5', 'No diagrama, o que o disjuntor representa?', [
        safe('a', 'Um equipamento de manobra capaz de interromper correntes, comandado pela proteção.', 'fim', 'Correto, em nível conceitual.', 15, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'Um transformador de força.', 'fim', 'Não. Revise a simbologia do diagrama.', 0, { competency: 'interpretacao_projetos', reference: 'doc-diagrama-unifilar' }),
      ], 'Supervisora Helena'),
      end('fim', 'Inspeção concluída sem exposição a risco.'),
    ),
  },
  {
    ...base,
    id: 'm11-coop-cidade', name: 'Força-tarefa na Cidade em Expansão', category: 'trabalho_equipe', difficulty: 3, region: 'cidade', giverNpc: 'encarregado',
    description: 'Missão cooperativa: coordene a equipe na obra da nova rede.', prerequisites: { missions: ['m01-boas-vindas'] }, xp: 280, coop: { minPlayers: 2 },
    references: ['doc-treinamentos-trilhas', 'doc-seg-direito-recusa'], competencies: ['trabalho_equipe', 'seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Encarregado Marcos', 'Força-tarefa na obra! Em modo multiplayer, chame sua equipe. Em modo solo, o aprendiz Lucas acompanha você.', 'n2'),
      obj('n2', 'Vá até a obra da nova rede', 'visit', 'obra', 'n3'),
      dec('n3', 'Antes de iniciar, o que a equipe deve fazer?', [
        safe('a', 'Reunir todos para alinhar tarefas, riscos e comunicação (diálogo de segurança).', 'n4', 'Correto. O alinhamento prévio garante que todos saibam o plano e os riscos.', 20, { competency: 'trabalho_equipe' }),
        neutral('b', 'Cada um começa sua parte e se fala depois.', 'n4', 'Sem alinhamento, aumenta o risco de interferência entre tarefas.', 0, { competency: 'trabalho_equipe', reference: 'doc-seg-direito-recusa' }),
      ], 'Encarregado Marcos'),
      dec('n4', 'O aprendiz Lucas percebe algo estranho, mas tem vergonha de falar. Como a equipe deve agir?', [
        safe('a', 'Incentivar que qualquer pessoa pare a atividade e fale quando perceber um risco.', 'fim', 'Correto. Uma equipe segura valoriza todas as vozes.', 20, { competency: 'trabalho_equipe' }),
        unsafe('b', 'Mandar ele ficar quieto para não atrasar.', 'Simulação interrompida: silenciar alertas destrói a principal barreira de uma equipe — a comunicação.', 'doc-seg-direito-recusa', { competency: 'trabalho_equipe' }),
      ], 'Eletricista Aprendiz Lucas'),
      end('fim', 'Equipe coordenada com segurança!'),
    ),
  },
  {
    ...base,
    id: 'm12-comunicacao-ocorrencia', name: 'Comunicando uma ocorrência', category: 'comunicacao_ocorrencias', difficulty: 2, region: 'campo', giverNpc: 'motorista',
    description: 'A caminho da base, você encontra um poste danificado na estrada.', prerequisites: { missions: ['m04-riscos-campo'] }, xp: 180,
    references: ['doc-seg-direito-recusa'], competencies: ['resolucao_problemas', 'seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Motorista Bruno', 'Olha ali! Aquele poste perto da curva está inclinado depois da batida de um carro.', 'n2'),
      obj('n2', 'Observe o poste danificado à distância', 'visit', 'poste_danificado', 'n3'),
      dec('n3', 'Como comunicar essa ocorrência?', [
        safe('a', 'Pelo canal oficial, informando local exato, situação observada, riscos a terceiros e se há vítimas.', 'n4', 'Correto. Comunicação objetiva e completa agiliza o atendimento.', 20, { competency: 'resolucao_problemas' }),
        neutral('b', 'Mando mensagem num grupo pessoal de amigos.', 'n4', 'Grupos informais não garantem que a informação chegue a quem deve agir. Use o canal oficial.', 0, { competency: 'resolucao_problemas', reference: 'doc-seg-direito-recusa' }),
      ], 'Motorista Bruno'),
      dec('n4', 'Enquanto aguarda, um morador quer passar por baixo do poste inclinado. O que fazer?', [
        safe('a', 'Orientá-lo a se afastar e sinalizar a área, sem me expor ao risco.', 'fim', 'Correto. Proteger terceiros sem se expor.', 15, { competency: 'seguranca' }),
        unsafe('b', 'Escorar o poste com o caminhão para ele passar.', 'Simulação interrompida: tentar estabilizar uma estrutura danificada sem avaliação e equipe adequada expõe todos a risco grave.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
      ], 'Morador'),
      end('fim', 'Ocorrência comunicada corretamente.'),
    ),
  },
];

export function getMission(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}
