# Cliente do jogo — ENERGIA WORLD

Cliente 2D em Phaser 3 e TypeScript, servido pelo Vite. Os textos visíveis estão em pt-BR. A arte procedural é original e substituível por arquivos locais em `assets/`; não há CDN nem fonte externa.

## Estado da implementação

- **P0 — PARTIAL.** Tela de título, sandbox, movimento, câmera, colisão, NPCs, interiores e HUD estão implementados. Cadastro/login, criação de personagem, missões, biblioteca, loja, chat e multiplayer estão ligados pela camada `ui/shell/app.ts`. A missão inicial é retomada/iniciada pelo servidor para o setor. Falta E2E autenticado do percurso completo com uma conta e primeira missão real.
- **P1 — PARTIAL.** Cinco regiões, portais, veículos, NPCs, estruturas, clima, ciclo de iluminação, minimapa, áudio sintetizado e manifesto de substituição de assets estão presentes. Testes de lógica passaram e `npm run assets:export -w @energia/game` gerou 99 arquivos. A verificação de navegador dos recursos desta prioridade não foi concluída nesta retomada.
- **P2 — VERIFIED.** Build de produção passou com TypeScript e Vite. Esta documentação registra arquitetura, eventos, API de extensão, controles, sandbox e fluxo de assets.

**Últimas verificações:** Typecheck monorepo passou; API: 95 testes passaram; Playwright focado: joystick em viewport móvel, interação com a Instrutora Ana e entrada na Biblioteca passaram; build de produção do jogo passou. `npm.cmd run assets:export -w @energia/game` já havia gerado 99 arquivos. O cache Playwright não contém Chromium, então `e2e/game/playwright.config.ts` usa o Chrome instalado e a porta 5174. A suíte monorepo integral ainda requer repetição; a última rodada teve timeout de inicialização no servidor multiplayer.

## Estrutura e fluxo

- `src/main.ts`: configura Phaser, escala responsiva e cenas.
- `src/scenes/BootScene.ts`: carrega substituições de assets, cria texturas procedurais e inicia o título ou o sandbox DEV.
- `src/scenes/TitleScene.ts` e `src/ui/titleLayer.ts`: panorâmica, identidade, aviso de segurança e créditos; `src/ui/shell/app.ts` preenche o slot DOM `[data-slot="menu"]` com cadastro/login e ações do jogador.
- `src/scenes/WorldScene.ts`: lê o mapa da região, monta renderização e colisões, controla jogador/NPCs/veículos, câmera, interações, clima, áudio e eventos.
- `src/world/`: atores, visualização de regiões, overlays, minimapa, iluminação, chuva, jogadores remotos e veículos.
- `src/ui/shell/`: autenticação, criação de personagem, HUD, controles móveis, missões, biblioteca, chat, loja e perfil ligados aos serviços.
- `src/core/`: regras de entrada/colisão, região, sessão, eventos tipados, API de controle e hooks de teste.
- `src/art/`: manifesto e geradores procedurais de spritesheets, tiles, prédios, obstáculos, componentes e efeitos.
- `src/audio/`: música e efeitos sintetizados via Web Audio, com preferência local e opção de substituição por arquivos.
- `@energia/game-core`: fonte dos mapas Tiled, NPCs, veículos, itens e tipos de domínio. Os pacotes compartilhados são consumidos sem alterações locais.

## Controles

- **WASD ou setas:** mover; **Shift:** correr.
- **E:** interagir com NPCs, objetos, portas, estruturas, veículos e portais quando o alvo aparece.
- Em veículo: WASD/setas dirigem; **E** sai do veículo.
- O áudio só inicia depois de um gesto do usuário, conforme a política do navegador.

## Sandbox de desenvolvimento

`npm run dev -w @energia/game` inicia o cliente. Acesse `/?sandbox=1` para entrar direto no mundo; opções de captura incluem `region=vila|rede|campo|subestacao|cidade`, `spawn=<id>`, `time=0..1` e `rain=0|1`. O sandbox e a API `window.__ENERGIA__` são hooks DEV; o sandbox não fica disponível no build de produção.

## Eventos e integração futura

`gameEvents` é um `TypedEmitter<GameEvents>`. Eventos incluem `game:ready`, `scene:changed`, `region:changed`, `player:moved`, `interact:npc`, `interact:object`, `inspect:structure`, `poi:enter`, `poi:exit`, `vehicle:enter`, `vehicle:exit`, `portal:use`, `target:changed` e `input:lock-changed`. A UI futura deve assinar esses eventos em vez de acessar objetos Phaser diretamente.

`gameApi` é a fachada do cliente. `getWorld()` retorna um controlador apenas enquanto a cena do mundo está ativa; ele expõe posição/direção do jogador, NPCs, POIs, alvo de interação, teleporte, mudança de região, aparência, bloqueio de input, relógio, chuva e jogadores remotos. `startWorld()` recebe identidade/região após autenticação; `showTitle()` retorna ao título. O cliente não define XP, resultados ou progresso: `missionRunner` usa as rotas autoritativas da API.

Ao pressionar E perto de qualquer porta, o cliente emite `interact:object` com `kind: 'building'` e abre um interior demonstrativo específico para biblioteca, base, treinamento, garagem, almoxarifado ou residência. E, Esc e o botão “Sair” retornam ao mapa e liberam o movimento. O evento é emitido antes da abertura do painel para que a futura interface possa substituir ou complementar essa apresentação.

Em viewport estreito, `TouchControls` mostra joystick analógico, setas direcionais, corrida por pressão e botão Interagir. Os controles somem enquanto um modal bloqueia o mundo. No desktop, ficam ocultos.

## Assets e mapas substituíveis

1. Execute `npm run assets:export -w @energia/game` para exportar PNGs do manifesto e JSONs Tiled em `assets/`.
2. Edite/substitua os PNGs preservando caminhos e dimensões dos quadros. O exportador, sem `--force`, preserva arquivos existentes; `--force` regenera todos.
3. Mapas em `assets/maps/<regiao>.json` substituem os mapas embutidos. Áudio em `assets/audio/` pode substituir sons (`step`, `interact`, `success`, `error`, `levelup`, `notify`, `door`, `ui`) e faixas `music_<regiao>`.
4. Rode `npm run build -w @energia/game` depois de alterar assets para validar o pacote de produção.

## Comandos de validação

```powershell
npx.cmd tsc -p apps/game --noEmit
npx.cmd vitest run apps/game/src
npx.cmd playwright test -c e2e/game/playwright.config.ts
npm.cmd run assets:export -w @energia/game
npm.cmd run build -w @energia/game
```

Todos os conteúdos técnicos são demonstrativos; a simulação não substitui procedimentos operacionais nem treinamento de segurança real.
