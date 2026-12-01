# TRABALHO PARALELO — ENERGIA WORLD

> Contrato de convivência entre agentes/humanos trabalhando ao mesmo tempo no repositório.
> Atualizado em 2026-12-01. **Leia antes de editar.**

## 0. Rodada atual (2026-12-01, tarde) — substitui as seções 1 e 2

A sessão anterior foi encerrada; as regras abaixo valem até nova atualização.

| Agente | Dono de |
|---|---|
| **visual** | `apps/game/**` (exceto as linhas do agente missões), `assets/**`, `e2e/game/**` (exceto `missions*.spec.ts`), `docs/technical/game.md` |
| **missões** | `packages/**`, `apps/api/**`, `apps/multiplayer/test/**`, `apps/web/**` (só editor de missões), `apps/game/src/ui/shell/missionRunner.ts`, `apps/game/src/ui/shell/panels/missions.ts`, novos `apps/game/src/ui/shell/panels/journal*.ts` e `apps/game/src/world/MissionMarkers.ts`, métodos novos em `apps/game/src/net/api.ts`, `e2e/game/missions*.spec.ts`, `docs/technical/missions.md`, `docs/technical/api.md` |

Integração entre os dois: por `gameEvents`/`gameApi`. Se uma linha de registro em `WorldScene.ts`
ou `hud.ts` for inevitável, releia o arquivo imediatamente antes de editar e mantenha a mudança mínima.

## 1. (Histórico) Áreas da rodada anterior

O agente que trabalhava no mundo/interiores era dono de:

- `apps/game/src/scenes/WorldScene.ts`
- `apps/game/src/world/BuildingInterior.ts`
- `apps/game/src/core/interaction.ts`
- `apps/game/src/core/interaction.test.ts`
- `e2e/game/world.spec.ts`

Quem precisar de algo nessas áreas deve **criar um módulo novo** e pedir a integração
(ou usar os eventos de `apps/game/src/core/events.ts`, que são o ponto de extensão oficial).

## 2. Donos por área nesta rodada

| Área | Arquivos | Dono |
|---|---|---|
| Auth por usuário, setores, moedas, loja | `packages/shared`, `packages/contracts`, `apps/api` (auth/profile/economy), `apps/api/migrations/002_*` | backend |
| Biblioteca e estruturas (3 páginas) | `packages/knowledge` | conteúdo |
| Shell do jogo (login, personagem, HUD, configurações, nome sobre a cabeça) | `apps/game/src/ui/shell/**`, `apps/game/src/net/api.ts`, `apps/game/src/main.ts`, `apps/game/src/world/Player.ts` | shell |
| Chat, multiplayer, codex, missões, loja (UI) | `apps/game/src/ui/shell/panels/**`, `apps/game/src/net/multiplayer.ts` | painéis |
| Portal web | `apps/web/src/features/auth`, `apps/web/src/app/page.tsx`, `apps/web/src/lib/portalContent.ts` | portal |
| Missões por setor / fases | `packages/missions` | missões |
| Shell (login, personagem, HUD) | `apps/game/src/ui/shell/**` (exceto `panels/**`), `apps/game/src/net/api.ts`, `apps/game/src/main.ts` | interface |
| Painéis (chat, codex, missões, loja) | `apps/game/src/ui/shell/panels/**`, `apps/game/src/net/multiplayer.ts` | interface |

> Rodada da interface (2026-12-01): o agente **interface** é dono das duas linhas acima.
> Integração com o mundo é somente por `gameEvents` e `gameApi`; `WorldScene.ts` não é editado.

## 3. Contratos combinados (fonte de verdade)

### 3.1 Setores (jogador)

`packages/shared/src/sectors.ts`:

```ts
export type SectorId =
  | 'ELETRICISTA' | 'SEGURANCA_TRABALHO' | 'ENGENHEIRO' | 'SUPERVISOR'
  | 'MOTORISTA' | 'ALMOXARIFE' | 'INSTRUTOR' | 'OPERADOR_SUBESTACAO';
```

Cada setor tem `label`, `description`, `color`, `icon`, `startingRegion`, `startMission`,
`vehicles` e `uniform`. `SECTOR_MISSIONS` mapeia setor → missão inicial + recomendadas.

### 3.2 Perfil

```ts
interface PlayerProfile {
  id: string; name: string; nickname: string;
  track: Track | null;
  sector: SectorId | null;
  characterCreatedAt: string | null;
  appearance: CharacterAppearance;
}
```

`PUT /api/profile` aceita `sector` (troca de função) e `appearance`.

### 3.3 Progresso/economia

```ts
interface PlayerProgress {
  /* …campos atuais… */
  coins: number;
  unlocks: string[];              // "vehicle:<id>", "item:<id>"
  upgrades: Record<string, number>; // itemId -> nível
}
```

Moedas são **server-authoritative**: só o motor de missões/conquistas credita.
Loja: `GET /api/shop`, `POST /api/shop/purchase` (409 se saldo/posse inválidos).

### 3.4 Estruturas com 3 páginas

```ts
interface StructurePage {
  id: 'explicacao' | 'materiais' | 'desenhos' | 'curiosidades';
  title: string;
  body: string[];
  bullets?: string[];
}
interface StructureModel { /* …campos atuais… */ pages: StructurePage[]; }
```

`GET /api/library/structures` já devolve o modelo completo.

### 3.5 Autenticação sem e-mail

- `RegisterRequest { username, password, name?, nickname?, email? }`
- `LoginRequest { identifier?, email?, password }`
- `POST /api/auth/register` e `/login` aceitam usuário **ou** e-mail (legado).
- `UserPublic.username: string | null`.

## 4. Regras

1. **Aditivo > reescrita.** Não renomeie campos existentes sem atualizar todos os consumidores.
2. **Sem segredos** em código. Sem `npm install` (node_modules já existe).
3. **Windows:** use `npm.cmd` / `npx.cmd`.
4. **Não commitar** durante a rodada paralela; o integrador revisa e commita.
5. **Typecheck antes de entregar:** `npx.cmd tsc -p apps/api --noEmit` (ou o pacote da sua área).
6. **Conteúdo técnico demonstrativo:** nada de inventar tensões, distâncias, passos operacionais ou normas.
   Todo material novo leva o selo DEMO e “validação técnica pendente”.
7. **Acessibilidade:** botões com `aria-label`, foco gerenciado em modais, `Esc` fecha, contraste AA.
8. **Não tocar** em `apps/game/src/scenes/WorldScene.ts` nem nos demais arquivos da seção 1.

## 5. Pontos de integração do shell

- `gameEvents` (`scene:changed`, `player:moved`, `inspect:structure`, `interact:npc`, `interact:object`,
  `poi:enter`, `region:changed`, `vehicle:enter`) — a UI assina, o mundo não importa a UI.
- `gameApi.startWorld({ region, spawn, appearance, nickname })` — entra no mundo após login.
- `gameApi.getWorld()?.lockInput('chat')` / `unlockInput('chat')` — pausa o movimento com painel aberto.
- `gameApi.getWorld()?.remote.*` — jogadores remotos (multiplayer).
