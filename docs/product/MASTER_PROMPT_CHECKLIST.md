# Checklist do prompt mestre — ENERGIA WORLD

Auditoria do prompt enviado pelo Thiago em 01/12/2026. Status avalia o produto no repositório; “parcial” significa que existe uma parte funcional, mas falta integração ou evidência.

## Primeiro jogo jogável — FASE 1

- [x] Cliente Phaser 3/TypeScript abre e roda no navegador; build e sandbox DEV validados. Evidência: `apps/game/src/main.ts`, `apps/game/src/scenes/WorldScene.ts`, `docs/technical/game.md`.
- [x] Movimento, câmera, colisão, interação por E com NPCs/objetos/portas/veículos/portais; portas de residências abrem interior. Evidência: `apps/game/src/core/interaction.ts`, `apps/game/src/world/BuildingInterior.ts`, E2E em `e2e/game/world.spec.ts`.
- [x] Tela inicial com cadastro/login e criação/personalização de personagem, ligadas pela camada `mountGameShell` (`apps/game/src/ui/shell/app.ts`, `apps/game/src/ui/shell/authModals.ts`, `apps/game/src/ui/shell/character.ts`).
- [x] Painel de missões ligado ao motor do servidor, com retomada e tentativa de iniciar a missão do setor (`apps/game/src/ui/shell/missionRunner.ts`, `apps/game/src/ui/shell/panels/missions.ts`). API cobre execução e persistência; falta E2E autenticado da primeira missão dentro do mundo.
- [ ] Biblioteca abre, pesquisa e exibe conteúdo publicado/demonstrativo, registra leitura e filtra categorias (`apps/game/src/ui/shell/panels/library.ts`). Abrir/visualizar anexos PDF/imagem ainda falta.
- [ ] HUD conectado ao perfil/XP/moedas, missões, loja, biblioteca e chat (`apps/game/src/ui/shell/hud.ts`). O inventário ainda não tem painel próprio no cliente.
- [x] Controles móveis aparecem em telas estreitas, com joystick analógico, quatro setas, corrida pressionada e botão Interagir. Playwright confirmou visibilidade e movimento (`apps/game/src/ui/shell/touchControls.ts`, `e2e/game/world.spec.ts`).
- [x] API de saúde e persistência de execuções de missão disponíveis no servidor; inicialização local depende de validar o comando de execução end-to-end.

## Universo e conteúdo — FASES 2 e 3

- [x] Cinco regiões (Vila, Rede, Campo, Subestação e Cidade), NPCs, estruturas e veículos representados nos dados e no cliente. Evidência: `packages/game-core/src`, `apps/game/src/world/RegionView.ts`.
- [ ] Sete veículos com sprites, interação e colisões, e nove NPCs com identidade, diálogo e desbloqueios: inventários existem, mas a correspondência de quantidades e critérios do prompt precisa de auditoria item a item; não considerar completo sem essa contagem.
- [ ] Escolha de trilha Linha Viva/Linha Morta e pré-condições aplicadas ao fluxo do jogador; há domínio e API, ainda sem criação de personagem conectada no cliente.
- [ ] Biblioteca técnica com upload, PDF/imagem, categorias, tags, versão e aprovação: endpoints/admin estão presentes; visualização integrada no jogo e validação visual de anexos pendentes.
- [ ] Ciclo de aprovação técnica draft→review→approved→published→archive: há estados e regras no servidor, mas cobertura de aceite funcional ainda pendente.
- [ ] Segurança: o motor de missões suporta decisão, feedback e interrupção segura; conteúdo e avaliação real precisam ser exercitados no fluxo do cliente.

## Multiplayer, comunidade e gestão — FASES 4 e 5

- [ ] Salas, presença e jogadores remotos implementados no servidor e adaptador cliente disponível; falta conectar autenticação/movimento/entrada de sala no jogo e comprovar reconexão na experiência final.
- [ ] Amigos, equipes e salas privadas: API/domínio presentes; interface e fluxo integrado no jogo pendentes.
- [ ] Chat, moderação, denúncias, bloqueio/mute e auditoria: infraestrutura/rotas existem; uso conectado ao cliente e retenção final a validar.
- [ ] Painel administrativo com RBAC, gestão de conteúdo, equipes, indicadores e auditoria: módulos existem no portal; falta rodada completa de validação com API real e permissões.
- [ ] Privacidade e indicadores: há exportação/anônimização e proteção de indicadores individuais; validação final de fluxos e políticas de retenção pendente.

## Qualidade e entrega — FASE 6

- [x] Documentação de execução e arquitetura do cliente disponível em `docs/technical/game.md`.
- [ ] `PROJECT_STATUS.md` atualizado com o estado real e lacunas do prompt mestre.
- [ ] Validação atual: typecheck e build globais passaram; 40 arquivos e 450 testes unitários passaram; E2E completo (42 casos) teve seis falhas iniciais. As seis foram corrigidas e passaram em reexecuções focadas; a suíte integral não foi repetida após essas correções.
- [ ] Fluxo de produção/deploy: ainda sem workflow ou script do GitHub Pages. Auditoria atual: typecheck e build globais passaram, 450 testes unitários passaram; 42 E2E rodaram e os seis casos inicialmente falhos passaram em reexecuções focadas após correções.

## Correções feitas nesta auditoria

- Separada a migration de campos base da validação de setor, evitando a colisão de duas migrations `002` que adicionavam as mesmas colunas. A migration nova é `003_sector_constraints.sql` e tolera reaplicação do constraint/índice.
- Ajuste de tipagem no helper de input para permitir valores padrão HTML de autocomplete sem erro de TypeScript.
- Fixtures de autenticação atualizados para o contrato de cadastro por usuário/senha. API verificada: 9 arquivos, 95 testes passaram.
- Ativada a interface integrada no ponto de entrada: autenticação, personagem, HUD, missões, biblioteca, loja, chat e multiplayer.
- Criados controles móveis com joystick/setas/interação/corrida e corrigido o HUD que interceptava cliques no canvas.
- Corrigido erro de ordem de inicialização do campo de apelido e renderização/autoria dos novos nós checklist, quiz e ramificação.
- Corrigida camada do HUD do interior sobre as ações do jogador e removido o 404 de favicon que aparecia no teste de navegador.

## Próximo bloqueio de produto

Validar com uma conta criada no servidor o percurso cadastro → personagem → primeira missão com resultado persistido → leitura na biblioteca, incluindo anexos. Depois conferir contagem de veículos/NPCs e entrada autenticada em sala multiplayer.
