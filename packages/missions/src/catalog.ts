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
  // ── Missões de setor (m13–m20): a primeira missão de cada função ──────────────
  {
    ...base,
    id: 'm13-setor-eletricista', name: 'Primeiro plantão do eletricista', category: 'reconhecimento_estruturas', difficulty: 1, region: 'rede', giverNpc: 'eletricista_exp',
    description: 'Reconheça os componentes da estrutura demonstrativa e pratique a inspeção visual com registro.', prerequisites: {}, xp: 140,
    references: ['doc-proc-inspecao-visual', 'doc-seg-epi'], competencies: ['seguranca', 'identificacao_equipamentos'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Eletricista Célia', 'Seu primeiro plantão começa com observação. Vá até a estrutura demonstrativa, reconheça os componentes e registre o que encontrar antes de concluir qualquer coisa.', 'n2'),
      obj('n2', 'Inspecione o transformador da Estrutura A', 'inspect', 'transformador', 'n3', 'A estrutura fica na Rede de Distribuição. Aproxime-se e pressione E.'),
      obj('n3', 'Inspecione o isolador da Estrutura A', 'inspect', 'isolador', 'n4'),
      dec('n4', 'Durante a inspeção, você nota uma mancha escura na base do transformador. O que faz?', [
        safe('a', 'Registro a observação e comunico pelo canal oficial, sem tocar no equipamento.', 'n5', 'Correto. A inspeção visual observa e comunica; não interfere no equipamento.', 20, { competency: 'seguranca' }),
        neutral('b', 'Tiro uma foto e sigo a inspeção, deixando para comentar no fim.', 'n5', 'A foto ajuda, mas a comunicação deve ocorrer assim que a anomalia é percebida.', 10, { competency: 'resolucao_problemas', reference: 'doc-proc-inspecao-visual' }),
        unsafe('c', 'Limpo a mancha com um pano para ver se é apenas sujeira.', 'Simulação interrompida: tocar ou interferir em equipamento da rede durante a inspeção expõe você a riscos e apaga evidências. Registre e comunique.', 'doc-proc-inspecao-visual', { competency: 'seguranca' }),
      ], 'Você'),
      dec('n5', 'Qual é o produto esperado de uma inspeção visual?', [
        safe('a', 'Um registro objetivo das anomalias aparentes, com local e descrição.', 'fim', 'Correto. O registro alimenta o planejamento de quem tem competência para corrigir.', 15, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'Um conserto rápido dos defeitos mais simples.', 'fim', 'Não. Inspeção não é execução; corrigir sem planejamento pode criar novos riscos.', 0, { competency: 'seguranca', reference: 'doc-proc-inspecao-visual' }),
      ], 'Eletricista Célia'),
      end('fim', 'Primeiro plantão concluído com observação, registro e comunicação.'),
    ),
  },
  {
    ...base,
    id: 'm14-setor-seguranca', name: 'DDS na prática', category: 'identificacao_riscos', difficulty: 2, region: 'campo', giverNpc: 'tst',
    description: 'Conduza um diálogo de segurança antes da atividade e pratique a escuta da equipe.', prerequisites: {}, xp: 150,
    references: ['doc-seg-analise-risco', 'doc-seg-epc'], competencies: ['seguranca', 'trabalho_equipe'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Técnica de Segurança Renata', 'Hoje você conduz o diálogo de segurança. Comece observando o local da ocorrência e depois converse com a equipe.', 'n2'),
      obj('n2', 'Observe o local da ocorrência no Campo Operacional', 'visit', 'ocorrencia', 'n3', 'Siga a estrada principal para o sul.'),
      dec('n3', 'Antes de iniciar o diálogo, o que você faz?', [
        safe('a', 'Ouço a equipe, confirmo os riscos do local e combino os controles com todos.', 'n4', 'Correto. O diálogo de segurança é participativo e parte da condição real do local.', 20, { competency: 'trabalho_equipe' }),
        neutral('b', 'Leio o procedimento em voz alta e sigo para a atividade.', 'n4', 'Ler ajuda, mas sem escuta e confirmação dos riscos o diálogo perde efetividade.', 10, { competency: 'trabalho_equipe', reference: 'doc-seg-analise-risco' }),
        unsafe('c', 'Começo a atividade e falo com a equipe durante o serviço.', 'Simulação interrompida: sem alinhamento prévio, cada pessoa entra com uma leitura diferente dos riscos.', 'doc-seg-analise-risco', { competency: 'seguranca' }),
      ], 'Você'),
      dec('n4', 'Um colega diz que o EPI atrapalha e quer trabalhar sem ele. Como responde?', [
        safe('a', 'Explico que proteção coletiva e EPI são barreiras de controle, não opcionais, e reforço o combinado do local.', 'n5', 'Correto. Proteção não é negociável em área de risco.', 20, { competency: 'seguranca' }),
        neutral('b', 'Peço que ele converse com a supervisão antes de começar.', 'n5', 'Encaminhar é melhor do que ignorar, mas a orientação de segurança deve ser imediata.', 10, { competency: 'seguranca', reference: 'doc-seg-epc' }),
        unsafe('c', 'Deixo ele trabalhar sem EPI para não criar conflito.', 'Simulação interrompida: permitir a retirada de proteção expõe a pessoa e compromete a cultura de segurança.', 'doc-seg-epc', { competency: 'seguranca' }),
      ], 'Você'),
      obj('n5', 'Consulte o documento de análise de risco na Biblioteca', 'read', 'doc-seg-analise-risco', 'fim', 'Abra a Biblioteca (tecla B) e leia o documento indicado.'),
      end('fim', 'DDS conduzido com escuta, clareza e reforço das proteções.'),
    ),
  },
  {
    ...base,
    id: 'm15-setor-engenheiro', name: 'Conferindo o projeto da expansão', category: 'interpretacao_projetos', difficulty: 2, region: 'cidade', giverNpc: 'engenheiro',
    description: 'Compare a prancha da obra com a revisão vigente do projeto fictício.', prerequisites: {}, xp: 150,
    references: ['doc-projetos-revisao', 'doc-desenho-planta-perfil'], competencies: ['interpretacao_projetos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Engenheiro Paulo', 'A obra da nova rua deve usar a revisão mais recente do projeto. Confira a prancha antes de liberar a próxima etapa.', 'n2'),
      obj('n2', 'Inspecione a prancha do projeto na obra', 'interact', 'prancha_projeto', 'n3'),
      dec('n3', 'A prancha na obra é de uma revisão anterior. O que você faz?', [
        safe('a', 'Solicito a revisão vigente, registro a divergência e só libero a etapa com o documento correto.', 'n4', 'Correto. A revisão vigente é a referência para execução e conferência.', 25, { competency: 'interpretacao_projetos' }),
        neutral('b', 'Comparo as duas versões e sigo com a mais recente se a diferença parecer pequena.', 'n4', 'Comparar é útil, mas a liberação exige o documento vigente e o registro da divergência.', 10, { competency: 'resolucao_problemas', reference: 'doc-projetos-revisao' }),
        unsafe('c', 'Libero a etapa com a prancha antiga para não atrasar a obra.', 'Simulação interrompida: executar com documento superado pode gerar retrabalho e risco. A revisão vigente deve ser confirmada.', 'doc-projetos-revisao', { competency: 'interpretacao_projetos' }),
      ], 'Você'),
      obj('n4', 'Consulte o documento sobre revisões de projeto', 'read', 'doc-projetos-revisao', 'n5'),
      dec('n5', 'Por que a revisão vigente é tão importante?', [
        safe('a', 'Porque evita executar uma solução superada e mantém a rastreabilidade das decisões.', 'fim', 'Correto. Revisão e rastreabilidade caminham juntas.', 15, { competency: 'interpretacao_projetos' }),
        neutral('b', 'Porque é uma formalidade do escritório.', 'fim', 'Não. A revisão altera o que deve ser construído e conferido em campo.', 0, { competency: 'interpretacao_projetos', reference: 'doc-projetos-revisao' }),
      ], 'Engenheiro Paulo'),
      end('fim', 'Projeto conferido e divergência tratada com rastreabilidade.'),
    ),
  },
  {
    ...base,
    id: 'm16-setor-supervisor', name: 'Planejando a semana da equipe', category: 'planejamento_operacional', difficulty: 2, region: 'vila', giverNpc: 'supervisor',
    description: 'Organize prioridades, materiais e riscos antes de liberar as ordens de serviço.', prerequisites: {}, xp: 150,
    references: ['doc-proc-ordem-servico', 'doc-seg-analise-risco'], competencies: ['trabalho_equipe', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Monte a semana com a equipe. Comece conferindo com o almoxarifado o que já está disponível.', 'n2'),
      obj('n2', 'Converse com o almoxarife sobre os materiais da semana', 'talk', 'almoxarife', 'n3'),
      dec('n3', 'Duas ordens de serviço têm prazo curto e a equipe está no limite. O que você prioriza?', [
        safe('a', 'Redistribuo as tarefas considerando risco e competência de cada pessoa, e comunico o replanejamento.', 'n4', 'Correto. Planejar é ajustar com critério, não apenas acelerar.', 25, { competency: 'trabalho_equipe' }),
        neutral('b', 'Mantenho o plano e peço hora extra para todos.', 'n4', 'Hora extra pode ajudar, mas não substitui a análise de risco e competência.', 10, { competency: 'resolucao_problemas', reference: 'doc-seg-analise-risco' }),
        unsafe('c', 'Peço que a equipe acelere para cumprir os dois prazos.', 'Simulação interrompida: pressa não é critério de planejamento e aumenta a exposição a riscos.', 'doc-seg-analise-risco', { competency: 'seguranca' }),
      ], 'Você'),
      obj('n4', 'Consulte o documento sobre ordem de serviço', 'read', 'doc-proc-ordem-servico', 'n5'),
      dec('n5', 'O que deve ser conferido antes da saída para campo?', [
        safe('a', 'A ordem de serviço, os materiais e as condições previstas para o local.', 'fim', 'Correto. A conferência prévia evita retrabalho e surpresas em campo.', 15, { competency: 'resolucao_problemas' }),
        neutral('b', 'Apenas o combustível e o horário de saída.', 'fim', 'Combustível e horário importam, mas não bastam para uma saída segura.', 0, { competency: 'resolucao_problemas', reference: 'doc-proc-ordem-servico' }),
      ], 'Supervisora Helena'),
      end('fim', 'Semana planejada com prioridades, materiais e riscos alinhados.'),
    ),
  },
  {
    ...base,
    id: 'm17-setor-motorista', name: 'Rota segura até o campo', category: 'comunicacao_ocorrencias', difficulty: 2, region: 'campo', giverNpc: 'motorista',
    description: 'Faça a conferência do veículo e pratique a comunicação de uma ocorrência na estrada.', prerequisites: {}, xp: 140,
    references: ['doc-proc-veiculo-checklist', 'doc-proc-emergencia'], competencies: ['seguranca', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Motorista Bruno', 'Antes de pegar a estrada, faça a conferência do veículo. O checklist não é burocracia: é o que evita surpresa no meio do caminho.', 'n2'),
      obj('n2', 'Faça a conferência no veículo de linha viva', 'interact', 'veh_lv', 'n3'),
      dec('n3', 'O checklist aponta um item de segurança pendente. O que você faz?', [
        safe('a', 'Registro a pendência e comunico antes de sair, aguardando a liberação.', 'n4', 'Correto. O veículo só sai quando a condição é segura e registrada.', 20, { competency: 'seguranca' }),
        neutral('b', 'Anoto e verifico na volta, para não atrasar a equipe.', 'n4', 'A pendência de segurança deve ser tratada antes do deslocamento.', 10, { competency: 'resolucao_problemas', reference: 'doc-proc-veiculo-checklist' }),
        unsafe('c', 'Saio assim mesmo, porque o trajeto é curto.', 'Simulação interrompida: distância curta não elimina risco. Pendências de segurança são tratadas antes da saída.', 'doc-proc-veiculo-checklist', { competency: 'seguranca' }),
      ], 'Você'),
      obj('n4', 'Vá até o local da ocorrência na estrada', 'visit', 'ocorrencia', 'n5'),
      dec('n5', 'No caminho, você vê um condutor caído sobre a calçada. O que faz?', [
        safe('a', 'Mantenho distância, afasto as pessoas e comunico imediatamente pelo canal oficial.', 'fim', 'Correto. Todo condutor caído deve ser tratado como energizado.', 20, { competency: 'seguranca' }),
        unsafe('b', 'Desço do veículo para verificar de perto se está energizado.', 'Simulação interrompida: aproximar-se de condutor caído é exposição grave. A verificação é feita por equipe autorizada.', 'doc-proc-emergencia', { competency: 'seguranca' }),
      ], 'Você'),
      end('fim', 'Rota concluída com veículo conferido e ocorrência comunicada.'),
    ),
  },
  {
    ...base,
    id: 'm18-setor-almoxarife', name: 'Fechamento do almoxarifado', category: 'identificacao_equipamentos', difficulty: 1, region: 'vila', giverNpc: 'almoxarife',
    description: 'Confira devoluções do campo e mantenha a rastreabilidade dos materiais.', prerequisites: {}, xp: 130,
    references: ['doc-material-postes', 'doc-proc-ordem-servico'], competencies: ['identificacao_equipamentos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Seu Jorge (Almoxarife)', 'No fechamento, confira o que voltou do campo e o que segue na prateleira. Material sem identificação não entra no estoque.', 'n2'),
      obj('n2', 'Interaja com a bancada de conferência', 'interact', 'bancada_almox', 'n3'),
      dec('n3', 'Uma peça retornou sem identificação. O que você faz?', [
        safe('a', 'Separo a peça e confiro no cadastro de materiais antes de guardar.', 'n4', 'Correto. A identificação garante rastreabilidade e evita aplicar a peça errada.', 20, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'Guardo na prateleira mais próxima para organizar depois.', 'n4', 'Sem identificação, a peça pode ser aplicada incorretamente. Confira antes de guardar.', 10, { competency: 'resolucao_problemas', reference: 'doc-material-postes' }),
        unsafe('c', 'Descarto a peça para não sujar o estoque.', 'Simulação interrompida: descartar material sem conferência gera perda e quebra a rastreabilidade.', 'doc-material-postes', { competency: 'resolucao_problemas' }),
      ], 'Você'),
      obj('n4', 'Consulte o documento sobre postes e materiais', 'read', 'doc-material-postes', 'n5'),
      dec('n5', 'Por que a identificação do material importa?', [
        safe('a', 'Porque garante rastreabilidade, conferência correta e aplicação segura.', 'fim', 'Correto.', 15, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'Apenas para deixar a prateleira mais bonita.', 'fim', 'Não. A identificação é parte do controle de materiais.', 0, { competency: 'identificacao_equipamentos', reference: 'doc-material-postes' }),
      ], 'Seu Jorge (Almoxarife)'),
      end('fim', 'Fechamento concluído com estoque conferido e rastreável.'),
    ),
  },
  {
    ...base,
    id: 'm19-setor-instrutor', name: 'Preparando uma aula prática', category: 'fundamentos_eletrotecnica', difficulty: 2, region: 'vila', giverNpc: 'instrutor',
    description: 'Prepare uma aula prática que comece pela integração e pelos limites do simulador.', prerequisites: {}, xp: 140,
    references: ['doc-treinamento-integracao', 'doc-eletrotecnica-fundamentos'], competencies: ['conhecimento_tecnico', 'trabalho_equipe'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Instrutora Ana', 'Sua aula prática precisa começar pela integração: regras, riscos e canal de dúvidas. Depois vêm os conceitos.', 'n2'),
      obj('n2', 'Vá ao Centro de Treinamento', 'visit', 'treinamento', 'n3'),
      dec('n3', 'Um aluno pergunta se o jogo vale como treinamento real. O que você responde?', [
        safe('a', 'Explico que o jogo é educacional, reforça conceitos e não substitui formação, certificação ou autorização.', 'n4', 'Correto. O simulador nunca substitui treinamento formal.', 20, { competency: 'conhecimento_tecnico' }),
        neutral('b', 'Digo que vale como uma introdução divertida ao assunto.', 'n4', 'Como introdução, sim; como substituição de treinamento, não. A distinção precisa ficar clara.', 10, { competency: 'trabalho_equipe', reference: 'doc-treinamento-integracao' }),
        unsafe('c', 'Digo que substitui o treinamento prático, porque simula tudo.', 'Simulação interrompida: nenhum simulador substitui formação formal, prática supervisionada e autorização.', 'doc-treinamento-integracao', { competency: 'seguranca' }),
      ], 'Você'),
      obj('n4', 'Consulte o documento de integração de colaboradores', 'read', 'doc-treinamento-integracao', 'n5'),
      dec('n5', 'Como fechar a aula?', [
        safe('a', 'Recapitulo os riscos, retomo os conceitos e abro espaço para dúvidas.', 'fim', 'Correto. Fechar com recapitulação e escuta consolida o aprendizado.', 15, { competency: 'trabalho_equipe' }),
        neutral('b', 'Entrego a lista de leitura e encerro.', 'fim', 'A leitura complementa, mas o fechamento da aula pede recapitulação e dúvidas.', 0, { competency: 'conhecimento_tecnico', reference: 'doc-treinamento-integracao' }),
      ], 'Instrutora Ana'),
      end('fim', 'Aula prática preparada com integração, conceitos e limites claros.'),
    ),
  },
  {
    ...base,
    id: 'm20-setor-operador', name: 'Leitura do diagrama da subestação', category: 'inspecao_equipamentos', difficulty: 3, region: 'subestacao', giverNpc: 'supervisor',
    description: 'Leia o diagrama unifilar fictício e pratique a inspeção sem operar equipamentos.', prerequisites: {}, xp: 160,
    references: ['doc-diagrama-fluxo', 'doc-diagrama-simbologia'], competencies: ['identificacao_equipamentos', 'interpretacao_projetos'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Antes de qualquer inspeção, leia o diagrama. Ele mostra o caminho da energia e a função de cada equipamento.', 'n2'),
      obj('n2', 'Consulte o diagrama unifilar da subestação', 'interact', 'diagrama_se', 'n3'),
      dec('n3', 'No diagrama, o disjuntor aparece entre o barramento e o transformador. O que isso representa?', [
        safe('a', 'Um equipamento de manobra e proteção no caminho da energia.', 'n4', 'Correto, em nível conceitual.', 20, { competency: 'identificacao_equipamentos' }),
        neutral('b', 'Um ponto de medição de consumo.', 'n4', 'Não. A medição é representada por outro símbolo. Revise a legenda do diagrama.', 0, { competency: 'interpretacao_projetos', reference: 'doc-diagrama-simbologia' }),
      ], 'Você'),
      obj('n4', 'Inspecione o painel de comando', 'interact', 'painel_se', 'n5'),
      dec('n5', 'O painel indica um alarme de proteção. Qual é a sua ação?', [
        safe('a', 'Registro o alarme e comunico imediatamente à supervisão e ao centro de operação, sem operar nada.', 'fim', 'Correto. Inspeção visual não inclui manobra.', 25, { competency: 'seguranca' }),
        neutral('b', 'Aguardo alguém aparecer para comentar o alarme.', 'fim', 'Aguardar sem comunicar deixa a condição sem tratamento. O alarme deve ser comunicado imediatamente.', 5, { competency: 'resolucao_problemas', reference: 'doc-diagrama-fluxo' }),
        unsafe('c', 'Rearmo o disjuntor para limpar o alarme.', 'Simulação interrompida: manobras exigem autorização, comunicação e procedimento. Inspeção não opera equipamentos.', 'doc-diagrama-fluxo', { competency: 'seguranca' }),
      ], 'Você'),
      end('fim', 'Diagrama interpretado e alarme comunicado sem manobra indevida.'),
    ),
  },
];

export function getMission(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}
