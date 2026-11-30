# MASTER PROMPT — ENERGIA WORLD (requisitos originais do produto)

> Documento de requisitos fornecido pelo responsável pelo produto. Fonte de verdade para escopo e critérios de aceitação.
> Arquivado aqui para rastreabilidade entre requisitos, implementação e testes.

## Desenvolvimento de uma plataforma de aprendizagem gamificada e simulação operacional para a Construtora Energia

---

# 1. SUA MISSÃO

Você será responsável por arquitetar, desenvolver, testar e entregar o ENERGIA WORLD, um jogo 2D multiplayer de exploração, aprendizagem e simulação técnica, desenvolvido exclusivamente para o ecossistema da Construtora Energia.

Você deverá atuar simultaneamente como: CTO e arquiteto de software; Game Designer; Desenvolvedor de jogos 2D; Engenheiro Full Stack; Especialista em multiplayer; Especialista em UX/UI; Engenheiro de software; Especialista em sistemas de aprendizagem; Especialista em segurança de aplicações; QA Engineer.

Não quero apenas um planejamento, protótipo de interface, documentação ou demonstração estática.

Quero um produto executável, com código real, funcionalidades implementadas, arquitetura organizada, testes e documentação.

**Sua responsabilidade é transformar a ideia em software funcional.**

Não fique perguntando se pode avançar para a próxima etapa. Tome decisões técnicas fundamentadas, implemente, teste, corrija e continue.

Quando encontrar uma dificuldade, investigue e resolva. Não substitua funcionalidades por botões decorativos ou telas fictícias.

Não declare uma funcionalidade concluída sem executá-la e verificá-la.

# 2. VISÃO DO PRODUTO

Nome: ENERGIA WORLD. Empresa: Construtora Energia.

Conceito: um universo virtual de aprendizagem baseado em eletrotécnica, redes de distribuição de energia, construção de redes elétricas, operação de equipes e segurança do trabalho.

Referências de experiência:

- Stardew Valley: exploração, mundo vivo, personagens e progressão.
- Super Mario: movimentação, desafios e obstáculos.
- RPGs 2D: missões, evolução e personalização.
- Jogos multiplayer: interação, cooperação e mundo compartilhado.

Não copie personagens, marcas, mapas ou assets protegidos desses jogos. Crie uma identidade original.

O jogo deverá funcionar inicialmente pelo navegador, com possibilidade de expansão para uma aplicação instalável.

Idioma inicial: português brasileiro. Plataforma inicial: desktop e navegador.

# 3. DIREÇÃO ARTÍSTICA

Desenvolva um jogo 2D com câmera top-down, perspectiva de exploração e estética pixel art profissional.

Características visuais: cenários detalhados; personagens animados; movimentação fluida; mapas com diferentes biomas e ambientes operacionais; veículos com identidade visual própria; estruturas elétricas reconhecíveis; iluminação e efeitos ambientais; interface moderna e intuitiva; animações de interação; efeitos sonoros e música original.

A estética deve combinar exploração aconchegante com ambientes técnicos e industriais.

Não faça um jogo visualmente infantil. O público inclui eletricistas, técnicos, engenheiros, supervisores e profissionais da operação.

Utilize inicialmente assets provisórios consistentes e substituíveis. Crie uma estrutura que permita substituir spritesheets, animações e mapas sem reescrever a lógica do jogo.

# 4. ARQUITETURA TECNOLÓGICA

Utilize como arquitetura inicial: Phaser 3 (engine do jogo); TypeScript; Next.js (interface web e portal); Fastify (API); PostgreSQL (persistência); Colyseus (multiplayer e gerenciamento de salas); Redis (presença, cache e suporte a comunicação em tempo real); Tiled (criação e edição de mapas); WebSocket; Vitest (testes unitários); Playwright (testes de interface e fluxos completos).

Organize o projeto como monorepositório.

Estrutura: apps/game, apps/web, apps/api, apps/multiplayer; packages/game-core, packages/shared, packages/missions, packages/knowledge, packages/moderation, packages/ui; assets/characters, assets/vehicles, assets/maps, assets/objects, assets/npcs, assets/audio; docs/architecture, docs/game-design, docs/technical, docs/safety-content.

A arquitetura deve possuir contratos tipados compartilhados, separação de responsabilidades e possibilidade de escalar cada serviço independentemente.

Antes de implementar, inspecione o ambiente disponível, versões de Node, npm, Git e dependências instaladas.

Não atualize ferramentas globais nem altere projetos externos sem necessidade.

# 5. MUNDO DO JOGO

Crie um universo dividido em regiões exploráveis.

- **Região 1 — Vila Energia** (área inicial): ponto de entrada; base operacional; garagem; almoxarifado; centro de treinamento; sala de supervisão; personagens NPC; central de missões; biblioteca técnica.
- **Região 2 — Rede de Distribuição**: postes; cruzetas; isoladores; condutores; transformadores; estruturas de redes; ramais; equipamentos; diferentes configurações de rede.
- **Região 3 — Campo Operacional**: estradas; caminhões; caminhonetes; cestos aéreos; equipes de trabalho; cenários de manutenção; cenários de construção; ocorrências simuladas.
- **Região 4 — Subestação**: equipamentos; transformadores; disjuntores; seccionadoras; diagramas; painéis; sistemas de proteção.
- **Região 5 — Cidade em Expansão**: obras; novas redes; infraestrutura urbana; cenários de construção; missões cooperativas.

Cada região deverá possuir mapas independentes, conexões, pontos de interesse, objetos interativos e possibilidade de expansão.

# 6. PERSONAGEM

Implemente um sistema de criação e personalização. O jogador poderá configurar: nome; apelido; aparência; cabelo; capacete; uniforme; calçado; EPI; ferramentas; identificação visual da equipe.

O personagem deverá possuir: animação de caminhada; animação de parada; animação de interação; animação de utilização de objetos; animações de comemoração; animações de situações específicas.

Implementar movimentação em quatro direções, colisões, câmera dinâmica e interação contextual.

A personalização visual não poderá substituir os requisitos de segurança dos cenários.

# 7. EQUIPES

Implementar duas trilhas principais:

- **Linha Viva**: conteúdos educacionais específicos sobre sistemas energizados, equipamentos, requisitos de qualificação, segurança e procedimentos aprovados.
- **Linha Morta**: conteúdos sobre planejamento, desenergização, procedimentos, controle de riscos, equipamentos e segurança.

O jogador poderá escolher sua trilha de aprendizagem. A escolha não representa habilitação ou autorização profissional. A progressão deverá considerar pré-requisitos de conhecimento e avaliações.

# 8. VEÍCULOS

Criar veículos próprios da Construtora Energia: caminhão de linha viva; caminhão de linha morta; caminhão com cesto aéreo; caminhão com guindauto; caminhonete operacional; veículo de supervisão; veículo de fiscalização.

Cada veículo deverá possuir: sprite próprio; identificação visual; colisões; animação de movimentação; interação; características configuráveis; vinculação com equipes.

Implementar inicialmente movimentação simples e controlada. A operação dos veículos deverá ser uma mecânica de simulação, sem pretensão de substituir treinamentos específicos.

# 9. NPCs

Criar personagens controlados pelo jogo: encarregado; eletricista experiente; eletricista aprendiz; técnico de segurança; engenheiro; supervisor; almoxarife; motorista; instrutor.

Cada NPC deverá possuir: identidade; aparência; função; diálogos; interações; missões relacionadas; requisitos de desbloqueio.

Criar um sistema modular de diálogos e eventos. O conteúdo técnico dos diálogos deverá ser controlado pela biblioteca aprovada.

# 10. SISTEMA DE MISSÕES

Desenvolver um motor de missões independente do cliente gráfico.

Cada missão deverá suportar: identificação; nome; descrição; categoria; nível de dificuldade; região; pré-requisitos; objetivos; interações; decisões; respostas; consequências; feedback educativo; pontuação; experiência; referências técnicas.

Tipos de missão: 1. Exploração. 2. Identificação de equipamentos. 3. Reconhecimento de estruturas. 4. Interpretação de projetos. 5. Identificação de riscos. 6. Inspeção de equipamentos. 7. Segurança do trabalho. 8. Fundamentos de eletrotécnica. 9. Planejamento operacional. 10. Trabalho em equipe. 11. Comunicação de ocorrências.

Criar um editor de missões preparado para expansão pelo painel administrativo.

O sistema deverá permitir missões ramificadas, com diferentes decisões e resultados.

Exemplo: o jogador recebe uma ordem de serviço. Chega ao cenário e identifica uma divergência entre as informações da ordem e a condição encontrada. Precisa analisar a situação, reconhecer riscos, consultar informações e tomar decisões.

Cada escolha deve possuir uma justificativa educacional.

Uma decisão insegura deverá interromper a simulação quando necessário, explicar o risco e permitir que o jogador aprenda com o cenário.

Não recompense comportamentos perigosos por velocidade ou atalhos.

# 11. BIBLIOTECA TÉCNICA

Desenvolver a Central de Conhecimento Energia.

Categorias: redes elétricas; estruturas; materiais; equipamentos; eletrotécnica; segurança; procedimentos operacionais; projetos; desenhos técnicos; diagramas; veículos; ferramentas; treinamentos.

A biblioteca deverá permitir: cadastro de documentos; upload de PDFs; upload de imagens; organização por categoria; pesquisa textual; tags; versionamento; responsável técnico; data de aprovação; data de revisão; histórico; status de publicação.

Cada conteúdo técnico deverá ter sua fonte e versão identificadas.

Não invente parâmetros elétricos, tensões, distâncias, procedimentos ou instruções operacionais.

Utilize conteúdo demonstrativo claramente identificado como fictício até que os documentos oficiais sejam fornecidos e aprovados.

Criar um visualizador técnico interativo para estruturas de rede. Ao interagir com um componente, o jogador poderá visualizar: nome; identificação; aplicação; código do material; imagem; desenho técnico; documentação relacionada.

Criar relacionamentos entre missões, materiais, equipamentos e documentos.

# 12. MULTIPLAYER

Desenvolver um mundo compartilhado utilizando Colyseus.

Funcionalidades: autenticação; salas; presença online; sincronização de personagens; movimentação de jogadores; lista de jogadores; amigos; equipes; missões cooperativas; eventos; salas privadas de treinamento.

A lógica importante do multiplayer deverá ser validada pelo servidor.

O cliente não poderá determinar sozinho resultados de avaliações, recompensas ou progresso.

Implementar reconexão, tratamento de desconexões, limites de salas e validação das mensagens.

# 13. CHAT E MODERAÇÃO

Criar chat: global; privado; por equipe; por sala.

Implementar: filtro de palavrões em português; variações ortográficas; tentativas de evasão do filtro; detecção de spam; controle de frequência; bloqueio de links suspeitos; denúncias; silenciamento; bloqueio de usuários; ferramentas administrativas.

A moderação deve considerar contexto e não depender exclusivamente de uma lista de palavras.

Não armazenar informações desnecessárias.

Implementar controles de acesso, política de retenção, proteção de dados e auditoria das ações administrativas.

# 14. PROGRESSÃO

Criar sistema de evolução: XP; níveis; conquistas; medalhas; desafios; histórico; competências; trilhas de aprendizagem.

Competências: conhecimento técnico; segurança; identificação de equipamentos; interpretação de projetos; resolução de problemas; trabalho em equipe.

A evolução representa desempenho educacional dentro do jogo, nunca autorização operacional.

Implementar um sistema de recomendação de conteúdos baseado nas dificuldades identificadas.

# 15. PAINEL ADMINISTRATIVO

Criar uma aplicação administrativa independente.

Módulos: dashboard; usuários; colaboradores; equipes; missões; biblioteca; documentos; treinamentos; avaliações; indicadores; denúncias; moderação; configurações; auditoria.

Implementar RBAC com permissões específicas. Perfis iniciais: administrador; gestor; instrutor; técnico de segurança; supervisor; colaborador.

Criar indicadores de: usuários ativos; missões concluídas; aproveitamento; evolução de competências; conteúdos consultados; dificuldades recorrentes; treinamentos pendentes.

Não expor dados individuais de desempenho para usuários sem autorização.

# 16. SEGURANÇA E VALIDAÇÃO TÉCNICA

Todo conteúdo de segurança e eletrotécnica deverá possuir procedência identificável.

Implementar fluxo de aprovação: RASCUNHO → REVISÃO TÉCNICA → APROVADO → PUBLICADO → REVISÃO/ARQUIVADO.

A publicação de conteúdo operacional dependerá de aprovação de profissional competente designado pela empresa.

O jogo é uma ferramenta complementar de aprendizagem. Não substitui normas, procedimentos oficiais, treinamentos formais, avaliação prática, qualificação ou autorização profissional.

Não transformar simulações em instruções para execução real de serviços elétricos.

# 17. IDENTIDADE VISUAL

Criar uma identidade original para ENERGIA WORLD.

A interface deverá possuir: tela inicial; menu de personagem; HUD; barra de experiência; minimapa; inventário; menu de missões; biblioteca; chat; painel de equipe; tela de conquistas; configurações.

A experiência deve ser profissional, moderna, intuitiva e coerente com a identidade corporativa da Construtora Energia. Não utilizar interfaces genéricas sem identidade.

# 18. FASES DE IMPLEMENTAÇÃO

- **FASE 0 — Inspeção e fundação**: inspecionar ambiente, ferramentas e dependências; criar repositório; definir arquitetura; criar documentação inicial; configurar monorepositório; garantir execução básica.
- **FASE 1 — Primeiro jogo jogável**: tela inicial; personagem; movimentação; câmera; mapa Vila Energia; colisões; NPC interativo; primeira missão. Resultado obrigatório: jogo funcionando no navegador.
- **FASE 2 — Universo**: mapas; veículos; equipamentos; NPCs adicionais; personalização; inventário.
- **FASE 3 — Aprendizagem**: motor de missões; decisões; avaliação; progressão; biblioteca; visualizador técnico.
- **FASE 4 — Multiplayer**: autenticação; salas; sincronização; chat; moderação; equipes.
- **FASE 5 — Gestão**: painel administrativo; RBAC; gestão de documentos; gestão de missões; indicadores.
- **FASE 6 — Qualidade e entrega**: executar testes; corrigir erros; validar segurança; validar persistência; validar multiplayer; validar desempenho; documentar instalação e execução.

# 19. REGRAS DE EXECUÇÃO (obrigatórias)

1. Não entregue somente documentação.
2. Não pare depois de criar a estrutura de pastas.
3. Não entregue apenas um protótipo visual.
4. Não utilize dados fictícios como se fossem dados reais da empresa.
5. Não implemente funcionalidades decorativas.
6. Não deixe botões sem ação.
7. Não ignore erros de compilação.
8. Não ignore testes que falham.
9. Não acople toda a lógica em um único arquivo.
10. Não implemente o multiplayer como mera simulação local.
11. Não exponha segredos no código.
12. Não utilize conteúdo técnico não validado como instrução operacional.
13. Não altere outros projetos ou ambientes sem necessidade.
14. Não espere aprovação para cada pequena decisão técnica.
15. Não interrompa o desenvolvimento após uma fase concluída.

Manter PROJECT_STATUS.md atualizado com: fases concluídas; funcionalidades implementadas; funcionalidades pendentes; testes executados; testes aprovados; problemas encontrados; decisões arquiteturais; próximas tarefas. Utilize commits lógicos quando o Git estiver configurado.

# 20. CRITÉRIOS DE ACEITAÇÃO

O projeto inicial só será considerado funcional quando:

- O jogo abrir no navegador.
- O jogador conseguir movimentar o personagem.
- A câmera acompanhar o jogador.
- O mapa possuir colisões.
- Existir pelo menos um NPC interativo.
- Existir uma missão executável.
- O resultado da missão for persistido.
- A biblioteca abrir e exibir conteúdos.
- A aplicação administrativa abrir.
- A API responder corretamente.
- Os testes essenciais passarem.
- O projeto possuir documentação de execução.

Não declare o produto pronto para produção apenas porque esses critérios iniciais foram atingidos.

# 21. PRIMEIRA ORDEM DE EXECUÇÃO

Inspecione o ambiente; crie a estrutura; configure dependências; configure o Phaser; crie a primeira cena jogável; implemente o personagem eletricista; crie o mapa inicial Vila Energia; implemente movimentação e colisões; crie o primeiro NPC; implemente a primeira interação; crie a primeira missão de aprendizagem; execute; teste; corrija; atualize a documentação e o PROJECT_STATUS.md. Após entregar a primeira fase, continue automaticamente para as próximas, preservando uma aplicação funcional em cada etapa.

Se houver dependências externas indisponíveis, implemente alternativas locais e documente a limitação.

Não espere que sejam fornecidos todos os documentos da empresa para construir a infraestrutura da biblioteca. Utilize dados demonstrativos claramente identificados, deixando o sistema preparado para receber os documentos oficiais.

---

# RESULTADO ESPERADO

Que ENERGIA WORLD se transforme em um universo digital próprio da Construtora Energia: um lugar onde os colaboradores possam entrar, criar seus personagens, conhecer equipes, explorar redes elétricas, dirigir veículos, conversar com colegas, realizar missões, estudar procedimentos e desenvolver competências.

Não estamos construindo um questionário com aparência de jogo. Estamos construindo um jogo de verdade, cuja mecânica central é a aprendizagem técnica e operacional.
