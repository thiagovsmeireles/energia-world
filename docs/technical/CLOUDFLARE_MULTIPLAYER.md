# Multiplayer em Cloudflare Durable Objects + WebSocket

Este documento descreve a arquitetura e a operação do backend multiplayer autoritativo do **ENERGIA WORLD** rodando em **Cloudflare Workers + Durable Objects (SQLite + WebSocket Hibernation API)**.

---

## 1. Arquitetura

- **Worker de borda (`apps/cloudflare-mp/src/index.ts`):**
  - `GET /health` — status e metadados do protocolo (`ws-v1`).
  - `GET /ws/:sala` (ou `/ws?room=...`) — realiza o upgrade WebSocket e roteia cada sala pelo identificador determinístico `WORLD_ROOM.idFromName(sala)`.
  - `GET /rooms/:sala/stats` — consulta jogadores conectados por região na sala.
- **Durable Object `WorldRoom` (`apps/cloudflare-mp/src/roomLogic.ts`):**
  - Usa **WebSocket Hibernation API** (`ctx.acceptWebSocket` + `serializeAttachment` + `setWebSocketAutoResponse('ping', 'pong')`), evitando cobrança de duração quando a sala está ociosa.
  - Persiste as últimas **40 mensagens** de chat por sala em **SQLite do Durable Object** (`new_sqlite_classes = ["WorldRoom"]`), compatível com o plano gratuito do Cloudflare.
  - Aplica moderação básica e rate-limit no chat, além de isolamento de visibilidade/chat local (`sala`) por região (`vila`, `rede`, `campo`, `subestacao`, `cidade`) e transmissão `global`.
- **Cliente no jogo (`apps/game/src/net/cfMultiplayer.ts`):**
  - Prioridade automática em `apps/game/src/core/config.ts`:
    1. **Cloudflare Durable Objects (`cloudflare`)** quando `VITE_CF_MP_URL` (build) ou `?cf=` / `?ws=` (URL) estiver definido.
    2. **WebRTC P2P (`p2p`)** como fallback zero-servidor no GitHub Pages quando não houver `VITE_CF_MP_URL` (ou quando `?p2p=1` for passado na URL).
    3. **Colyseus (`colyseus`)** quando conectado ao servidor dedicado (`apps/multiplayer`).

---

## 2. Como publicar na sua conta Cloudflare (2 comandos)

No terminal local, dentro da pasta `energia-world`:

```bash
cd apps/cloudflare-mp
npx wrangler login
npx wrangler deploy
```

O Cloudflare exibirá a URL pública gerada, por exemplo:

```text
https://energia-world-mp.<seu-subdominio>.workers.dev
```

### Ligar automaticamente ao GitHub Pages

1. Acesse o repositório no GitHub: **Settings → Secrets and variables → Actions → Variables**.
2. Crie a variável **`VITE_CF_MP_URL`** com a URL do seu Worker (ex.: `https://energia-world-mp.<seu-subdominio>.workers.dev`).
3. (Opcional — deploy contínuo do Worker pelo GitHub Actions) Em **Secrets → Actions**, crie **`CLOUDFLARE_API_TOKEN`** com permissão *Edit Cloudflare Workers*.
4. Execute novamente o workflow **Publish game demo to GitHub Pages** (ou faça push em `main`). Todos que abrirem `https://thiagovsmeireles.github.io/energia-world/` entrarão via **WebSocket Cloudflare** na sala `vila-publica` (ou qualquer `?sala=...`).

---

## 3. Teste imediato sem rebuild (parâmetro na URL)

Mesmo antes de configurar a variável no GitHub, você pode apontar o jogo ao vivo para seu Worker local ou publicado passando `?cf=`:

- Worker publicado: `https://thiagovsmeireles.github.io/energia-world/?cf=https://energia-world-mp.<seu-subdominio>.workers.dev&sala=equipe-01`
- Worker local (`npx wrangler dev` em `apps/cloudflare-mp`): `http://localhost:5173/?sandbox=1&cf=ws://127.0.0.1:8787`
