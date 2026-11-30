# Arquitetura Tecnológica — ENERGIA WORLD

## 1. Visão Geral

O **ENERGIA WORLD** é organizado em um monorepositório TypeScript modular para a **Construtora Energia**, separando claramente a engine gráfica, o portal administrativo/web, a API REST transacional, o servidor de salas multiplayer em tempo real e os motores de domínio independentes de interface.

## 2. Topologia do Monorepositório

- `apps/game`: Cliente 2D em **Phaser 3 + TypeScript + Vite**, câmera top-down pixel art profissional, 5 regiões exploráveis, 7 veículos operacionais, 9 NPCs, HUD completa, criador de personagem com validação de EPI, sintetizador WebAudio original, Central de Conhecimento in-game, visualizador interativo de estruturas e tela de Créditos (**Thiago Meireles**).
- `apps/web`: Portal institucional e **Painel Administrativo Independente** em **Next.js + React + Tailwind CSS**, com RBAC de 6 perfis, gestão de colaboradores, equipes, editor de missões ramificadas, biblioteca técnica versionada com fluxo de aprovação, indicadores, moderação e trilha de auditoria.
- `apps/api`: **Fastify + TypeScript**, validação Zod, autenticação JWT + RBAC, endpoints de missões, progresso, biblioteca técnica, upload de documentos/imagens, moderação e indicadores. Suporta **PostgreSQL (`pg`)** com fallback automático para repositório persistente em disco local quando o banco externo não está ativo no ambiente de desenvolvimento.
- `apps/multiplayer`: **Colyseus + WebSocket + TypeScript**, gerenciamento de salas por região e salas privadas de treinamento, presença (compatível com **Redis** e fallback local em memória), sincronização autoritativa de posição, validação server-side de recompensas, amizades, equipes, missões cooperativas e chat moderado.
- `packages/shared`: Contratos tipados, schemas, RBAC, constantes corporativas, avisos legais de segurança e modelos de domínio.
- `packages/game-core`: Mundo, mapas compatíveis com **Tiled JSON**, física/especificações de veículos, NPCs, inventário, personalização visual com trava de segurança de EPI e motor de progressão/competências/recomendação.
- `packages/missions`: Motor de missões desacoplado de gráficos, com suporte aos 11 tipos pedagógicos, árvore de decisões ramificadas, interrupção imediata diante de conduta insegura e editor estruturado.
- `packages/knowledge`: Central de Conhecimento Energia (13 categorias), versionamento, fluxo `RASCUNHO → REVISÃO TÉCNICA → APROVADO → PUBLICADO → REVISÃO/ARQUIVADO` e dados do visualizador técnico de estruturas.
- `packages/moderation`: Moderação contextual em português brasileiro (variações ortográficas, leet-speak, repetição, spam, rate-limit, bloqueio de links suspeitos, denúncias, silenciamento e auditoria).
- `packages/ui`: Identidade visual, tokens de design e componentes compartilhados da Construtora Energia.

## 3. Escalabilidade e Deploy Híbrido

Cada serviço em `apps/*` escala horizontalmente de forma independente. Adicionalmente, o cliente `apps/game` e o portal `apps/web` suportam exportação estática otimizada para **GitHub Pages**, operando conectados à API/Colyseus quando configurados ou utilizando o runtime local embarcado com persistência em navegador para demonstrações e treinamentos assíncronos.
