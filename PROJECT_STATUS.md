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
- [ ] **FASE 6 — QUALIDADE E ENTREGA + DEPLOY GITHUB PAGES** (parcial: build e testes focados do cliente passaram; suíte integral ainda falha, deploy não validado)

## Decisões Arquiteturais Registradas
1. **Execução PowerShell no Windows:** Identificado bloqueio de `npm.ps1` por ExecutionPolicy; adotado `npm.cmd` / `npx.cmd` nos fluxos de automação sem alterar políticas globais da máquina.
2. **Persistência Resiliente Dual-Mode:** `apps/api` implementa suporte a PostgreSQL (`pg`) com migração SQL completa e repositório persistente local em arquivo JSON transacional como fallback automático quando PostgreSQL externo não está em execução local.
3. **Tempo Real Dual-Mode:** `apps/multiplayer` utiliza Colyseus + WebSocket com adaptador Redis opcional e presença local automática, garantindo multiplayer real validado no servidor.
4. **Deploy GitHub Pages:** Configuração de build estático integrado (`scripts/build-ghpages.mjs`) publicando o jogo completo em Phaser 3 na raiz e o Painel Administrativo/Portal Web em `/portal/`, com créditos dedicados a **Thiago Meireles**.

## Auditoria do prompt mestre (2026-12-01)
- Checklist detalhado: `docs/product/MASTER_PROMPT_CHECKLIST.md`.
- A interface integrada já cobre login/cadastro, personagem, HUD e painéis de missão/biblioteca; falta validar o percurso E2E autenticado com conta real e primeira missão.
- Corrigida a duplicidade entre migrations `002` com campos `username`/`sector`; validação/índice de setor ficam em `003_sector_constraints.sql`.
- Verificação da API após correções: 9 arquivos, 95 testes passaram. Typecheck global e build do jogo passaram.
- E2E focado passou para controles móveis, interação com NPC e entrada na biblioteca pela porta. A suíte monorepo integral ainda não foi repetida após as correções; a rodada anterior teve falhas de inicialização ligadas à migration duplicada e timeout de 10s no servidor multiplayer.
- Corrigidos o helper DOM de `autocomplete`, a duplicidade das migrations e a camada HUD que interceptava cliques no canvas.
