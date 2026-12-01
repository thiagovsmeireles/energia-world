import { base, chk, clue, dec, dlg, end, item, neutral, nodes, obj, quiz, ramo, safe, unsafe } from './authoring';
import type { Mission } from './types';

/**
 * Trilhas por setor: introdução (m13–m20, em catalog.ts) → intermediária → desafio.
 * Cada missão usa SOMENTE alvos que existem no mundo/biblioteca (há teste que garante isso).
 * Conteúdo demonstrativo: só atitudes (parar, comunicar, consultar, registrar, verificar autorização).
 * Convenção de pistas: a opção que exige pista rende mais pontos; sempre existe uma opção segura livre.
 */
export const TRAIL_MISSIONS: Mission[] = [
  // ───────────────────────── ELETRICISTA ─────────────────────────
  {
    ...base,
    id: 'm21-eletricista-pistas-estrutura', name: 'Investigando um ruído na rede', category: 'inspecao_equipamentos', difficulty: 2, region: 'rede', giverNpc: 'eletricista_exp',
    description: 'Moradores relatam um ruído em dias de chuva. Colete pistas sem tocar em nada e escolha o melhor encaminhamento.',
    prerequisites: { missions: ['m13-setor-eletricista'] }, xp: 190,
    references: ['doc-proc-inspecao-visual', 'doc-estrutura-componentes', 'doc-seg-trabalho-altura'], competencies: ['seguranca', 'identificacao_equipamentos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Eletricista Célia', 'Moradores da Rede de Distribuição relataram um ruído intermitente em dias de chuva. Sua tarefa é investigar sem tocar em nada. Colete as pistas que conseguir — com ao menos duas você já pode decidir, mas quanto mais pistas, melhores serão suas opções.', 'n2'),
      chk('n2', 'Faça a ronda de investigação (mínimo 2 de 3)', [
        item('placa', 'Leia a placa de configurações de rede', 'interact', 'placa_config', clue('c_placa', 'Placa de configurações', 'A placa lembra que as configurações reais seguem o projeto aprovado: o que se vê aqui é ilustrativo.')),
        item('estrutura', 'Abra a Estrutura Demonstrativa A no Visualizador Técnico', 'inspect', 'estrutura-demo-a', clue('c_componentes', 'Componentes registrados', 'Você conferiu quais componentes formam a estrutura e onde cada um fica. Um registro objetivo ajuda quem vai corrigir.')),
        item('casa', 'Observe a Residência 1, de onde partiu o relato', 'visit', 'casa1', clue('c_relato', 'Relato da moradora', 'A moradora só percebe o ruído em dias de chuva e diz que ele some quando o tempo firma. A condição associada deve entrar no registro.')),
      ], 'n3', { required: 2, hint: 'Qualquer ordem. Com 2 itens concluídos, o botão "Concluir investigação" é liberado.' }),
      dec('n3', 'Com a ronda feita, qual encaminhamento você escolhe?', [
        safe('a', 'Registro o relato (ruído só na chuva) junto com o que observei e comunico a Célia com as evidências, sem intervir.', 'n4', 'Correto. Associar a condição relatada à observação torna o registro útil para quem planeja a correção.', 30, { competency: 'resolucao_problemas', requiresClue: 'c_relato', setFlags: ['f_relato_registrado'] }),
        safe('b', 'Registro o que observei e comunico a Célia, sem intervir.', 'n4', 'Correto, mas o registro ficou mais pobre: sem associar a condição relatada, quem planeja perde um dado importante.', 15, { competency: 'seguranca' }),
        neutral('c', 'Aguardo alguns dias para ver se o ruído se repete antes de falar com alguém.', 'n4', 'Esperar não é comunicar. Uma anomalia percebida deve ser registrada e comunicada assim que identificada.', 5, { competency: 'resolucao_problemas', reference: 'doc-proc-inspecao-visual' }),
        unsafe('d', 'Subo no poste para ouvir o ruído de perto.', 'Simulação interrompida: acesso em altura exige planejamento, autorização e equipe qualificada. Uma inspeção visual observa do chão e comunica.', 'doc-seg-trabalho-altura', { competency: 'seguranca' }),
      ], 'Você'),
      quiz('n4', 'Qual é o principal produto de uma inspeção visual de estrutura?', [
        'Um registro objetivo das anomalias aparentes, com local e descrição.',
        'A correção imediata dos defeitos simples que encontrei.',
        'A autorização para operar o equipamento inspecionado.',
      ], 'a', 'A inspeção visual observa e registra; a correção cabe a quem tem competência, planejamento e autorização.', 'n5', { competency: 'identificacao_equipamentos', reference: 'doc-proc-inspecao-visual', speaker: 'Eletricista Célia' }),
      dlg('n5', 'Eletricista Célia', 'Obrigada pelo registro. Com ele, o planejamento consegue seguir.', 'fim', [
        { flag: 'f_relato_registrado', text: 'Excelente: ligar o relato da moradora à condição observada (chuva) deixa o registro muito mais útil para o planejamento.' },
      ]),
      end('fim', 'Investigação concluída: observar, registrar e comunicar — sem tocar no equipamento.'),
    ),
  },
  {
    ...base,
    id: 'm22-eletricista-desafio-campo', name: 'Desafio: poste inclinado após o temporal', category: 'inspecao_equipamentos', difficulty: 3, region: 'campo', giverNpc: 'eletricista_exp',
    description: 'Ronda inicial no Campo Operacional: orientar o aprendiz, comunicar com informação completa e tratar o cabo no chão como energizado.',
    prerequisites: { missions: ['m21-eletricista-pistas-estrutura'], minLevel: 2 }, xp: 280,
    references: ['doc-seg-direito-recusa', 'doc-proc-emergencia', 'doc-estrutura-tipos'], competencies: ['seguranca', 'trabalho_equipe', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Eletricista Célia', 'Temporal no Campo Operacional: há um poste inclinado e um cabo no chão. Você conduz a ronda inicial. Observar, afastar, comunicar — nada de intervir.', 'n2'),
      chk('n2', 'Ronda inicial (mínimo 2 de 3)', [
        item('cabo', 'Observe o local da ocorrência', 'visit', 'ocorrencia', clue('c_cabo', 'Cabo no chão', 'Há um condutor caído. Ele deve ser tratado como energizado, e a distância é a proteção.')),
        item('poste', 'Observe o poste danificado', 'visit', 'poste_danificado', clue('c_poste', 'Poste inclinado', 'O poste inclinado pode ceder: a área precisa ser isolada e a informação deve chegar completa a quem vai atender.')),
        item('lucas', 'Converse com o aprendiz Lucas', 'talk', 'aprendiz', clue('c_lucas', 'Pedido do aprendiz', 'Lucas quer chegar perto para fazer fotos melhores. Ele precisa de orientação, não apenas de uma ordem.')),
      ], 'n3', { required: 2, hint: 'Visite os pontos do Campo Operacional e fale com o Lucas. Com 2 itens, você já pode concluir.' }),
      dec('n3', 'O aprendiz Lucas quer chegar mais perto do poste para tirar fotos "melhores". O que você faz?', [
        safe('a', 'Peço que ele recue, explico o porquê e combino fotos à distância, enquanto comunico a situação.', 'n4', 'Correto. Orientar com explicação ensina a identificar o risco, não só a obedecer.', 30, { competency: 'trabalho_equipe', requiresClue: 'c_lucas', setFlags: ['f_orientou'] }),
        safe('b', 'Peço que ele recue e comunico a situação.', 'n4', 'Correto, mas sem explicar o motivo você perde a chance de ensinar.', 15, { competency: 'seguranca' }),
        neutral('c', 'Peço que ele aguarde e sigo a ronda sem explicar nada.', 'n4', 'Pedir para aguardar ajuda, mas sem explicação o aprendiz não aprende a reconhecer o risco.', 5, { competency: 'trabalho_equipe', setFlags: ['f_sem_explicar'] }),
        unsafe('d', 'Deixo que ele tire as fotos rapidamente e depois saia.', 'Simulação interrompida: aproximar-se de poste inclinado e de condutor caído expõe a pessoa a risco. Registros são feitos à distância segura.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
      ], 'Você'),
      ramo('n4', [['f_orientou', 'n4a']], 'n4b'),
      dlg('n4a', 'Lucas', 'Entendi! Ficar longe e fotografar à distância também protege quem chega depois. Obrigado por explicar.', 'n5'),
      dlg('n4b', 'Lucas', 'Tá bom... mas ainda não entendi por que não posso chegar perto.', 'n5'),
      dec('n5', 'Qual informação você inclui ao comunicar a ocorrência pelo canal oficial?', [
        safe('a', 'Local, condição observada, pessoas ou veículos expostos, que a área foi isolada e que o poste inclinado pode ceder.', 'n6', 'Correto. Comunicação completa permite que a equipe certa seja acionada com o recurso certo.', 25, { competency: 'resolucao_problemas', requiresClue: 'c_poste' }),
        safe('b', 'Local, condição observada e pessoas expostas.', 'n6', 'Correto, porém faltou registrar o risco do poste, que muda o atendimento.', 15, { competency: 'resolucao_problemas' }),
        neutral('c', 'Só o local, para ser rápido.', 'n6', 'Informação incompleta atrasa o atendimento. Local, situação e riscos precisam ir juntos.', 0, { competency: 'resolucao_problemas', reference: 'doc-proc-emergencia' }),
      ], 'Eletricista Célia'),
      quiz('n6', 'Como tratar um cabo no chão após o temporal?', [
        'Como energizado: manter distância, afastar pessoas e comunicar.',
        'Como desenergizado se não houver faíscas à vista.',
        'Como seguro depois que a chuva parar.',
      ], 'a', 'Condutor caído deve sempre ser tratado como energizado. A verificação é feita por equipe autorizada.', 'n7', { competency: 'seguranca', reference: 'doc-seg-direito-recusa' }),
      ramo('n7', [['f_sem_explicar', 'fim_parcial']], 'fim'),
      end('fim', 'Ronda concluída: pessoas protegidas, aprendiz orientado e ocorrência comunicada com informação completa.'),
      end('fim_parcial', 'Ronda concluída com segurança, mas o aprendiz ficou sem entender o motivo. Orientar com explicação é parte do trabalho.', 'PARCIAL'),
    ),
  },

  // ───────────────────────── SEGURANÇA DO TRABALHO ─────────────────────────
  {
    ...base,
    id: 'm23-seguranca-ronda-riscos', name: 'Ronda de riscos no campo', category: 'identificacao_riscos', difficulty: 2, region: 'campo', giverNpc: 'tst',
    description: 'Percorra três pontos do Campo Operacional, colete as pistas de risco e defina a prioridade de comunicação.',
    prerequisites: { missions: ['m14-setor-seguranca'] }, xp: 200,
    references: ['doc-seg-analise-risco', 'doc-seg-epc', 'doc-seg-bloqueio'], competencies: ['seguranca', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Técnica de Segurança Renata', 'A ronda de riscos de hoje é sua. Percorra os três pontos do Campo Operacional, em qualquer ordem, e anote o que vê. Depois você decide o que comunicar primeiro.', 'n2'),
      chk('n2', 'Percorra os três pontos da ronda', [
        item('cabo', 'Local da ocorrência após o temporal', 'visit', 'ocorrencia', clue('c_cabo2', 'Condutor caído e curiosos', 'Há um condutor caído e pessoas se aproximando para olhar: risco de contato e de aglomeração.')),
        item('poste', 'Poste danificado', 'visit', 'poste_danificado', clue('c_poste2', 'Poste inclinado ao lado da via', 'O poste inclinado fica junto à via: risco de queda e de interferência no trânsito.')),
        item('e12', 'Estrutura 12', 'visit', 'estrutura12', clue('c_e12', 'Estrutura sem sinalização', 'A área da Estrutura 12 não tem sinalização visível de isolamento.')),
      ], 'n3', { hint: 'Os três pontos ficam no Campo Operacional.' }),
      dec('n3', 'Qual risco você trata como prioridade para comunicar primeiro?', [
        safe('a', 'O condutor caído com pessoas por perto: afasto o público e comunico imediatamente, depois os demais.', 'n4', 'Correto. Quando há pessoas expostas, proteger e comunicar vem antes de tudo. Os demais riscos entram em seguida, organizados.', 30, { competency: 'seguranca', requiresClue: 'c_cabo2', setFlags: ['f_priorizou_pessoas'] }),
        safe('b', 'Comunico o conjunto da ronda ao responsável, indicando primeiro o que envolve pessoas expostas.', 'n4', 'Correto. Comunicar o conjunto organizado por gravidade é um bom caminho; faltou a ação imediata de afastar as pessoas.', 15, { competency: 'resolucao_problemas' }),
        neutral('c', 'O poste inclinado, porque parece o mais fácil de resolver.', 'n4', 'Facilidade não é critério de prioridade. Riscos com pessoas expostas vêm primeiro.', 5, { competency: 'seguranca', reference: 'doc-seg-analise-risco' }),
        unsafe('d', 'Resolvo eu mesmo o risco mais simples e comunico depois.', 'Simulação interrompida: intervir antes de comunicar e sem análise expõe você e a equipe. A ordem correta é proteger, comunicar e aguardar quem é autorizado.', 'doc-seg-bloqueio', { competency: 'seguranca' }),
      ], 'Você'),
      quiz('n4', 'Na prevenção, qual a ordem de preferência entre proteções?', [
        'Proteção coletiva (EPC) primeiro; o EPI complementa.',
        'EPI sempre primeiro, a proteção coletiva é opcional.',
        'Tanto faz, desde que alguém esteja usando algum equipamento.',
      ], 'a', 'A prioridade é eliminar ou controlar o risco na fonte e proteger todos com medidas coletivas; o EPI protege o indivíduo e complementa.', 'n5', { competency: 'seguranca', reference: 'doc-seg-epc', speaker: 'Técnica de Segurança Renata' }),
      dec('n5', 'Renata pergunta como você registra a ronda.', [
        safe('a', 'Local, horário, risco observado, quem está exposto e o que foi comunicado.', 'n6', 'Correto. Um registro completo permite acompanhar e comprovar o que foi feito.', 20, { competency: 'resolucao_problemas' }),
        neutral('b', 'Uma foto sem descrição, que fala por si.', 'n6', 'Foto ajuda, mas sem local, horário e pessoas expostas o registro perde utilidade.', 5, { competency: 'resolucao_problemas', reference: 'doc-seg-analise-risco' }),
      ], 'Técnica de Segurança Renata'),
      dlg('n6', 'Técnica de Segurança Renata', 'Bom trabalho na ronda. O registro vai para o acompanhamento da equipe.', 'fim', [
        { flag: 'f_priorizou_pessoas', text: 'Boa ronda! Você colocou as pessoas em primeiro lugar e registrou com clareza. É isso que sustenta a cultura de segurança.' },
      ]),
      end('fim', 'Ronda concluída: riscos observados, priorizados e registrados.'),
    ),
  },
  {
    ...base,
    id: 'm24-seguranca-desafio-recusa', name: 'Desafio: a pressa e a análise de risco', category: 'seguranca_trabalho', difficulty: 4, region: 'campo', giverNpc: 'tst',
    description: 'O prazo aperta e a equipe quer começar sem fechar a análise de risco. Use o direito de parar com firmeza e respeito.',
    prerequisites: { missions: ['m23-seguranca-ronda-riscos'], minLevel: 2 }, xp: 300,
    references: ['doc-seg-direito-recusa', 'doc-seg-analise-risco', 'doc-seg-bloqueio'], competencies: ['seguranca', 'trabalho_equipe'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Técnica de Segurança Renata', 'Desafio de hoje: uma equipe quer avançar sem fechar a análise de risco. Você é a voz da segurança. Converse com o encarregado.', 'n2'),
      obj('n2', 'Converse com o encarregado Marcos', 'talk', 'encarregado', 'n3', 'Marcos está no Campo Operacional.'),
      dlg('n3', 'Encarregado Marcos', 'A OS está atrasada e o cliente está cobrando. Vamos começar agora; a análise de risco a gente fecha depois, na papelada.', 'n4'),
      dec('n4', 'Como você responde ao Marcos?', [
        safe('a', 'Peço para parar: sem a análise de risco concluída o serviço não começa. Ofereço ajuda para fechá-la agora, com a equipe.', 'n5', 'Correto. Interromper diante da dúvida é o comportamento valorizado, e oferecer ajuda mantém a relação de equipe.', 30, { competency: 'seguranca', setFlags: ['f_parou'] }),
        neutral('b', 'Digo que a decisão é dele, a equipe é dele.', 'n5', 'Segurança não é delegável por conveniência: quem percebe a falha tem o dever de se posicionar.', 0, { competency: 'trabalho_equipe', reference: 'doc-seg-direito-recusa', setFlags: ['f_omitiu'] }),
        unsafe('c', 'Libero para começar: a análise eu fecho em seguida.', 'Simulação interrompida: a análise de risco vem ANTES da atividade. Fechar depois transforma uma ferramenta de prevenção em formalidade.', 'doc-seg-analise-risco', { competency: 'seguranca' }),
      ], 'Você'),
      ramo('n5', [['f_parou', 'n5a']], 'n5b'),
      dlg('n5a', 'Encarregado Marcos', 'Tem razão. Vamos fechar a análise agora. Melhor atrasar um pouco do que expor a equipe.', 'n6'),
      dlg('n5b', 'Encarregado Marcos', 'Sem o seu posicionamento a equipe fica na dúvida e a cobrança aumenta. Preciso que você diga com clareza o que é seguro.', 'n6'),
      chk('n6', 'Reforce a cultura de segurança com a equipe', [
        item('recusa', 'Consulte o documento sobre parar diante da dúvida', 'read', 'doc-seg-direito-recusa', clue('c_direito', 'Direito de parar', 'Diante de dúvida ou de condição diferente do planejado, a decisão valorizada é interromper, comunicar e consultar o responsável.')),
        item('analise', 'Consulte o documento de análise de risco', 'read', 'doc-seg-analise-risco', clue('c_analise', 'Análise antes da tarefa', 'A análise de risco antecede a tarefa e orienta quais controles aplicar; não é papelada de fechamento.')),
      ], 'n7', { hint: 'Abra a Biblioteca (tecla B) e leia os dois documentos.' }),
      dec('n7', 'Como você registra e comunica a parada?', [
        safe('a', 'Registro o motivo da parada, comunico à supervisão e só retomo depois da análise concluída e conferida.', 'n8', 'Correto. A parada vira um registro rastreável e a retomada só acontece com a condição segura confirmada.', 30, { competency: 'seguranca', requiresClue: 'c_direito' }),
        safe('b', 'Registro a parada e comunico à supervisão.', 'n8', 'Correto. Falta definir o critério de retomada, que é o que fecha o ciclo.', 15, { competency: 'seguranca' }),
      ], 'Técnica de Segurança Renata'),
      quiz('n8', 'Quem pode exercer o direito de parar diante de uma condição de risco?', [
        'Qualquer pessoa da equipe que perceber a condição.',
        'Somente o encarregado da equipe.',
        'Ninguém: a atividade só para por ordem da gerência.',
      ], 'a', 'A cultura de segurança valoriza que qualquer pessoa pare e comunique diante de dúvida ou risco.', 'n9', { competency: 'seguranca', reference: 'doc-seg-direito-recusa' }),
      ramo('n9', [['f_omitiu', 'fim_parcial']], 'fim'),
      end('fim', 'Desafio concluído: a equipe parou, fechou a análise e retomou com a condição segura.'),
      end('fim_parcial', 'Desafio concluído, mas sem posicionamento firme. Quem percebe a falha precisa dizer; a segurança não pode depender de quem se cala.', 'PARCIAL'),
    ),
  },

  // ───────────────────────── ENGENHARIA ─────────────────────────
  {
    ...base,
    id: 'm25-engenheiro-memorial-lista', name: 'Memorial, planta e lista de materiais', category: 'interpretacao_projetos', difficulty: 2, region: 'cidade', giverNpc: 'engenheiro',
    description: 'Confira a lista de materiais contra o memorial e a planta do projeto fictício da expansão.',
    prerequisites: { missions: ['m15-setor-engenheiro'] }, xp: 200,
    references: ['doc-projetos-memorial', 'doc-desenho-planta-perfil', 'doc-desenho-escalas'], competencies: ['interpretacao_projetos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Engenheiro Paulo', 'A lista de materiais da expansão precisa bater com o memorial e com a planta. Faça a conferência, na ordem que preferir.', 'n2'),
      chk('n2', 'Confira os três documentos', [
        item('memorial', 'Leia o memorial descritivo e a lista de materiais', 'read', 'doc-projetos-memorial', clue('c_memorial', 'Memorial descritivo', 'O memorial descreve o que será construído; a lista de materiais deve decorrer dele. O que não está no memorial precisa de justificativa.')),
        item('planta', 'Leia sobre planta e perfil', 'read', 'doc-desenho-planta-perfil', clue('c_planta', 'Planta e perfil', 'A planta mostra o traçado e o perfil mostra o relevo ao longo dele. Juntos, localizam e conferem cada elemento.')),
        item('prancha', 'Consulte a prancha do projeto na obra', 'interact', 'prancha_projeto', clue('c_prancha', 'Prancha na obra', 'A prancha traz o código do projeto (fictício, DEMO) e a identificação da revisão em uso.')),
      ], 'n3', { hint: 'A prancha está na Obra da nova rede; os documentos estão na Biblioteca (tecla B).' }),
      dec('n3', 'Na lista de materiais há um item que não aparece no memorial. O que você faz?', [
        safe('a', 'Sinalizo a divergência ao autor do projeto, registro o item e aguardo a decisão antes de liberar a compra.', 'n4', 'Correto. Divergência entre lista e memorial se resolve na origem, com registro e decisão formal.', 30, { competency: 'interpretacao_projetos', requiresClue: 'c_memorial', setFlags: ['f_divergencia_formal'] }),
        safe('b', 'Registro a divergência e comunico à engenharia.', 'n4', 'Correto. Pode ser reforçado apontando que o item não decorre do memorial e pedindo decisão formal.', 15, { competency: 'resolucao_problemas' }),
        neutral('c', 'Mantenho o item na lista, por precaução.', 'n4', 'Precaução sem registro cria custo e oculta uma divergência que alguém precisa resolver.', 5, { competency: 'interpretacao_projetos', reference: 'doc-projetos-memorial' }),
        unsafe('d', 'Retiro o item da lista sem avisar, para fechar a conferência.', 'Simulação interrompida: alterar a lista sem registro quebra a rastreabilidade e pode retirar algo necessário. Alterações seguem o fluxo de revisão.', 'doc-projetos-memorial', { competency: 'interpretacao_projetos' }),
      ], 'Você'),
      quiz('n4', 'Por que a planta e o perfil são lidos juntos?', [
        'Porque se complementam: um mostra o traçado e o outro o relevo, e juntos permitem conferir a localização.',
        'Porque o perfil substitui a planta quando há pressa.',
        'Porque são o mesmo desenho com nomes diferentes.',
      ], 'a', 'A planta mostra a vista superior do traçado e o perfil mostra o relevo ao longo dele; a leitura conjunta evita erros de locação.', 'n5', { competency: 'interpretacao_projetos', reference: 'doc-desenho-planta-perfil' }),
      dec('n5', 'Uma cota da planta não confere com o que você mede no desenho impresso. O que faz?', [
        safe('a', 'Não deduzo: confirmo a escala e a legenda, registro a divergência e confirmo com o autor do desenho.', 'n6', 'Correto. A leitura depende da legenda e das convenções do documento; na dúvida, confirme na fonte.', 20, { competency: 'interpretacao_projetos' }),
        neutral('b', 'Uso a medida que fiz com a régua, ela é mais prática.', 'n6', 'Medir direto no impresso ignora a escala e a legenda do documento. Confirme antes de usar qualquer valor.', 0, { competency: 'interpretacao_projetos', reference: 'doc-desenho-escalas' }),
      ], 'Engenheiro Paulo'),
      dlg('n6', 'Engenheiro Paulo', 'Conferência registrada. Obrigado.', 'fim', [
        { flag: 'f_divergencia_formal', text: 'Conferência registrada e divergência formalizada. Assim a lista e o projeto voltam a contar a mesma história.' },
      ]),
      end('fim', 'Lista, memorial e planta conferidos com rastreabilidade.'),
    ),
  },
  {
    ...base,
    id: 'm26-engenheiro-desafio-obra', name: 'Desafio: a obra não bate com a prancha', category: 'interpretacao_projetos', difficulty: 4, region: 'cidade', giverNpc: 'engenheiro',
    description: 'A equipe encontrou algo diferente do projeto. Levante os fatos, pare a etapa seguinte e formalize a decisão.',
    prerequisites: { missions: ['m25-engenheiro-memorial-lista'], minLevel: 2 }, xp: 300,
    references: ['doc-projetos-revisao', 'doc-proc-ordem-servico', 'doc-seg-direito-recusa'], competencies: ['interpretacao_projetos', 'resolucao_problemas', 'seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Engenheiro Paulo', 'Desafio na Obra da nova rede: a equipe encontrou algo diferente do projeto. Levante os fatos antes de qualquer decisão.', 'n2'),
      chk('n2', 'Levante os fatos (mínimo 2 de 3)', [
        item('obra', 'Visite a Obra da nova rede', 'visit', 'obra', clue('c_obra', 'Posição divergente', 'A equipe relata que a base de um poste foi executada em posição diferente da indicada na prancha.')),
        item('prancha', 'Consulte a prancha do projeto', 'interact', 'prancha_projeto', clue('c_revisao2', 'Revisão em campo', 'A prancha em campo traz a identificação da revisão; ela precisa ser comparada com a revisão vigente antes de qualquer conclusão.')),
        item('doc', 'Leia o documento sobre revisões de projeto', 'read', 'doc-projetos-revisao', clue('c_doc_rev', 'Versão vigente', 'A revisão vigente substitui a anterior; executar com versão antiga gera retrabalho e risco.')),
      ], 'n3', { required: 2, hint: 'A prancha e a obra ficam na Cidade em Expansão; o documento está na Biblioteca (tecla B).' }),
      dec('n3', 'A base do poste foi executada em posição diferente da prancha. O que você decide?', [
        safe('a', 'Paro a etapa seguinte, confirmo a revisão vigente, registro a divergência e peço decisão formal da engenharia (revisar o projeto ou corrigir a execução).', 'n4', 'Correto. Parar, confirmar a versão e formalizar a decisão evita que a divergência vire retrabalho.', 30, { competency: 'interpretacao_projetos', requiresClue: 'c_revisao2', setFlags: ['f_formalizou'] }),
        safe('b', 'Paro a etapa seguinte e comunico a divergência à engenharia.', 'n4', 'Correto. Falta confirmar a revisão vigente e registrar para que a decisão seja formal.', 15, { competency: 'resolucao_problemas', setFlags: ['f_comunicou'] }),
        neutral('c', 'Sigo para a próxima etapa e resolvo a divergência no fim da obra.', 'n4', 'Executar sobre uma divergência conhecida aumenta o retrabalho. Pare e comunique antes.', 5, { competency: 'resolucao_problemas', reference: 'doc-projetos-revisao', setFlags: ['f_adiou'] }),
        unsafe('d', 'Altero o projeto no papel para refletir o que foi executado.', 'Simulação interrompida: alterações de projeto seguem o fluxo de revisão formal, com identificação da nova versão. Alterar no papel apaga a rastreabilidade.', 'doc-projetos-revisao', { competency: 'interpretacao_projetos' }),
      ], 'Você'),
      ramo('n4', [['f_formalizou', 'n4a'], ['f_comunicou', 'n4b']], 'n4c'),
      dlg('n4a', 'Engenheiro Paulo', 'Perfeito. Com a divergência formalizada, abro a revisão do projeto e a obra retoma com a versão certa.', 'n5'),
      dlg('n4b', 'Engenheiro Paulo', 'Obrigado por avisar. Para abrir a revisão vou precisar do registro do que você encontrou; me envie.', 'n5'),
      dlg('n4c', 'Engenheiro Paulo', 'A divergência chegou tarde: o que foi feito sobre ela pode virar retrabalho. Da próxima vez, pare e comunique na hora.', 'n5'),
      quiz('n5', 'O que deve acontecer com uma alteração de projeto?', [
        'Seguir o fluxo de revisão, com a nova versão claramente identificada.',
        'Ser feita diretamente na prancha de campo, para agilizar.',
        'Ser combinada verbalmente entre quem executa.',
      ], 'a', 'Cada revisão substitui a anterior e deve ser identificada com clareza, para que todos executem e conferam a mesma versão.', 'n6', { competency: 'interpretacao_projetos', reference: 'doc-projetos-revisao' }),
      ramo('n6', [['f_adiou', 'fim_parcial']], 'fim'),
      end('fim', 'Desafio concluído: etapa parada, versão confirmada e decisão formalizada pela engenharia.'),
      end('fim_parcial', 'Desafio concluído, mas a divergência foi adiada. Resolver tarde custa retrabalho; parar e comunicar na hora é o caminho.', 'PARCIAL'),
    ),
  },

  // ───────────────────────── SUPERVISÃO ─────────────────────────
  {
    ...base,
    id: 'm27-supervisor-pre-requisitos', name: 'Liberando a equipe com critério', category: 'planejamento_operacional', difficulty: 2, region: 'vila', giverNpc: 'supervisor',
    description: 'Antes de liberar a equipe, confira segurança, materiais e a sala de supervisão e decida com base nas pendências.',
    prerequisites: { missions: ['m16-setor-supervisor'] }, xp: 200,
    references: ['doc-proc-ordem-servico', 'doc-seg-analise-risco', 'doc-treinamento-integracao'], competencies: ['trabalho_equipe', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Antes de liberar a equipe para a próxima OS, confira três frentes: segurança, materiais e o quadro da supervisão. Qualquer ordem.', 'n2'),
      chk('n2', 'Confira as três frentes', [
        item('tst', 'Converse com a técnica de segurança', 'talk', 'tst', clue('c_tst', 'Análise de risco pendente', 'Renata informa que a análise de risco da OS ainda não foi revisada com a equipe.')),
        item('almox', 'Converse com o almoxarife', 'talk', 'almoxarife', clue('c_almox', 'Material pendente', 'Jorge informa que um item da lista da OS ainda não foi separado nem conferido.')),
        item('sala', 'Visite a Sala de Supervisão', 'visit', 'supervisao', clue('c_quadro', 'Quadro da supervisão', 'No quadro, a OS está marcada como "aguardando pendências".')),
      ], 'n3', { hint: 'Renata e Jorge estão na Vila Energia; a Sala de Supervisão fica ao sul.' }),
      dec('n3', 'Há duas pendências abertas e a equipe está pronta para sair. Qual é a sua decisão?', [
        safe('a', 'Mantenho a equipe até fechar análise de risco e material, comunico o novo plano e registro as pendências.', 'n4', 'Correto. Planejar é ajustar com critério: a equipe só sai quando as condições previstas estão confirmadas.', 30, { competency: 'resolucao_problemas', requiresClue: 'c_almox', setFlags: ['f_replanejou'] }),
        safe('b', 'Peço que a equipe aguarde e informo as pendências à gerência.', 'n4', 'Correto. Reforçar com um plano e prazos realistas tornaria a decisão ainda melhor.', 15, { competency: 'trabalho_equipe' }),
        neutral('c', 'Libero metade da equipe para adiantar o que der.', 'n4', 'Dividir a equipe sem fechar as pendências só espalha o risco. Resolva primeiro as condições previstas.', 5, { competency: 'resolucao_problemas', reference: 'doc-proc-ordem-servico' }),
        unsafe('d', 'Libero a equipe: as pendências se resolvem em campo.', 'Simulação interrompida: divergências entre OS e realidade devem ser tratadas ANTES da execução. Resolver em campo expõe a equipe a surpresas.', 'doc-proc-ordem-servico', { competency: 'seguranca' }),
      ], 'Você'),
      quiz('n4', 'O que deve ser conferido antes da saída para campo?', [
        'A ordem de serviço, os materiais e as condições previstas para o local.',
        'Somente o horário de saída e o combustível.',
        'Apenas se o cliente aprovou o prazo.',
      ], 'a', 'A OS descreve atividade, local, materiais e condições previstas; a equipe confere se ela corresponde ao que foi planejado.', 'n5', { competency: 'resolucao_problemas', reference: 'doc-proc-ordem-servico' }),
      dlg('n5', 'Supervisora Helena', 'Entendido. Vamos acompanhar as pendências de perto.', 'fim', [
        { flag: 'f_replanejou', text: 'Com as pendências registradas e o plano comunicado, o replanejamento fica rastreável. Boa decisão.' },
      ]),
      end('fim', 'Equipe liberada com critério: pendências registradas e plano comunicado.'),
    ),
  },
  {
    ...base,
    id: 'm28-supervisor-desafio-prioridades', name: 'Desafio: segunda-feira de ocorrência', category: 'planejamento_operacional', difficulty: 4, region: 'vila', giverNpc: 'supervisor',
    description: 'Uma ocorrência após o temporal e reciclagens vencendo: escale com critério de segurança e competência.',
    prerequisites: { missions: ['m27-supervisor-pre-requisitos'], minLevel: 2 }, xp: 290,
    references: ['doc-treinamento-reciclagem', 'doc-seg-analise-risco', 'doc-proc-emergencia'], competencies: ['trabalho_equipe', 'seguranca', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Segunda-feira cheia: uma ocorrência após o temporal e parte da equipe com reciclagem vencendo. Descubra o que é prioridade antes de escalar alguém.', 'n2'),
      chk('n2', 'Levante a situação (mínimo 2 de 3)', [
        item('base', 'Visite a Base Operacional', 'visit', 'base', clue('c_base', 'Prioridade na Base', 'A Base registra a ocorrência após o temporal como prioridade de atendimento.')),
        item('ana', 'Converse com a Instrutora Ana', 'talk', 'instrutor', clue('c_reciclagem', 'Reciclagens pendentes', 'Ana informa que parte da equipe está com a reciclagem periódica pendente.')),
        item('doc', 'Leia o documento sobre reciclagem', 'read', 'doc-treinamento-reciclagem', clue('c_doc', 'Por que reciclar', 'A reciclagem periódica mantém atualizada a capacidade da equipe e faz parte de estar apto ao trabalho.')),
      ], 'n3', { required: 2, hint: 'A Base e a Instrutora Ana ficam na Vila; o documento está na Biblioteca (tecla B).' }),
      dec('n3', 'Quem você escala para atender a ocorrência?', [
        safe('a', 'Escalo apenas quem está com as qualificações em dia, replanejo as demais tarefas e peço à Ana as reciclagens pendentes.', 'n4', 'Correto. Urgência não dispensa competência: escalar quem está apto e tratar as pendências em paralelo.', 30, { competency: 'seguranca', requiresClue: 'c_reciclagem', setFlags: ['f_escala_ok'] }),
        safe('b', 'Escalo a equipe e peço confirmação das qualificações antes da saída.', 'n4', 'Correto. Confirmar antes da saída é o mínimo; ter a informação de antemão deixaria a escala mais rápida e segura.', 15, { competency: 'trabalho_equipe' }),
        neutral('c', 'Peço voluntários e escalo quem se oferecer primeiro.', 'n4', 'Voluntariado ajuda o engajamento, mas a escala precisa de critério de competência e risco.', 5, { competency: 'trabalho_equipe', reference: 'doc-treinamento-reciclagem' }),
        unsafe('d', 'Escalo quem estiver mais perto, mesmo com reciclagem pendente: é urgente.', 'Simulação interrompida: urgência não substitui qualificação em dia. Escalar quem não está apto expõe a pessoa e a equipe.', 'doc-treinamento-reciclagem', { competency: 'seguranca' }),
      ], 'Você'),
      dlg('n4', 'Supervisora Helena', 'Escala feita. Vamos acompanhar o atendimento pelo canal oficial.', 'n5', [
        { flag: 'f_escala_ok', text: 'Escala feita com critério de competência e as pendências já em tratamento. Agora acompanhe o atendimento pelo canal oficial.' },
      ]),
      quiz('n5', 'Por que as reciclagens são periódicas?', [
        'Para manter a equipe atualizada e apta às atividades.',
        'Porque o conteúdo muda por completo a cada semana.',
        'Para ocupar a agenda em semanas de pouco trabalho.',
      ], 'a', 'A reciclagem periódica mantém conhecimentos e práticas atualizados e faz parte de manter a equipe apta ao trabalho.', 'fim', { competency: 'trabalho_equipe', reference: 'doc-treinamento-reciclagem' }),
      end('fim', 'Desafio concluído: ocorrência atendida por equipe apta e pendências de qualificação tratadas.'),
    ),
  },

  // ───────────────────────── MOTORISTA OPERACIONAL ─────────────────────────
  {
    ...base,
    id: 'm29-motorista-checklist-veiculo', name: 'Conferência completa do veículo', category: 'seguranca_trabalho', difficulty: 2, region: 'vila', giverNpc: 'motorista',
    description: 'Garagem, checklist e frota: investigue a observação registrada no veículo antes de decidir se ele sai.',
    prerequisites: { missions: ['m17-setor-motorista'] }, xp: 190,
    references: ['doc-proc-veiculo-checklist', 'doc-veiculos-frota', 'doc-proc-emergencia'], competencies: ['seguranca', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Motorista Bruno', 'Hoje a conferência é completa: garagem, documentos do checklist e frota. Qualquer ordem.', 'n2'),
      chk('n2', 'Faça a conferência', [
        item('garagem', 'Visite a Garagem', 'visit', 'garagem', clue('c_garagem', 'Observação no livro', 'O veículo escalado tem uma observação registrada sobre um item de segurança, ainda sem baixa.')),
        item('checklist', 'Leia o documento do checklist de veículo', 'read', 'doc-proc-veiculo-checklist', clue('c_check', 'Função do checklist', 'O checklist registra itens de segurança e documentação antes do deslocamento e ajuda a detectar problemas cedo.')),
        item('frota', 'Leia o documento sobre a frota', 'read', 'doc-veiculos-frota', clue('c_frota', 'Frota do jogo', 'Os veículos do jogo têm direção simplificada e não substituem habilitação nem treinamento.')),
      ], 'n3', { hint: 'A Garagem fica ao sul da Vila; os documentos estão na Biblioteca (tecla B).' }),
      dec('n3', 'O veículo escalado tem uma observação de segurança registrada que ainda não foi baixada. O que faz?', [
        safe('a', 'Peço ao responsável a liberação ou a troca por outro veículo e só saio com o item resolvido e registrado.', 'n4', 'Correto. A pendência de segurança se resolve antes do deslocamento e fica registrada.', 30, { competency: 'seguranca', requiresClue: 'c_garagem', setFlags: ['f_trocou'] }),
        safe('b', 'Aguardo a avaliação do responsável antes de sair.', 'n4', 'Correto. Complementar com o registro da decisão e a troca do veículo, se necessária, completa o ciclo.', 15, { competency: 'seguranca' }),
        neutral('c', 'Saio e aviso o responsável quando chegar ao destino.', 'n4', 'Avisar depois não resolve: a pendência de segurança deve ser tratada antes da saída.', 5, { competency: 'resolucao_problemas', reference: 'doc-proc-veiculo-checklist' }),
        unsafe('d', 'Saio assim mesmo: a observação é antiga.', 'Simulação interrompida: tempo de registro não elimina pendência de segurança. O veículo só sai quando a condição é segura e confirmada.', 'doc-proc-veiculo-checklist', { competency: 'seguranca' }),
      ], 'Você'),
      quiz('n4', 'Por que o checklist de veículo existe?', [
        'Para verificar itens de segurança e criar registro antes do deslocamento.',
        'Para provar que o motorista chegou no horário.',
        'Para substituir a inspeção do responsável pela frota.',
      ], 'a', 'A conferência antes do uso verifica segurança, documentação e condições de operação, e cria registro.', 'n5', { competency: 'seguranca', reference: 'doc-proc-veiculo-checklist' }),
      dlg('n5', 'Motorista Bruno', 'Conferência feita. Segurança primeiro, horário depois.', 'fim', [
        { flag: 'f_trocou', text: 'Você segurou o veículo até resolver a pendência e deixou tudo registrado. Era isso que eu queria ver.' },
      ]),
      end('fim', 'Conferência concluída: o veículo só segue quando a condição é segura.'),
    ),
  },
  {
    ...base,
    id: 'm30-motorista-desafio-chegada', name: 'Desafio: primeiro a chegar na ocorrência', category: 'comunicacao_ocorrencias', difficulty: 4, region: 'campo', giverNpc: 'motorista',
    description: 'Você é o primeiro no local do temporal: estacionar com segurança, proteger pessoas e comunicar.',
    prerequisites: { missions: ['m29-motorista-checklist-veiculo'], minLevel: 2 }, xp: 290,
    references: ['doc-proc-emergencia', 'doc-seg-epc', 'doc-proc-veiculo-checklist'], competencies: ['seguranca', 'resolucao_problemas', 'trabalho_equipe'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Motorista Bruno', 'Você é o primeiro a chegar na ocorrência após o temporal. Observe, proteja as pessoas e comunique. Ninguém precisa de herói.', 'n2'),
      chk('n2', 'Observe o local (mínimo 2 de 3)', [
        item('cabo', 'Observe o local da ocorrência', 'visit', 'ocorrencia', clue('c_cabo3', 'Condutor ao lado da via', 'Há um condutor caído visível ao lado da via.')),
        item('poste', 'Observe o poste danificado', 'visit', 'poste_danificado', clue('c_poste3', 'Poste perto do acesso', 'O poste inclinado fica perto do acesso do local.')),
        item('lucas', 'Converse com o aprendiz Lucas', 'talk', 'aprendiz', clue('c_lucas3', 'Pessoa exposta', 'O aprendiz Lucas está perto do local e precisa ser afastado.')),
      ], 'n3', { required: 2, hint: 'Todos os pontos ficam no Campo Operacional.' }),
      dec('n3', 'Como você posiciona o veículo e o que faz primeiro?', [
        safe('a', 'Paro em local seguro, sinalizo o acesso com o que há no veículo, afasto as pessoas e comunico pelo canal oficial.', 'n4', 'Correto. Proteger pessoas, isolar o acesso e comunicar são as prioridades de quem chega primeiro.', 30, { competency: 'seguranca', requiresClue: 'c_cabo3', setFlags: ['f_isolou'] }),
        safe('b', 'Paro em local seguro, afasto as pessoas e comunico pelo canal oficial.', 'n4', 'Correto. Sinalizar o acesso também protege quem chegar depois.', 15, { competency: 'seguranca' }),
        neutral('c', 'Fico no veículo aguardando a equipe, sem comunicar para não atrapalhar o canal.', 'n4', 'Quem chega primeiro tem o dever de comunicar. Silêncio deixa a ocorrência sem atendimento.', 0, { competency: 'resolucao_problemas', reference: 'doc-proc-emergencia' }),
        unsafe('d', 'Estaciono o mais perto possível do cabo, para facilitar o trabalho da equipe.', 'Simulação interrompida: aproximar o veículo de condutor caído e de poste inclinado expõe você e o veículo a risco. O local é tratado à distância segura.', 'doc-proc-emergencia', { competency: 'seguranca' }),
      ], 'Você'),
      ramo('n4', [['f_isolou', 'n4a']], 'n4b'),
      dlg('n4a', 'Lucas', 'Obrigado por sinalizar e me afastar. Agora entendi o tamanho do risco.', 'n5'),
      dlg('n4b', 'Lucas', 'Fiquei sem saber direito o que fazer... ainda bem que você chegou.', 'n5'),
      dec('n5', 'O canal oficial pede a informação mínima. O que você informa?', [
        safe('a', 'Local, situação, riscos e pessoas expostas, e o que já foi feito (pessoas afastadas, acesso sinalizado).', 'n6', 'Correto. A comunicação deve incluir local, situação e riscos para acionar o atendimento certo.', 20, { competency: 'resolucao_problemas' }),
        neutral('b', 'Só que há uma ocorrência, os detalhes eu passo quando a equipe chegar.', 'n6', 'Informação incompleta atrasa o atendimento. Local, situação e riscos precisam ir juntos.', 0, { competency: 'resolucao_problemas', reference: 'doc-proc-emergencia' }),
      ], 'Motorista Bruno'),
      quiz('n6', 'Quais são as prioridades em uma emergência?', [
        'Proteger pessoas, acionar os meios oficiais e isolar a área.',
        'Resolver a causa o quanto antes, mesmo sem capacitação.',
        'Registrar fotos antes de qualquer outra ação.',
      ], 'a', 'As prioridades são proteger pessoas, acionar os meios oficiais e isolar a área, sem tentar conter equipamentos sem capacitação.', 'fim', { competency: 'seguranca', reference: 'doc-proc-emergencia' }),
      end('fim', 'Desafio concluído: pessoas protegidas, acesso sinalizado e ocorrência comunicada com informação completa.'),
    ),
  },

  // ───────────────────────── ALMOXARIFADO ─────────────────────────
  {
    ...base,
    id: 'm31-almoxarife-rastreabilidade', name: 'Lote sem etiqueta', category: 'identificacao_equipamentos', difficulty: 2, region: 'vila', giverNpc: 'almoxarife',
    description: 'Um lote chegou sem a identificação completa. Investigue, consulte os documentos e preserve a rastreabilidade.',
    prerequisites: { missions: ['m18-setor-almoxarife'] }, xp: 190,
    references: ['doc-material-isoladores', 'doc-material-conectores', 'doc-materiais-almox'], competencies: ['identificacao_equipamentos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Seu Jorge (Almoxarife)', 'Chegou um lote novo sem a nota completa. Confira a bancada e consulte os documentos de materiais antes de dar entrada.', 'n2'),
      chk('n2', 'Confira a bancada e os documentos', [
        item('bancada', 'Interaja com a bancada de conferência', 'interact', 'bancada_almox', clue('c_lote', 'Lote sem etiqueta', 'Na bancada, parte do lote está sem etiqueta de identificação.')),
        item('iso', 'Leia o documento sobre isoladores', 'read', 'doc-material-isoladores', clue('c_iso', 'Aplicações diferentes', 'Isoladores têm aplicações diferentes: a identificação correta evita aplicar a peça errada.')),
        item('con', 'Leia o documento sobre conectores e acessórios', 'read', 'doc-material-conectores', clue('c_con', 'Conectores e acessórios', 'Conectores e acessórios também precisam de identificação e de conferência com a lista.')),
      ], 'n3', { hint: 'A bancada fica no Almoxarifado; os documentos estão na Biblioteca (tecla B).' }),
      dec('n3', 'Parte do lote chegou sem etiqueta. O que faz?', [
        safe('a', 'Separo as peças sem etiqueta, registro no recebimento e peço a identificação formal antes de dar entrada.', 'n4', 'Correto. Material sem identificação não entra no estoque; a pendência fica registrada e tem dono.', 30, { competency: 'identificacao_equipamentos', requiresClue: 'c_lote', setFlags: ['f_segregou'] }),
        safe('b', 'Separo as peças e comunico antes de dar entrada.', 'n4', 'Correto. Registrar no recebimento é o que dá rastreabilidade à pendência.', 15, { competency: 'resolucao_problemas' }),
        neutral('c', 'Dou entrada e etiqueto depois, quando sobrar tempo.', 'n4', 'Dar entrada sem identificação mistura o material com o estoque e perde a rastreabilidade.', 5, { competency: 'identificacao_equipamentos', reference: 'doc-materiais-almox' }),
        unsafe('d', 'Etiqueto pelo aspecto: deve ser igual às outras peças.', 'Simulação interrompida: identificar por aparência pode aplicar a peça errada. A identificação vem da documentação oficial.', 'doc-materiais-almox', { competency: 'identificacao_equipamentos' }),
      ], 'Você'),
      quiz('n4', 'Por que identificar corretamente os materiais?', [
        'Para garantir conferência, rastreabilidade e aplicação correta.',
        'Apenas para deixar o estoque esteticamente organizado.',
        'Para reduzir o número de itens cadastrados.',
      ], 'a', 'A identificação é parte do controle de materiais: permite conferir com a lista e evita aplicar a peça errada.', 'n5', { competency: 'identificacao_equipamentos', reference: 'doc-materiais-almox' }),
      dlg('n5', 'Seu Jorge (Almoxarife)', 'Recebimento registrado. Obrigado.', 'fim', [
        { flag: 'f_segregou', text: 'Peças separadas e recebimento registrado: é assim que o estoque continua confiável. Obrigado.' },
      ]),
      end('fim', 'Lote tratado com identificação, registro e rastreabilidade.'),
    ),
  },
  {
    ...base,
    id: 'm32-almoxarife-desafio-divergencia', name: 'Desafio: a OS não bate com o saldo', category: 'planejamento_operacional', difficulty: 3, region: 'vila', giverNpc: 'almoxarife',
    description: 'A lista da OS e o saldo do estoque divergem e a equipe quer a retirada agora. Apure a origem antes de liberar.',
    prerequisites: { missions: ['m31-almoxarife-rastreabilidade'], minLevel: 2 }, xp: 270,
    references: ['doc-proc-ordem-servico', 'doc-materiais-almox', 'doc-projetos-memorial'], competencies: ['resolucao_problemas', 'identificacao_equipamentos', 'trabalho_equipe'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Seu Jorge (Almoxarife)', 'A equipe quer retirar material para a OS, mas a lista da OS e o saldo do estoque não batem. Descubra a origem antes de liberar qualquer coisa.', 'n2'),
      chk('n2', 'Apure a divergência (mínimo 2 de 3)', [
        item('bancada', 'Confira a bancada de conferência', 'interact', 'bancada_almox', clue('c_saldo', 'Saldo diferente', 'O saldo conferido na bancada difere da lista da OS em um item.')),
        item('os', 'Leia o documento sobre ordem de serviço', 'read', 'doc-proc-ordem-servico', clue('c_os', 'Tratar antes de executar', 'Divergência entre OS e realidade deve ser comunicada e tratada antes da execução.')),
        item('helena', 'Converse com a Supervisora Helena', 'talk', 'supervisor', clue('c_sup', 'Origem da OS', 'Helena confirma que a OS foi emitida com base em uma versão anterior da lista de materiais.')),
      ], 'n3', { required: 2, hint: 'A bancada e a supervisora ficam na Vila; o documento está na Biblioteca (tecla B).' }),
      dec('n3', 'A equipe está na fila e pede a liberação imediata do material disponível. Qual é a sua decisão?', [
        safe('a', 'Não libero até confirmar a OS vigente com a supervisão; registro a divergência e informo a equipe sobre a nova previsão.', 'n4', 'Correto. Liberar sobre uma OS desatualizada leva material errado a campo; confirmar na fonte resolve a causa.', 30, { competency: 'resolucao_problemas', requiresClue: 'c_sup', setFlags: ['f_confirmou'] }),
        safe('b', 'Libero somente o que confere integralmente com a OS e retenho o item divergente, registrando o motivo.', 'n4', 'Correto. Liberar apenas o que confere e registrar o restante evita erro, mas a causa da divergência continua aberta.', 15, { competency: 'identificacao_equipamentos' }),
        neutral('c', 'Deixo a equipe decidir o que levar, eles conhecem a obra.', 'n4', 'A conferência é responsabilidade do almoxarifado; delegar à fila apaga a rastreabilidade.', 0, { competency: 'trabalho_equipe', reference: 'doc-materiais-almox' }),
        unsafe('d', 'Libero tudo para não atrasar e acerto o estoque depois.', 'Simulação interrompida: acertar depois apaga a rastreabilidade e pode levar a campo material errado. A divergência se trata antes da saída.', 'doc-proc-ordem-servico', { competency: 'resolucao_problemas' }),
      ], 'Você'),
      ramo('n4', [['f_confirmou', 'n4a']], 'n4b'),
      dlg('n4a', 'Seu Jorge (Almoxarife)', 'Perfeito. Com a OS confirmada, a liberação sai certa e o estoque continua confiável.', 'n5'),
      dlg('n4b', 'Seu Jorge (Almoxarife)', 'Boa cautela, mas a causa ainda está aberta: alguém precisa confirmar a versão vigente da OS.', 'n5'),
      quiz('n5', 'O que fazer ao notar que a OS e a realidade divergem?', [
        'Comunicar e tratar a divergência antes da execução.',
        'Executar e ajustar os registros depois.',
        'Ignorar se a diferença parecer pequena.',
      ], 'a', 'Divergências entre OS e campo devem ser comunicadas e tratadas antes da execução.', 'n6', { competency: 'resolucao_problemas', reference: 'doc-proc-ordem-servico' }),
      ramo('n6', [['f_confirmou', 'fim']], 'fim_parcial'),
      end('fim', 'Desafio concluído: OS confirmada, divergência registrada e material liberado com rastreabilidade.'),
      end('fim_parcial', 'Desafio concluído, mas a origem da divergência ficou aberta. Segurar a liberação até confirmar a OS vigente fecha o ciclo.', 'PARCIAL'),
    ),
  },

  // ───────────────────────── INSTRUTORIA ─────────────────────────
  {
    ...base,
    id: 'm33-instrutor-plano-integracao', name: 'Montando a integração da turma', category: 'fundamentos_eletrotecnica', difficulty: 2, region: 'vila', giverNpc: 'instrutor',
    description: 'Prepare o roteiro da integração: consulte a documentação, ouça a segurança e decida por onde começar.',
    prerequisites: { missions: ['m19-setor-instrutor'] }, xp: 190,
    references: ['doc-treinamento-integracao', 'doc-treinamento-reciclagem', 'doc-eletrotecnica-fundamentos'], competencies: ['conhecimento_tecnico', 'trabalho_equipe', 'seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Instrutora Ana', 'Vamos preparar a integração da turma nova. Consulte a documentação e converse com a segurança antes de montar o roteiro.', 'n2'),
      chk('n2', 'Prepare o roteiro', [
        item('doc', 'Leia o documento de integração de colaboradores', 'read', 'doc-treinamento-integracao', clue('c_int', 'Documento de integração', 'A integração apresenta regras, riscos e canais de dúvida antes das atividades.')),
        item('tst', 'Converse com a técnica de segurança Renata', 'talk', 'tst', clue('c_tst4', 'Pedido da segurança', 'Renata pede que a integração comece pelas regras de segurança e pelo direito de parar diante de dúvida.')),
        item('sala', 'Visite o Centro de Treinamento', 'visit', 'treinamento', clue('c_sala', 'Espaço da integração', 'O espaço está disponível, mas falta combinar como os alunos poderão tirar dúvidas durante a aula.')),
      ], 'n3', { hint: 'Renata e o Centro de Treinamento ficam na Vila; o documento está na Biblioteca (tecla B).' }),
      dec('n3', 'Como você abre a integração?', [
        safe('a', 'Começo pelas regras de segurança e pelo direito de parar diante de dúvida, e só depois apresento os conceitos.', 'n4', 'Correto. Abrir pela segurança define o tom e garante que ninguém inicie sem as regras do ambiente.', 30, { competency: 'seguranca', requiresClue: 'c_tst4', setFlags: ['f_seg_primeiro'] }),
        safe('b', 'Apresento a turma e o roteiro e incluo segurança já na primeira parte da aula.', 'n4', 'Correto. Segurança na primeira parte está certo; destacar o direito de parar logo no início é ainda melhor.', 15, { competency: 'trabalho_equipe' }),
        neutral('c', 'Começo pelos conceitos e deixo segurança para o final, se sobrar tempo.', 'n4', 'Segurança não é item opcional do roteiro nem depende de sobra de tempo.', 5, { competency: 'seguranca', reference: 'doc-treinamento-integracao' }),
        unsafe('d', 'Dispenso a parte de segurança: a turma é experiente.', 'Simulação interrompida: experiência não dispensa integração nem regras de segurança do ambiente. A integração vale para todos.', 'doc-treinamento-integracao', { competency: 'seguranca' }),
      ], 'Você'),
      quiz('n4', 'Se a tensão é mantida e a resistência diminui, o que acontece com a corrente?', [
        'A corrente aumenta (I = V / R).',
        'A corrente diminui.',
        'A corrente permanece sempre igual.',
      ], 'a', 'Pela Lei de Ohm, I = V / R: com a tensão mantida, diminuir a resistência aumenta a corrente. É um conceito de fundamentos, não instrução de trabalho.', 'n5', { competency: 'conhecimento_tecnico', reference: 'doc-eletrotecnica-fundamentos', speaker: 'Instrutora Ana' }),
      dlg('n5', 'Instrutora Ana', 'Roteiro montado. Vamos revisar na prática com a turma.', 'fim', [
        { flag: 'f_seg_primeiro', text: 'Roteiro montado com a segurança na abertura. A turma vai começar sabendo que pode parar e perguntar a qualquer momento.' },
      ]),
      end('fim', 'Integração planejada: segurança na abertura, conceitos em seguida e canal de dúvidas combinado.'),
    ),
  },
  {
    ...base,
    id: 'm34-instrutor-desafio-feedback', name: 'Desafio: o aprendiz que não perguntava', category: 'trabalho_equipe', difficulty: 3, region: 'campo', giverNpc: 'instrutor',
    description: 'O aprendiz Lucas teve dúvidas e não pediu ajuda. Escute, escolha um feedback que ensine e incentive perguntar.',
    prerequisites: { missions: ['m33-instrutor-plano-integracao'], minLevel: 2 }, xp: 270,
    references: ['doc-seg-direito-recusa', 'doc-treinamento-reciclagem', 'doc-seg-epi'], competencies: ['trabalho_equipe', 'seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Instrutora Ana', 'O aprendiz Lucas ficou desanimado depois da última prática. Converse com ele, entenda o que aconteceu e planeje um feedback que ensine sem expor.', 'n2'),
      obj('n2', 'Converse com o aprendiz Lucas', 'talk', 'aprendiz', 'n3', 'Lucas está no Campo Operacional.', clue('c_lucas5', 'O que o Lucas contou', 'Lucas tem vergonha de perguntar e por isso não pediu ajuda quando teve dúvida na prática.')),
      chk('n3', 'Prepare o feedback', [
        item('caso', 'Observe o poste danificado, caso que usaremos de exemplo', 'visit', 'poste_danificado', clue('c_caso', 'Caso para discutir', 'O caso do poste danificado serve para discutir como observar, afastar e comunicar.')),
        item('recusa', 'Leia o documento sobre parar diante de dúvida', 'read', 'doc-seg-direito-recusa', clue('c_recusa', 'Parar não é fraqueza', 'Parar e consultar diante de dúvida é parte do trabalho, não sinal de fraqueza.')),
      ], 'n4', { hint: 'O poste fica no Campo Operacional; o documento está na Biblioteca (tecla B).' }),
      dec('n4', 'Como você dá o feedback ao Lucas?', [
        safe('a', 'Reconheço o que ele fez bem, uso o caso do poste para mostrar que perguntar e parar faz parte do trabalho e combino como ele vai pedir ajuda da próxima vez.', 'n5', 'Correto. Feedback eficaz reconhece, ensina com um caso concreto e deixa um combinado simples para a próxima vez.', 30, { competency: 'trabalho_equipe', requiresClue: 'c_lucas5', setFlags: ['f_acolheu'] }),
        safe('b', 'Aponto o que ele deixou de fazer e peço que estude o documento.', 'n5', 'Correto, mas feedback sem acolhimento tende a reforçar o medo de perguntar.', 15, { competency: 'seguranca' }),
        neutral('c', 'Comento o caso na frente da turma, para servir de exemplo.', 'n5', 'Expor o aprendiz diante do grupo desestimula perguntas. O feedback deve ser respeitoso.', 0, { competency: 'trabalho_equipe', reference: 'doc-seg-direito-recusa' }),
        unsafe('d', 'Digo que ele precisa se esforçar mais e não deve interromper a equipe com dúvidas.', 'Simulação interrompida: desencorajar perguntas faz as dúvidas ficarem escondidas, e dúvida escondida é risco de segurança.', 'doc-seg-direito-recusa', { competency: 'seguranca' }),
      ], 'Você'),
      ramo('n5', [['f_acolheu', 'n5a']], 'n5b'),
      dlg('n5a', 'Lucas', 'Obrigado por me ouvir. Da próxima vez eu pergunto antes de continuar, combinado!', 'n6'),
      dlg('n5b', 'Lucas', 'Entendi... vou tentar melhorar.', 'n6'),
      quiz('n6', 'Por que incentivar as perguntas da equipe?', [
        'Porque dúvidas escondidas podem virar riscos; perguntar é parte do trabalho seguro.',
        'Porque assim a aula demora mais e rende mais conteúdo.',
        'Porque só aprendizes têm dúvidas.',
      ], 'a', 'Diante de dúvida, a decisão valorizada é interromper, comunicar e consultar o responsável. Um ambiente que acolhe perguntas protege a equipe.', 'fim', { competency: 'trabalho_equipe', reference: 'doc-seg-direito-recusa' }),
      end('fim', 'Desafio concluído: feedback acolhedor que ensina e incentiva a perguntar.'),
    ),
  },

  // ───────────────────────── OPERAÇÃO DE SUBESTAÇÃO ─────────────────────────
  {
    ...base,
    id: 'm35-operador-leitura-painel', name: 'Ler antes de agir no pátio', category: 'inspecao_equipamentos', difficulty: 3, region: 'subestacao', giverNpc: 'supervisor',
    description: 'Painel, diagrama e placa de proteção: leia as informações da subestação demonstrativa e comunique sem operar nada.',
    prerequisites: { missions: ['m20-setor-operador'] }, xp: 210,
    references: ['doc-diagrama-simbologia', 'doc-equip-disjuntor', 'doc-diagrama-fluxo'], competencies: ['identificacao_equipamentos', 'interpretacao_projetos', 'seguranca'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Na subestação, ler antes de agir. Percorra o painel, o diagrama e a placa de proteção, em qualquer ordem — sem tocar em nenhum comando.', 'n2'),
      chk('n2', 'Leia as três fontes de informação', [
        item('painel', 'Observe o painel de comando', 'interact', 'painel_se', clue('c_painel', 'Alarme no painel', 'O painel demonstrativo mostra um alarme de proteção ativo.')),
        item('diagrama', 'Consulte o diagrama unifilar', 'interact', 'diagrama_se', clue('c_diag', 'Caminho no diagrama', 'No diagrama, a posição do disjuntor indica por onde a energia passa e qual equipamento está associado ao alarme.')),
        item('prot', 'Leia a placa de sistemas de proteção', 'interact', 'info_protecao', clue('c_prot', 'Proteção conceitual', 'Os ajustes reais de proteção vêm de estudos próprios; aqui o conteúdo é conceitual e fictício.')),
      ], 'n3', { hint: 'Os três pontos ficam no pátio da Subestação.' }),
      dec('n3', 'O painel mostra um alarme ativo. Qual é a sua conduta?', [
        safe('a', 'Localizo no diagrama o equipamento associado, registro e comunico ao centro de operação e à supervisão, sem operar nada.', 'n4', 'Correto. Inspeção lê, registra e comunica; quem manobra é quem tem autorização e procedimento.', 30, { competency: 'identificacao_equipamentos', requiresClue: 'c_diag', setFlags: ['f_localizou'] }),
        safe('b', 'Registro o alarme e comunico ao centro de operação, sem operar nada.', 'n4', 'Correto. Relacionar o alarme ao equipamento no diagrama deixaria a comunicação mais precisa.', 15, { competency: 'seguranca' }),
        neutral('c', 'Aguardo o próximo plantão para informar sobre o alarme.', 'n4', 'Aguardar sem comunicar deixa a condição sem tratamento. O alarme deve ser comunicado imediatamente.', 5, { competency: 'resolucao_problemas', reference: 'doc-diagrama-fluxo' }),
        unsafe('d', 'Rearmo o equipamento para limpar o alarme.', 'Simulação interrompida: manobras exigem autorização, comunicação e procedimento. Inspeção não opera equipamentos.', 'doc-equip-disjuntor', { competency: 'seguranca' }),
      ], 'Você'),
      quiz('n4', 'Qual é a função conceitual de um disjuntor?', [
        'Manobra e proteção: interrompe correntes quando comandado pela proteção.',
        'Medir o consumo de energia da subestação.',
        'Armazenar a energia para os horários de pico.',
      ], 'a', 'O disjuntor é um equipamento de manobra e proteção; sua atuação é comandada pela proteção. Os valores reais são definidos em estudos e procedimentos próprios.', 'n5', { competency: 'identificacao_equipamentos', reference: 'doc-equip-disjuntor' }),
      dlg('n5', 'Supervisora Helena', 'Leitura registrada. Obrigada.', 'fim', [
        { flag: 'f_localizou', text: 'Você relacionou o alarme ao equipamento no diagrama antes de comunicar. Isso torna o atendimento muito mais rápido e seguro.' },
      ]),
      end('fim', 'Leitura concluída: informação coletada, registrada e comunicada sem operar equipamentos.'),
    ),
  },
  {
    ...base,
    id: 'm36-operador-desafio-alarme', name: 'Desafio: alarmes em sequência', category: 'inspecao_equipamentos', difficulty: 5, region: 'subestacao', giverNpc: 'supervisor',
    description: 'Dois alarmes seguidos e um colega apressado: recuse a manobra, comunique com precisão e deixe a decisão para quem é autorizado.',
    prerequisites: { missions: ['m35-operador-leitura-painel'], minLevel: 3 }, xp: 320,
    references: ['doc-diagrama-fluxo', 'doc-seg-bloqueio', 'doc-eletro-curto-circuito', 'doc-proc-emergencia'], competencies: ['seguranca', 'identificacao_equipamentos', 'resolucao_problemas'],
    start: 'n1',
    nodes: nodes(
      dlg('n1', 'Supervisora Helena', 'Desafio: alarmes em sequência. Mantenha a calma — comunicar, registrar, consultar. Quem decide a manobra não é você.', 'n2'),
      obj('n2', 'Percorra o pátio da Subestação', 'visit', 'subestacao', 'n3', 'Entre pelo portal da Rede de Distribuição, a leste.'),
      chk('n3', 'Levante os fatos', [
        item('painel', 'Observe o painel de comando', 'interact', 'painel_se', clue('c_a1', 'Segundo alarme', 'O painel registra um segundo alarme logo depois do primeiro.')),
        item('diag', 'Consulte o diagrama unifilar', 'interact', 'diagrama_se', clue('c_a2', 'Trechos próximos', 'O diagrama indica que os dois alarmes estão em trechos próximos.')),
        item('doc', 'Leia o documento sobre curto-circuito', 'read', 'doc-eletro-curto-circuito', clue('c_a3', 'Papel das proteções', 'As proteções existem para reagir a condições anormais; investigar a causa e manobrar cabe a quem tem competência e autorização.')),
      ], 'n4', { hint: 'O painel e o diagrama estão no pátio; o documento está na Biblioteca (tecla B).' }),
      dec('n4', 'Um colega apressado pede que você "ajude" a rearmar o equipamento para normalizar logo. O que faz?', [
        safe('a', 'Recuso, explico que manobra exige autorização e procedimento e reforço a comunicação com o centro de operação.', 'n5', 'Correto. Recusar com explicação protege os dois e mantém a decisão com quem é autorizado.', 30, { competency: 'seguranca', requiresClue: 'c_a3', setFlags: ['f_recusou'] }),
        safe('b', 'Peço que ele aguarde a autorização e comunico a supervisão.', 'n5', 'Correto. Explicar por que não manobrar ajudaria o colega a entender a regra.', 15, { competency: 'seguranca' }),
        neutral('c', 'Digo que não sei bem se pode e saio para tomar um café.', 'n5', 'Se há dúvida, a atitude é parar e consultar o responsável; sair sem posicionamento deixa a pressão com o colega.', 0, { competency: 'resolucao_problemas', reference: 'doc-seg-bloqueio' }),
        unsafe('d', 'Ajudo: assim o alarme some e a pressão acaba.', 'Simulação interrompida: manobrar sem autorização e sem procedimento é inaceitável. O alarme é informação, não incômodo a ser apagado.', 'doc-seg-bloqueio', { competency: 'seguranca' }),
      ], 'Você'),
      ramo('n5', [['f_recusou', 'n5a']], 'n5b'),
      dlg('n5a', 'Supervisora Helena', 'Recusa firme e respeitosa. É esse o comportamento que esperamos de quem opera com segurança.', 'n6'),
      dlg('n5b', 'Supervisora Helena', 'A decisão foi segura, mas a pressão do colega ainda precisa ser tratada. Vamos conversar sobre isso depois.', 'n6'),
      dec('n6', 'Como você comunica os alarmes ao centro de operação?', [
        safe('a', 'Informo os dois alarmes, o trecho indicado no diagrama e que não houve manobra.', 'n7', 'Correto. Informação precisa e completa permite ao centro decidir com segurança.', 25, { competency: 'resolucao_problemas', requiresClue: 'c_a2' }),
        safe('b', 'Informo que houve alarmes e aguardo orientação.', 'n7', 'Correto. Mais precisão (quantos alarmes, onde, o que foi feito) agilizaria a decisão do centro.', 12, { competency: 'resolucao_problemas' }),
      ], 'Supervisora Helena'),
      quiz('n7', 'Por que existem proteções em um sistema elétrico?', [
        'Para reagir a condições anormais, como um curto-circuito, comandando a abertura de equipamentos.',
        'Para evitar que o sistema seja inspecionado.',
        'Para registrar a hora de início do plantão.',
      ], 'a', 'As proteções detectam condições anormais e comandam a abertura dos equipamentos de manobra. Os ajustes reais vêm de estudos próprios, não de quem apenas inspeciona.', 'fim', { competency: 'identificacao_equipamentos', reference: 'doc-eletro-curto-circuito' }),
      end('fim', 'Desafio concluído: manobra recusada, alarmes comunicados com precisão e decisão mantida com quem é autorizado.'),
    ),
  },
];
