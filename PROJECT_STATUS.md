# PROJECT STATUS — ENERGIA WORLD

**Última atualização:** 2026-11-30  
**Responsável / Créditos no Jogo:** Thiago Meireles — Construtora Energia  

## Status das Fases
- [x] **FASE 0 — INSPEÇÃO E FUNDAÇÃO** (Em finalização: ambiente Node v24.22.3 + Git 2.55 inspecionados, estrutura monorepo criada, documentação inicial redigida)
- [ ] **FASE 1 — PRIMEIRO JOGO JOGÁVEL**
- [ ] **FASE 2 — UNIVERSO**
- [ ] **FASE 3 — APRENDIZAGEM**
- [ ] **FASE 4 — MULTIPLAYER**
- [ ] **FASE 5 — GESTÃO**
- [ ] **FASE 6 — QUALIDADE E ENTREGA + DEPLOY GITHUB PAGES**

## Decisões Arquiteturais Registradas
1. **Execução PowerShell no Windows:** Identificado bloqueio de `npm.ps1` por ExecutionPolicy; adotado `npm.cmd` / `npx.cmd` nos fluxos de automação sem alterar políticas globais da máquina.
2. **Persistência Resiliente Dual-Mode:** `apps/api` implementa suporte a PostgreSQL (`pg`) com migração SQL completa e repositório persistente local em arquivo JSON transacional como fallback automático quando PostgreSQL externo não está em execução local.
3. **Tempo Real Dual-Mode:** `apps/multiplayer` utiliza Colyseus + WebSocket com adaptador Redis opcional e presença local automática, garantindo multiplayer real validado no servidor.
4. **Deploy GitHub Pages:** Configuração de build estático integrado (`scripts/build-ghpages.mjs`) publicando o jogo completo em Phaser 3 na raiz e o Painel Administrativo/Portal Web em `/portal/`, com créditos dedicados a **Thiago Meireles**.
