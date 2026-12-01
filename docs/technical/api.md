# API — ENERGIA WORLD (apps/api)

API HTTP (Fastify 5, TypeScript estrito) do ENERGIA WORLD. Contrato autoritativo: `packages/contracts/src/api.ts`
(rotas, métodos, permissões, DTOs). Requisitos originais: `docs/product/MASTER_PROMPT.md`.

## Estado da implementação

> Seção mantida a cada checkpoint. Se a execução for interrompida, o próximo agente continua daqui.

| Prioridade | Estado | Evidência |
|---|---|---|
| P0 — config, banco, migrations, seed, health, auth, perfil, progresso, missões autoritativas, biblioteca (leitura), claim-kit | VERIFIED | `npx tsc -p apps/api --noEmit` sem erros; testes `auth`, `missions`, `player`; smoke real na 3333 (m01 inteira por curl, reinício, persistência) |
| P1 — biblioteca administrativa (criar/editar/transições/anexos/download), admin (users, teams, missions+status, trainings, assessments, dashboard, indicators com k-anonimato, indicators/users auditado, reports/resolve, sanctions, audit, settings, documents), social, trainings/mine, privacidade (export + anonimização), rotas internas, job de retenção | VERIFIED (via `fastify.inject` + PGlite em memória) | `library-admin`, `admin`, `social-privacy` |
| P2 — build tsup, `.env.example`, esta documentação | VERIFIED | `npm run build -w @energia/api`; `node apps/api/dist/server.js` repetiu o smoke completo com sucesso |

**Total: 88 testes vitest (8 arquivos) passando** — `npx vitest run apps/api`.

**Pendente / não verificado**
- PostgreSQL real via `DATABASE_URL`: o código existe (`src/db/postgres.ts`, mesmo SQL das migrations) mas NÃO foi executado
  (a porta 5432 deste ambiente pertence a outro projeto e o Docker está parado) — UNVERIFIED.
- Upload multipart foi testado com `fastify.inject` (PDF/PNG válidos, falsos, tamanho, nome); não houve teste via curl/rede.
- Job de retenção: função testada diretamente; o agendamento (a cada 6 h) não foi observado em execução longa.
- Nenhum teste E2E em `e2e/api/` (os testes de rota cobrem a API; E2E fica para quando game/web consumirem a API real).

### Como retomar
1. `npx tsc -p apps/api --noEmit` e `npx vitest run apps/api` (leva ~1 min; os arquivos sobem PGlite em paralelo).
2. Smoke: subir `npx tsx apps/api/src/server.ts` com `DATA_DIR` temporário e conferir `/api/health`.
3. Itens candidatos a evolução: ver "Limitações conhecidas".

## Como rodar

```bash
# desenvolvimento (recarrega ao salvar) — usa PGlite em apps/api/data/pglite
npm run dev -w @energia/api
# produção local
npm run build -w @energia/api && node apps/api/dist/server.js
# testes e tipos
npx vitest run apps/api
npx tsc -p apps/api --noEmit
# aplicar migrations manualmente (também rodam sozinhas na inicialização)
npm run migrate -w @energia/api
```

Contas demo (criadas com `SEED_DEMO=true`, padrão fora de produção; senha de desenvolvimento `Energia@2026`):
`admin@`, `gestor@`, `instrutor@`, `tst@`, `supervisor@`, `colaborador@` + `energia.demo`.
O colaborador demo pertence à "Equipe Linha Viva (demo)". Nomes e conteúdos são fictícios.

## Variáveis de ambiente

Documentadas em `apps/api/.env.example`. Resumo:

| Variável | Padrão | Observação |
|---|---|---|
| `NODE_ENV` | development | `production` ativa as recusas abaixo |
| `PORT_API` / `HOST` | 3333 / 127.0.0.1 | |
| `JWT_SECRET`, `INTERNAL_API_KEY` | defaults de dev inseguros | Em produção: obrigatórios, >= 32 caracteres e diferentes dos defaults (a API **não sobe** caso contrário). Compartilhados com o multiplayer |
| `JWT_EXPIRES` | 12h | |
| `DATABASE_URL` | — | Com ela: PostgreSQL (`pg`). Sem ela: PGlite em `DATA_DIR` |
| `DATA_DIR` | `apps/api/data/pglite` | `memory://` = efêmero (testes) |
| `UPLOAD_DIR` | `apps/api/uploads` | |
| `CORS_ORIGINS` | jogo e portal em 127.0.0.1/localhost | allowlist |
| `SEED_DEMO`, `SEED_DEMO_PASSWORD` | true em dev / false em produção | produção + seed exige senha própria >= 12 |
| `BOOTSTRAP_ADMIN_EMAIL/PASSWORD/NAME` | — | primeiro administrador real (senha >= 12) |
| `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `TRUST_PROXY`, `LOG_LEVEL` | 600, 10, false, info | |

## Arquitetura

```
src/server.ts            entrada: config → buildApp → listen; SIGINT/SIGTERM fecham o app (e o banco)
src/app.ts               buildApp({ config, db? }): banco, migrations, plugins, rotas, seed, job de retenção
src/config.ts            variáveis de ambiente (zod) e regras de produção
src/db/                  Db { query, exec, transaction, close }: pglite.ts, postgres.ts, migrate.ts (+ migrate-cli.ts)
migrations/NNN_nome.sql  mesmo SQL em PostgreSQL e PGlite; tabela schema_migrations; advisory lock
src/plugins/             errors.ts (ApiError), guards.ts (authenticate, require(perm...), internal)
src/routes/              um módulo por área (auth, player, missions, library, social, admin*, internal)
src/services/            regras de negócio (auth, missions, library, users, missionsAdmin, analytics, social, trainings)
src/repos/               SQL por tabela (somente acesso a dados)
src/schemas/             schemas zod de entrada (common, mission)
src/jobs/retention.ts    job de retenção (na inicialização e a cada 6 h)
src/seed.ts              seed idempotente
test/                    vitest (PGlite em memória, fastify.inject)
```

Decisões:
- **PGlite vs. Postgres**: a interface `Db` é mínima; o SQL é portátil (UUID gerado em TS, `jsonb` via `JSON.stringify(..)::jsonb`,
  contagens `::int`). Dentro de `transaction(fn)` use SOMENTE o `tx` recebido (PGlite serializa transações; usar o `db` causaria deadlock).
  Um diretório PGlite só pode ser aberto por UM processo.
- **Autenticação**: bcryptjs (custo 10); JWT HS256 com `{sub, role, nick, teamId}`. A cada requisição o usuário é recarregado do banco:
  papel e `active` vêm do banco (rebaixar/desativar vale na hora, com token antigo). `tokens_valid_after` invalida tokens após troca de
  senha/anonimização. Login devolve mensagem genérica e iguala o tempo quando o e-mail não existe.
- **Missões autoritativas**: o cliente envia só a intenção do passo (`advance`/`action`/`choose`); campos extras (score, xp, outcome...)
  são descartados pelo zod. Cada execução guarda um **snapshot** da missão publicada; ao sair de ATIVA, `finalize` + `applyOutcome` +
  `mission_results` + progresso são gravados na MESMA transação. Execução de outro usuário responde 404. Objetivo `read` só casa se o
  jogador já registrou a leitura (`POST /library/docs/:id/read`). XP creditado já considera a regra de repetição (25%) do game-core.
- **Gabarito protegido**: `GET /missions/:id` devolve `PlayerMission` (`toPlayerMission` em `services/missions.ts`): decisões só com `{id, text}` (sem safety/points/feedback/interrupt/reference/competency/next). O feedback chega só após a escolha, em `StepResponse.log`. `MissionSummary`, `RunResponse`/`ActiveRunsResponse` e passos `advance`/`action` não expõem gabarito (coberto em `test/playerMission.test.ts`). Resíduo: `run.maxScore` revela a pontuação máxima do melhor caminho (não indica qual opção é a correta).
- **Biblioteca**: jogadores só veem PUBLICADO (não publicado responde 404, nunca 403); histórico/versões editoriais são omitidos para quem
  não tem `library:edit` (minimização). Transições usam `transition()` de `@energia/knowledge`; a permissão por destino é checada antes
  (403 de permissão ≠ 422 de regra). Edição volta a RASCUNHO com nova versão.
- **Anexos**: MIME declarado E assinatura mágica (PDF, PNG, JPEG, WEBP) devem coincidir; limite 10 MB (413); gravados com chave aleatória
  (`<32 hex>.<ext>`) — o nome enviado nunca entra no caminho, só vira nome de exibição sanitizado; download autenticado com
  `Content-Type` real, `Content-Disposition`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`. Anexo de documento
  não publicado só para `library:edit`.
- **k-anonimato (`MIN_GROUP_SIZE` = 3)**: equipes com < 3 membros ficam fora de `byTeam`; médias (aproveitamento, competências, taxa de
  decisões inseguras, dificuldades recorrentes) calculadas com < 3 pessoas distintas são suprimidas (`null`/omitidas). Contagens simples
  não são suprimidas. Dados individuais só em `/admin/indicators/users` (`indicators:individual`) e **todo acesso é auditado**.
  `UserAdminView.level/xp` são `null` sem `indicators:individual`.
- **Auditoria** de toda mutação administrativa (usuários, equipes, missões e status, biblioteca/transições/anexos, treinamentos,
  denúncias, sanções, settings, anonimização) e do acesso a indicadores individuais. Os detalhes guardam só ids/nomes de campos
  (nunca senhas, e-mails ou nomes de arquivo).
- **Privacidade**: `GET /privacy/me/export` (art. 18 LGPD). Anonimização substitui nome/e-mail/apelido por pseudônimos, desativa a conta,
  invalida tokens, restaura aparência, remove amizades/bloqueios e trechos de denúncias; progresso, resultados e leituras permanecem
  (agregados). Chat não é persistido (só o trecho <= 240 caracteres de uma denúncia).
- **Retenção**: `runRetention` aplica Settings (`reportRetentionDays` p/ denúncias encerradas e sanções vencidas, `auditRetentionDays`,
  `staleRunRetentionDays` p/ execuções ATIVAS/ABANDONADAS sem atividade). Roda na inicialização e a cada 6 h (desligado em `NODE_ENV=test`).
- **Rotas internas** `/api/internal/*`: header `x-internal-key` comparado em tempo constante (SHA-256 + `timingSafeEqual`); fora do
  rate limit por IP. Usuário inexistente/inativo/anonimizado → `active:false`.
- **Segurança HTTP**: `@fastify/helmet` (CSP restritiva, CORP cross-origin para arquivos), CORS por allowlist, `bodyLimit` 1 MB,
  rate limit global + mais restrito em login/cadastro, logs com `authorization`/`x-internal-key`/senhas redigidos, erros 500 sem stack
  em produção, parâmetros de id validados (UUID/slug) antes do SQL.
- **Seed** idempotente (nunca sobrescreve edições nem senhas): settings sempre; com `SEED_DEMO=true` equipes, contas, as 12 missões do
  catálogo e os documentos demonstrativos (com selo). Em produção (`SEED_DEMO=false`) o catálogo NÃO é semeado: crie conteúdo pelo editor
  ou habilite o seed conscientemente.

## Usando PostgreSQL real

```bash
DATABASE_URL=postgres://usuario:senha@host:5432/energia_world npm run migrate -w @energia/api   # opcional (a API também migra ao subir)
DATABASE_URL=... JWT_SECRET=... INTERNAL_API_KEY=... NODE_ENV=production node apps/api/dist/server.js
```

O banco precisa existir. **Limitação**: o caminho PostgreSQL real não pôde ser testado neste ambiente (ver "Pendente").
O SQL das migrations usa apenas recursos comuns a PostgreSQL 16 e PGlite (`gen_random_uuid` não é usado; índices em expressões
`lower(...)`, `LEAST/GREATEST`, `jsonb`).

## Rotas

Todas as rotas e DTOs seguem `packages/contracts/src/api.ts`. Resumo de permissões administrativas:

| Rota | Permissão |
|---|---|
| `GET /admin/dashboard` | `dashboard:view` |
| `GET/POST /admin/users`, `PATCH /admin/users/:id`, `POST .../anonymize` | `users:view` / `users:manage` |
| `GET/POST /admin/teams`, `PATCH /admin/teams/:id` | `users:view` ou `teams:manage` (GET) / `teams:manage` |
| `GET/POST /admin/missions`, `PUT /admin/missions/:id`, `POST .../status` | `missions:view` / `missions:edit` / `missions:publish` (APROVADO, PUBLICADO) ou `missions:edit` |
| `GET/POST /admin/trainings`, `PATCH .../:id` | `trainings:manage` |
| `GET /admin/assessments` | `assessments:view` |
| `GET /admin/indicators` · `/indicators/users` | `indicators:view` · `indicators:individual` (auditado) |
| `GET /admin/reports`, `POST .../resolve` | `reports:view` / `moderation:act` |
| `GET/POST /admin/moderation/sanctions`, `DELETE .../:userId` | `moderation:act` |
| `GET /admin/audit` | `audit:view` |
| `GET/PUT /admin/settings` | `settings:manage` |
| `GET /admin/documents` | `library:edit` |

Códigos de erro (`ApiError.error`): `validation` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409,
`too_large` 413, `domain` 422 (regra de negócio; `details.issues` no editor de missões), `invalid_file` 422, `rate_limited` 429, `internal` 500.

## Limitações conhecidas

- Ações do mundo (`talk`, `visit`, `inspect`, `interact`) são declaradas pelo cliente: a API não tem como verificar a posição do jogador
  (apenas `read` é verificável). Pontuação e XP não dependem disso para além de avançar o grafo.
- `PUT /admin/missions/:id` salva sempre como RASCUNHO; editar uma missão PUBLICADA a tira do catálogo até nova aprovação/publicação
  (execuções em andamento usam o snapshot).
- Sem refresh token: o JWT dura `JWT_EXPIRES` (12 h).
- `UserAdminView`/indicadores listam até 1000 usuários (limite fixo nas consultas).
- O cache de usuário é inexistente (1 consulta por requisição autenticada) — simples e correto; otimizar só se necessário.
