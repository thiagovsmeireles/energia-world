# ENERGIA WORLD — Portal e painel administrativo (`apps/web`)

Aplicação Next.js 15 (App Router) + React 19 que reúne o **portal público** (`/`), o **login** (`/login`) e o **painel administrativo** independente (`/admin/**`). Consome somente a API HTTP descrita em `packages/contracts/src/api.ts`; não acessa banco nem o servidor multiplayer.

## Estado da implementação

Última atualização: checkpoint P2 (build e documentação).

| Prioridade | Estado | Evidência |
|---|---|---|
| P0 — base, login, shell/RBAC, portal, dashboard, biblioteca, missões | VERIFIED | `tsc -p apps/web --noEmit` limpo; `vitest run apps/web` 64 testes passando; Playwright (API mockada, 35 testes passando contra `next start`) cobre login, dashboard, menu de INSTRUTOR, acesso negado, biblioteca (lista/filtros/criar/editar/transições/anexos) e editor de missões (erro de validação, salvar, pré-visualização) |
| P1 — usuários, equipes, documentos, treinamentos, avaliações, indicadores, denúncias, moderação, configurações, auditoria | VERIFIED (mock) | `e2e/web/admin-modules.spec.ts` (35/35 do conjunto E2E passaram em `WEB_E2E_PROD=1`) |
| P2 — `npm run build -w @energia/web` | VERIFIED | build concluído sem erros; E2E executado contra `next start` (`WEB_E2E_PROD=1`) |

Pendente / limitações: ver “Limitações conhecidas”. Nada foi testado contra a API real (ela era construída em paralelo): a integração é validada apenas por mocks tipados por `@energia/contracts`.

### Como retomar

```bash
npx tsc -p apps/web --noEmit          # typecheck
npx vitest run apps/web               # testes unitários
npm run build -w @energia/web         # build de produção
WEB_E2E_PROD=1 npx playwright test -c e2e/web/playwright.config.ts   # E2E (exige build prévio)
npx playwright test -c e2e/web/playwright.config.ts                  # E2E em modo dev (mais lento)
```

O Playwright sobe o Next na porta 3000 (`reuseExistingServer: false`: a porta precisa estar livre) e **encerra** o servidor ao final. Screenshots ficam em `e2e/web/screenshots/`.

## Como rodar

```bash
npm run dev -w @energia/web      # http://127.0.0.1:3000
npm run build -w @energia/web && npm run start -w @energia/web
```

Variáveis de ambiente (valores padrão = `DEFAULT_URLS` de `@energia/contracts`):

| Variável | Padrão | Uso |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:3333` | base da API |
| `NEXT_PUBLIC_GAME_URL` | `http://127.0.0.1:5173` | destino do botão “Jogar agora” |

Contas de desenvolvimento (criadas pela API): `admin@`, `gestor@`, `instrutor@`, `tst@`, `supervisor@`, `colaborador@energia.demo` — senha de desenvolvimento `Energia@2026`.

## Arquitetura

```
src/app/            rotas (páginas finas: metadata + componente de feature)
  page.tsx          portal público
  login/            login
  admin/**          painel (layout envolve tudo em <AdminApp>)
src/components/     Shell (Sidebar/Topbar), DataTable, Modal, ConfirmDialog, Toasts, Field, BarChart (SVG), badges…
src/features/       um diretório por módulo (library, missions, users, teams, …)
src/lib/            lógica pura e testável: api.ts (cliente tipado), http.ts, session.ts, menu.ts (RBAC do menu),
                    missionEditor.ts (reducer), missionValidation.ts, missionPreview.ts, upload.ts, validators.ts, …
src/hooks/          useResource (carregando/erro/recarga com descarte de respostas obsoletas)
src/styles/         base, components, shell, portal, editor (sem fontes/CDNs externos)
```

- **Dados**: `fetch` no cliente, `Authorization: Bearer <token>`. O token JWT fica **somente em `sessionStorage`** (chave `ew.admin.session`, apenas token, expiração e dados públicos do usuário — nunca a senha). 401 em requisição autenticada limpa a sessão e leva a `/login?expirada=1`.
- **RBAC**: `lib/menu.ts` filtra o menu com `can()` de `@energia/shared`; `AdminApp` bloqueia rotas sem permissão com “Acesso negado”; subpáginas (criar/editar) usam `RequirePermission`. A API continua sendo a autoridade (403).
- **Colaboradores** (`COLABORADOR`) não acessam o painel: veem uma tela que os leva ao jogo.
- **Sem bibliotecas de UI/gráficos**: componentes próprios; gráficos de barras em SVG; confirmações com `ConfirmDialog` (nunca `window.confirm/alert`).
- **Segurança**: CSP restritiva em produção (`next.config.mjs`), sem CDN/fontes externas/analytics; conteúdo de documentos é exibido como texto (sem HTML); redirecionamento pós-login só para caminhos `/admin` (`safeNext`).

## Módulos do painel

| Rota | Permissão | Conteúdo |
|---|---|---|
| `/admin` | `dashboard:view` | KPIs, competências, dificuldades recorrentes, conteúdos mais consultados, denúncias abertas, pendências |
| `/admin/usuarios` | `users:view` (`users:manage` para ações) | filtros por perfil/equipe/busca; criar, editar (perfil/equipe/ativo/senha), anonimizar com confirmação LGPD; nível/XP só quando a API devolve |
| `/admin/equipes` | `users:view`/`teams:manage` | CRUD (criar/editar), trilha, cor, membros |
| `/admin/missoes` (+ `/nova`, `/[id]`) | `missions:view` (`missions:edit`/`publish`) | lista por status; editor completo (metadados, nós, opções, pré-requisitos, coop), validação ao vivo (`validateMission` + regras de autoria), salvar, transições de status por permissão, pré-visualização jogável **local** |
| `/admin/biblioteca` (+ `/novo`, `/[id]`, `/[id]/editar`) | `library:view` (`library:edit`…) | lista/busca/filtros (categoria, status, tag); fonte obrigatória; versões e histórico; transições conforme `TRANSITIONS` e permissões (aprovar exige responsável técnico e data de revisão); selo demonstrativo; anexos (upload com validação de tipo/tamanho/assinatura, baixar via Blob, remover com confirmação) |
| `/admin/documentos` | `library:edit` | todos os arquivos (`DocumentFileRow`), download autenticado |
| `/admin/treinamentos` | `trainings:manage` | CRUD (missões, documentos, equipes, prazo, ativo) |
| `/admin/avaliacoes` | `assessments:view` | `AssessmentRow` por missão |
| `/admin/indicadores` | `indicators:view` | agregados com gráficos; aba **Individual** só com `indicators:individual` (carregada sob demanda, com aviso de auditoria) |
| `/admin/denuncias` | `reports:view` (`moderation:act` para resolver) | filtro por status; resolver com status, nota e silenciamento opcional |
| `/admin/moderacao` | `moderation:act` | sanções vigentes; aplicar/remover silenciamento |
| `/admin/configuracoes` | `settings:manage` | auto-cadastro, retenções, mensagem de manutenção |
| `/admin/auditoria` | `audit:view` | filtros por ação/autor |

## Decisões

- **Pré-visualização de missão**: usa o motor puro de `@energia/missions` no navegador apenas como simulação do autor. Nada é enviado nem gravado; o XP/resultado oficial só existe quando a API executa a missão (o cliente nunca decide XP).
- **Lista da biblioteca**: carrega todos os documentos permitidos (`all=1` para quem edita) e filtra no cliente (busca sem acentos, categoria, status, tag).
- **Regiões**: `lib/labels.ts` espelha os nomes de `@energia/game-core` (que não é dependência do portal).
- **Nomes em denúncias/moderação**: a lista de usuários exige `users:view`; perfis sem ela (ex.: técnico de segurança) veem identificadores e informam o identificador para aplicar silenciamento.
- **Datas**: fuso America/Sao_Paulo; “prazo/revisão” = fim do dia em Brasília.

## Testes

- Unitários (Vitest, `apps/web/src/lib/*.test.ts`): menu por permissões, reducer do editor de missões, validação ao vivo, pré-visualização, formatadores, upload (tipo/tamanho/assinatura), tabela, sessão/HTTP, validadores, transições, filtros da biblioteca, `safeNext`, resolução de denúncias.
- E2E (Playwright, `e2e/web/`): API **mockada** com `page.route` (`support/mockApi.ts`, tipada por `@energia/contracts`, com RBAC próprio). Especificações: `portal-login`, `shell-rbac`, `library`, `missions`, `admin-modules`.

## Limitações conhecidas

- Não há rota de exclusão de equipes/usuários/treinamentos no contrato; por isso nenhum botão “Excluir” é exibido (usuários: anonimizar/desativar; treinamentos: desativar).
- Equipes: a edição de membros depende da lista de usuários (`users:view`).
- Sem testes contra a API real; divergências de contrato precisam ser conferidas na integração.
- Em modo dev a primeira visita a cada rota é lenta (compilação sob demanda); o E2E de produção é o recomendado.
