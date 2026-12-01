# PROJECT STATUS — ENERGIA WORLD

**Última atualização:** 2026-12-01  
**Responsável / Créditos no Jogo:** Thiago Meireles — Construtora Energia  

## Status das Fases
- [x] **FASE 0 — INSPEÇÃO E FUNDAÇÃO** (Em finalização: ambiente Node v24.22.3 + Git 2.55 inspecionados, estrutura monorepo criada, documentação inicial redigida)
- [ ] **FASE 1 — PRIMEIRO JOGO JOGÁVEL** (parcial: cadastro/login, criação de personagem, HUD e painéis de missão/biblioteca foram ligados ao cliente; falta validar E2E autenticado com primeira missão e resultado persistido)
- [ ] **FASE 2 — UNIVERSO** (parcial: cinco regiões, NPCs, veículos e estruturas no cliente; validar contagens do prompt e fluxos de personagem)
- [ ] **FASE 3 — APRENDIZAGEM** (parcial: motor de missão e biblioteca conectados ao cliente; faltam anexos e E2E autenticado do percurso completo)
- [ ] **FASE 4 — MULTIPLAYER** (parcial: servidor Colyseus, autenticação e adaptador de cliente existem; integração de sessão/movimento não comprovada na experiência)
- [ ] **FASE 5 — GESTÃO** (parcial: módulos do portal/API existem; validação final integrada pendente)
- [ ] **FASE 6 — QUALIDADE E ENTREGA + DEPLOY GITHUB PAGES** (parcial: typecheck e builds passaram; suíte unitária 450/450; 42 E2E executados e seis falhas iniciais corrigidas e revalidadas em rodadas direcionadas; deploy ainda não configurado)

## Decisões Arquiteturais Registradas
1. **Execução PowerShell no Windows:** Identificado bloqueio de `npm.ps1` por ExecutionPolicy; adotado `npm.cmd` / `npx.cmd` nos fluxos de automação sem alterar políticas globais da máquina.
2. **Persistência Resiliente Dual-Mode:** `apps/api` implementa suporte a PostgreSQL (`pg`) com migração SQL completa e repositório persistente local em arquivo JSON transacional como fallback automático quando PostgreSQL externo não está em execução local.
3. **Tempo Real Dual-Mode:** `apps/multiplayer` utiliza Colyseus + WebSocket com adaptador Redis opcional e presença local automática, garantindo multiplayer real validado no servidor.
4. **Deploy GitHub Pages:** não configurado no repositório. Não há workflow em `.github/workflows`, script `scripts/build-ghpages.mjs` nem `base` do Vite para Pages de projeto. Pages só hospedaria o bundle estático do jogo; não hospeda o portal Next.js dinâmico, API Fastify, PostgreSQL, uploads persistentes ou Colyseus.

## Auditoria do prompt mestre (2026-12-01)
- Checklist detalhado: `docs/product/MASTER_PROMPT_CHECKLIST.md`.
- A interface integrada já cobre login/cadastro, personagem, HUD e painéis de missão/biblioteca; falta validar o percurso E2E autenticado com conta real e primeira missão.
- Corrigida a duplicidade entre migrations `002` com campos `username`/`sector`; validação/índice de setor ficam em `003_sector_constraints.sql`.
- Verificação atual: typecheck e build globais passaram; 40 arquivos e 450 testes unitários passaram. A rodada de 42 E2E encontrou seis casos falhos, que passaram em reexecuções focadas depois dos ajustes; a suíte E2E integral ainda precisa ser repetida.
- Corrigidos o helper DOM de `autocomplete`, a duplicidade das migrations e a camada HUD que interceptava cliques no canvas.
- Corrigido o erro de inicialização do campo apelido, adicionada edição no portal para nós checklist/quiz/ramo e ajustada a sobreposição do HUD interno.
