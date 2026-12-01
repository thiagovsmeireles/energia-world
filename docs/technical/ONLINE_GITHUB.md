# Como Jogar Online Usando Apenas Recursos do GitHub

O **ENERGIA WORLD** oferece duas formas oficiais de jogar online em equipe aproveitando gratuitamente sua conta GitHub:

---

## 1. Online Direto no GitHub Pages (24h/dia via WebRTC P2P)

URL publicada: <https://thiagovsmeireles.github.io/energia-world/>

No build estático publicado pelo workflow [deploy-pages.yml](../../.github/workflows/deploy-pages.yml) (`VITE_OFFLINE_DEMO=1`), o cliente ativa automaticamente o transporte **WebRTC P2P** (`Trystero` sobre relays públicos Nostr via WSS), sem precisar manter nenhum backend ligado:

- **Sala pública padrão (`vila-publica`):** basta abrir o link do GitHub Pages, criar ou entrar no seu perfil local e começar a explorar. Quem abrir na mesma região vê seu avatar, uniforme, movimentação, balões de fala e conversa no **Chat (`Espaço`)**.
- **Salas por link (`?sala=CODIGO`):** para jogar em grupo privado (ex.: turma ou equipe da obra), adicione `?sala=equipe-01` na URL ou clique em **Copiar convite** dentro do **Chat** e envie para os colegas.
- **Compatibilidade total:** funciona em desktop e celular diretamente por HTTPS, mantendo separação automática por região (`Vila Energia`, `Rede`, `Campo`, `Subestação`, `Cidade`).

---

## 2. Servidor Completo Autoritativo no GitHub Codespaces (1 clique)

Quando precisar de persistência centralizada no banco (`API Fastify + PGlite/Postgres`), salas autoritativas do `Colyseus` e moderação de servidor:

1. No repositório no GitHub (<https://github.com/thiagovsmeireles/energia-world>), abra **Code → Codespaces → Create codespace on main**. O ambiente [devcontainer.json](../../.devcontainer/devcontainer.json) já instala as dependências e expõe as portas `5173`, `3000`, `3001` e `2567`.
2. No terminal do Codespace, inicie os serviços:
   ```bash
   npm run dev
   ```
3. Deixe as portas **3001** (API) e **2567** (Colyseus) como **Public** na aba *Ports* do Codespace.
4. Abra o jogo direto do GitHub Pages apontando para as URLs do seu Codespace:
   ```text
   https://thiagovsmeireles.github.io/energia-world/?api=https://<seu-codespace>-3001.app.github.dev&mp=wss://<seu-codespace>-2567.app.github.dev
   ```
   Ou acesse diretamente a porta `5173` fornecida pelo próprio Codespace.
