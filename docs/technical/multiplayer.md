# Servidor multiplayer — ENERGIA WORLD

Servidor autoritativo em **Colyseus 0.16** (`apps/multiplayer`, pacote `@energia/multiplayer`). Mantém as salas do
mundo, valida movimento, modera o chat e encaminha denúncias à API. Missões, XP e resultados **não** passam por aqui:
são exclusivos da API.

Contratos (somente leitura): `packages/shared/src/protocol.ts` (salas, `JoinOptions`, `MSG`, mensagens) e
`packages/contracts/src/api.ts` (`API.internal.*`, `ModerationStatus`, `InternalReportRequest`, `HealthResponse`).

## Estado da implementação

Última verificação: `npx tsc -p apps/multiplayer --noEmit` sem erros; `npx vitest run apps/multiplayer` com 6 arquivos e
106 testes passando (duas execuções consecutivas); smoke real e bundle executados.

### P0 — VERIFIED
- HTTP `GET /health` + Colyseus na mesma porta; `LocalPresence` (ou `RedisPresence`/`RedisDriver` com `REDIS_URL`, não testado).
- `RegionRoom` (`filterBy(['region'])`, `LIMITS.roomMaxClients`), autenticação JWT (fast-jwt, HS256), moderação via API com fallback.
- Spawn pelos objetos `spawn` do mapa, estado `PlayerState`/`WorldState` sincronizado, movimento autoritativo
  (velocidade pelo relógio do servidor, limites do mapa, colisão por varredura do segmento, `MSG.correction`).
- Chat de sala moderado (`ChatModerator` + silenciamento da API + limite de taxa).
- Testes: `auth.test.ts`, `world.test.ts`, `chat.test.ts`, `units.test.ts`. Smoke real (`npm run smoke -w @energia/multiplayer`).

### P1 — VERIFIED
- Canais `equipe`/`global`/`privado` via pub/sub da presença; bloqueios (sessão + `ModerationStatus.blocked` no login);
  denúncias com autor e trecho capturados do histórico volátil do servidor → `POST /api/internal/reports`.
- Presença (`MSG.presence`) com atualização push (debounce 1 s) por pub/sub entre salas.
- Sala privada de treinamento (só staff cria; entra por `joinById`; limite 12; no máximo 3 salas abertas por criador).
- Veículos (≤ 64 px do objeto), aparência (`sanitizeAppearance`, EPI sempre ativo), emotes, `coop:progress`, reconexão
  (`allowReconnection`, janela `RECONNECT_WINDOW_SEC`), histórico volátil (50 mensagens/sala).
- Testes: `social.test.ts`, `rooms.test.ts`.

### P2 — VERIFIED
- `npm run build -w @energia/multiplayer` (tsup, `tsup.config.ts`) gera `dist/index.js`; `node apps/multiplayer/dist/index.js`
  sobe, responde `/health` e passou no smoke; com `NODE_ENV=production` sem segredos encerra com erro (exit 1).

### Pendente / não verificado
- **Redis real: NOT_TESTED** (não há Redis neste ambiente). Código usa `RedisPresence`/`RedisDriver` do Colyseus.
- **API real: NOT_TESTED** — o servidor foi testado contra uma API falsa (`FakeApi`) e contra a API ausente (fallback).
  O `HttpApiClient` foi testado com `fetch` simulado, não contra a API Fastify.
- Cliente do jogo (`apps/game`) não foi integrado a este servidor aqui (convenção de posição documentada abaixo).
- Duplicidade de sessão só é resolvida dentro da sala (não entre processos).

### Como retomar
`npx vitest run apps/multiplayer` (≈ 20–30 s), `npm run smoke -w @energia/multiplayer` com o servidor no ar,
`npx tsc -p apps/multiplayer --noEmit`. Código em `src/rooms/` (salas), `src/services/` (serviços puros), `test/`.

## Como rodar

```bash
npx tsx apps/multiplayer/src/index.ts          # desenvolvimento (porta 2567)
npm run dev -w @energia/multiplayer            # com watch
npm run build -w @energia/multiplayer && node apps/multiplayer/dist/index.js
npm run smoke -w @energia/multiplayer          # 2 clientes colyseus.js contra o servidor em execução
npx vitest run apps/multiplayer                # testes (portas aleatórias, servidores encerrados ao final)
```

Dev usa segredos inseguros compartilhados com a API (`JWT_SECRET='dev-only-insecure-jwt-secret-change-me-0000000000'`,
`INTERNAL_API_KEY='dev-only-insecure-internal-key'`) e registra aviso. **Em `NODE_ENV=production` esses valores (e
qualquer valor com "dev-only", "change-me", "example"...) são recusados** e o processo não sobe.

## Variáveis de ambiente

| Variável | Padrão | Observação |
|---|---|---|
| `PORT_MULTIPLAYER` | 2567 | `0` = porta aleatória (testes) |
| `HOST` | 127.0.0.1 | |
| `NODE_ENV` | development | `production` exige segredos reais |
| `JWT_SECRET` | dev inseguro | mesmo da API; ≥ 32 caracteres em produção |
| `INTERNAL_API_KEY` | dev inseguro | enviado no header `x-internal-key`; ≥ 24 caracteres em produção |
| `API_URL` | http://127.0.0.1:3333 | |
| `API_TIMEOUT_MS` | 2500 | timeout das chamadas internas |
| `REDIS_URL` | (vazio) | ativa `RedisPresence` + `RedisDriver` |
| `CORS_ORIGINS` | (vazio) | lista separada por vírgula; restringe CORS do matchmaking e o upgrade WebSocket |
| `RECONNECT_WINDOW_SEC` | 20 | janela de reconexão |
| `LOG_LEVEL` | info | `debug`/`info`/`warn`/`error`/`silent` |

## Arquitetura

- `src/index.ts` — entrada; `src/server.ts` — `startMultiplayer(config, overrides)` (HTTP + `WebSocketTransport` + `Server`).
- `src/context.ts` — dependências compartilhadas injetadas nas salas por **fechamento** (nunca vêm das opções do cliente).
- `src/rooms/` — `WorldRoom` (base: ciclo de vida, movimento, veículos, aparência, emote, coop, presença, reconexão),
  `ChatController` (chat/denúncia/bloqueio/histórico), `roomClasses.ts` (`createRegionRoom`, `createTrainingRoom`),
  `authenticate.ts`, `session.ts`.
- `src/services/` — `auth`, `apiClient`, `moderationCache`, `collision`, `movement`, `chatBus`/`chatFanout`, `chatHistory`,
  `presence`, `rateGate`, `text`, `logger`. `src/validation/messages.ts` — parsers defensivos de toda mensagem.
- `src/schema/state.ts` — schema `@colyseus/schema` 3 **sem decorators** (construtor `schema({...})`): independe de
  `experimentalDecorators`/`useDefineForClassFields`, que se comportam diferente em tsc, tsx, esbuild e Vitest.

### Autenticação e moderação (login)
`static onAuth` das salas roda no **matchmaking**, antes de criar a sala ou reservar vaga: token ausente, inválido, expirado
ou com papel desconhecido é recusado (erro 4401) sem ocupar vaga. Depois consulta `GET /api/internal/users/:id/moderation`:
usuário inexistente ou inativo → 4403. **Se a API estiver fora do ar o jogador entra**, vale só a moderação local
(`ChatModerator`) e o último status em cache (TTL 30 s, com backoff); um aviso é registrado. Isso é uma decisão de
disponibilidade documentada: contas já conhecidas como inativas continuam recusadas pelo cache.
A expiração do JWT durante a sessão não derruba a conexão.

### Convenção de posição e colisão
`x,y` = **ponto dos pés** (centro horizontal, base do sprite), em pixels do mapa. Hitbox do servidor: 12 × 8 px nos pés
(`x-6..x+6`, `y-8..y`). Sólidos: tiles ≠ 0 da camada `obstaculos`, objetos `building` e qualquer objeto com `solid=true`;
fora do mapa é sólido. O cliente deve usar hitbox **igual ou maior** para não receber correções.

### Movimento (`MSG.move`)
Taxa máx. 25 mensagens/s. O servidor mantém um orçamento de deslocamento que cresce com o tempo real a
`maxSpeed × 1,35` (a pé 260 px/s; em veículo, `maxSpeed` do veículo) com teto de 0,5 s + 16 px. O segmento entre a última
posição válida e a nova é varrido a cada 4 px. Inválido → mantém a posição e envia `MSG.correction {x,y,seq}`.
Mensagens com `seq` menor que o último aceito são ignoradas.

### Chat
Texto limpo (controle/bidi removidos), moderado por `ChatModerator` (frequência, spam, links, palavrões → permitir/mascarar/
bloquear) e silenciamento da API. Canais: `sala` (direto na sala), `equipe`/`global`/`privado` (pub/sub da presença;
cada sala recebe e filtra). O autor sempre recebe eco da própria mensagem. Bloqueio vence qualquer canal. Mensagem bloqueada →
`MSG.system` ao autor. **Nada é persistido**; o histórico volátil (50/sala, memória) serve só a denúncias e a `MSG.chatHistory`.
Privado só para destinatário online. Frames WebSocket > 4 KiB são encerrados pelo transporte (só aquele cliente cai).

### Denúncia (`MSG.report`)
O cliente indica `messageId` ou `targetUserId`/`targetSessionId` e o motivo. O **servidor** resolve autor e trecho no
histórico volátil (só mensagens que o denunciante podia ver), recusa autodenúncia/duplicata e chama `POST /api/internal/reports`
com `InternalReportRequest` (trecho ≤ 240 caracteres, já mascarado). API fora → aviso ao denunciante, que pode tentar de novo.

### Presença
`MSG.presence` responde `OnlineUser[]` (só `userId`, `nickname`, `region`, `roomKind`, `teamId`) e inscreve o cliente em
atualizações (debounce 1 s, disparadas por pub/sub quando alguém entra/sai/cai/volta; sessões em reconexão ficam fora).
Entradas expiram em 45 s sem renovação (processo que caiu).

### Salas
- `regiao` (`ROOMS.region`): uma por região, 24 jogadores; a 25ª vaga cria outra instância.
- `treinamento` (`ROOMS.training`): privada (`setPrivate`), só `STAFF_ROLES` criam (erro 4403 caso contrário), entra por
  `joinById`, 12 jogadores, título moderado (links descartados, ofensas mascaradas, ≤ 40 caracteres), região opcional
  (padrão `vila`), no máximo 3 salas por criador (4429) e 200 no processo.
- Um usuário por sala: a sessão nova substitui a anterior. A aparência inicial é `DEFAULT_APPEARANCE`; o cliente envia
  `MSG.appearance` (e opcionalmente `track`) após entrar.
- Reconexão: queda não consentida → `connected=false` e `allowReconnection` por `RECONNECT_WINDOW_SEC`; posição preservada.

### Segurança / LGPD
Tokens, senhas e chaves nunca são logados; o conteúdo de chat não é logado nem persistido; presença guarda só o mínimo;
mensagens desconhecidas ou malformadas são descartadas sem derrubar a sala; limites de taxa por tipo de mensagem.

## Redis (multi-processo)
Defina `REDIS_URL=redis://host:6379`: o servidor usa `RedisPresence` (pub/sub e registro de online) e `RedisDriver`
(matchmaking entre processos). `GET /health` informa `presence: "redis"`. **Limitação: Redis real não pôde ser testado
neste ambiente** (não há Redis local); somente o caminho `LocalPresence` foi executado.

## Limitações conhecidas
- Sem simulação física no servidor: valida o que o cliente simula (hitbox/velocidade), não calcula movimento.
- Duplicidade de sessão entre processos não é tratada; `@colyseus/ws-transport` é usado diretamente (dependência
  transitiva/peer do pacote `colyseus`, não declarada em `package.json`).
- Mensagens de sistema são textos em português fixos; não há i18n.
