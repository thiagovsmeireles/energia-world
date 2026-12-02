import {
  POLE_DEFECTS,
  TOURNAMENT_GAMES,
  formatCountdown,
  getTournamentStatus,
  type TournamentGameId,
} from '@energia/game-core';
import { MT_STRUCTURE_GUIDES, findMaterialGuide, type StructureGuide } from '@energia/knowledge';
import { audio } from '../../../audio/AudioService';
import { gameEvents } from '../../../core/events';
import { session } from '../../../core/session';
import { multiplayer } from '../../../net/multiplayer';
import { Modal, button, clearNode, el, toast } from '../dom';
import { shellState } from '../state';
import { renderMaterialSvg, renderStructureBlueprintSvg } from '../technicalDrawings';

export interface TournamentsOptions {
  initialTab?: 'arena' | 'ranking';
  onClose?: () => void;
}

function shuffled<T>(arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function gameTitle(id: TournamentGameId): string {
  return TOURNAMENT_GAMES.find((g) => g.id === id)?.name ?? id;
}

/**
 * Arena de Mini-Torneios Multiplayer:
 * - Janelas oficiais programadas: 12h–14h e 19h–21h (Horário de Brasília)
 * - 3 modalidades disputáveis entre jogadores (Estruturas SVG, Manutenção Rápida e Rally na Vila 8×)
 */
export function openTournamentsModal(root: HTMLElement, options: TournamentsOptions = {}): Modal {
  let destroyed = false;
  let tickTimer: number | null = null;
  let tab: 'arena' | 'ranking' = options.initialTab ?? 'arena';
  let rankFilter: 'all' | TournamentGameId = 'all';
  let activePlay:
    | {
        kind: 'estruturas';
        startedAt: number;
        endsAt: number;
        score: number;
        streak: number;
        hits: number;
        rounds: number;
        current: StructureGuide;
        choices: StructureGuide[];
        feedback: string;
      }
    | {
        kind: 'manutencao';
        startedAt: number;
        endsAt: number;
        score: number;
        streak: number;
        hits: number;
        rounds: number;
        defect: (typeof POLE_DEFECTS)[number];
        feedback: string;
      }
    | null = null;

  const myNick =
    shellState.profile?.nickname ||
    shellState.me?.user.nickname ||
    session.nickname ||
    'Visitante';

  const modal = new Modal(root, {
    title: 'Arena de Mini-Torneios',
    eyebrow: 'Disputa Multiplayer · Todo dia 12h–14h e 19h–21h (BRT)',
    subtitle: 'Compita nos minigames técnicos e no Rally da Vila para liderar o placar da sala.',
    wide: true,
    className: 'ew-modal--tournament',
    onClose: () => {
      destroyed = true;
      if (tickTimer !== null) window.clearInterval(tickTimer);
      offBoard();
      options.onClose?.();
    },
  });

  const banner = el('div', { class: 'ew-tour-banner' });
  const tabsBar = el('div', { class: 'ew-tabs', role: 'tablist', ariaLabel: 'Seções do torneio' });
  const content = el('div', { class: 'ew-tour-stage' });
  modal.body.append(banner, tabsBar, content);
  modal.footer.append(button('Fechar', () => modal.close(), { class: 'ew-btn--primary ew-btn--small' }));

  const updateBanner = () => {
    const st = getTournamentStatus();
    clearNode(banner);
    banner.className = `ew-tour-banner ${st.active ? 'is-live' : 'is-practice'}`;
    if (st.active) {
      banner.append(
        el(
          'div',
          { class: 'ew-tour-banner-main' },
          el('span', { class: 'ew-tour-pill ew-tour-pill--live', text: '🏆 TORNEIO OFICIAL AO VIVO' }),
          el('strong', { text: st.title }),
          el('span', { class: 'ew-tour-schedule', text: `${st.scheduleText} · Próximo: ${st.nextWindowLabel}` }),
        ),
        el(
          'div',
          { class: 'ew-tour-clock' },
          el('small', { text: 'Encerra em' }),
          el('strong', { text: formatCountdown(st.remainingSec) }),
        ),
      );
    } else {
      banner.append(
        el(
          'div',
          { class: 'ew-tour-banner-main' },
          el('span', { class: 'ew-tour-pill ew-tour-pill--practice', text: '⏱ MODO TREINO LIVRE' }),
          el('strong', { text: `Próxima disputa oficial: ${st.nextWindowLabel}` }),
          el('span', {
            class: 'ew-tour-schedule',
            text: 'Programação oficial: 12h–14h e 19h–21h (BRT) · Partidas fora do horário também registram no placar de treino.',
          }),
        ),
        el(
          'div',
          { class: 'ew-tour-clock' },
          el('small', { text: 'Começa em' }),
          el('strong', { text: formatCountdown(st.startsInSec) }),
        ),
      );
    }
  };

  const nextStructureQuestion = () => {
    const pick = shuffled(MT_STRUCTURE_GUIDES);
    const current = pick[0]!;
    const distractors = pick.slice(1, 4);
    return { current, choices: shuffled([current, ...distractors]) };
  };

  const nextMaintQuestion = () => {
    const pick = shuffled(POLE_DEFECTS);
    return pick[0]!;
  };

  const finishPlay = (notify = true) => {
    if (!activePlay) return;
    const play = activePlay;
    const elapsedMs = Math.max(1000, Date.now() - play.startedAt);
    const st = getTournamentStatus();
    activePlay = null;
    multiplayer.submitTournamentScore({
      windowKey: st.windowKey,
      gameId: play.kind,
      score: play.score,
      timeMs: elapsedMs,
      official: st.active,
      nickname: myNick,
    });
    if (notify) {
      audio.play('levelup');
      toast(
        `Fim de partida em ${gameTitle(play.kind)}: ${play.score} pts (${play.hits} acertos)!`,
        'success',
        4500,
      );
    }
    tab = 'ranking';
    rankFilter = play.kind;
    render();
  };

  const startStructuresGame = () => {
    const q = nextStructureQuestion();
    const now = Date.now();
    activePlay = {
      kind: 'estruturas',
      startedAt: now,
      endsAt: now + 60_000,
      score: 0,
      streak: 0,
      hits: 0,
      rounds: 0,
      current: q.current,
      choices: q.choices,
      feedback: 'Identifique o código da estrutura exibida na prancha técnica.',
    };
    render();
  };

  const startMaintenanceGame = () => {
    const now = Date.now();
    activePlay = {
      kind: 'manutencao',
      startedAt: now,
      endsAt: now + 60_000,
      score: 0,
      streak: 0,
      hits: 0,
      rounds: 0,
      defect: nextMaintQuestion(),
      feedback: 'Selecione o material correto para corrigir a ocorrência abaixo.',
    };
    render();
  };

  const renderTabs = () => {
    clearNode(tabsBar);
    const defs: { id: 'arena' | 'ranking'; label: string }[] = [
      { id: 'arena', label: '🎮 Arena & Minigames' },
      { id: 'ranking', label: '🏆 Ranking Ao Vivo' },
    ];
    for (const d of defs) {
      const b = el('button', {
        class: 'ew-tab',
        type: 'button',
        role: 'tab',
        text: d.label,
        dataset: { tourTab: d.id },
      });
      b.setAttribute('aria-selected', String(tab === d.id));
      b.addEventListener('click', () => {
        if (activePlay) activePlay = null;
        tab = d.id;
        if (tab === 'ranking') multiplayer.requestTournamentBoard(getTournamentStatus().windowKey);
        render();
      });
      tabsBar.append(b);
    }
  };

  const renderArena = () => {
    if (activePlay?.kind === 'estruturas') {
      const p = activePlay;
      const leftSec = Math.max(0, Math.ceil((p.endsAt - Date.now()) / 1000));
      const mult = Math.min(2.5, 1 + p.streak * 0.25);
      const wrap = el('div', { class: 'ew-tour-play' });
      wrap.append(
        el(
          'div',
          { class: 'ew-tour-hudrow' },
          el('span', { class: 'ew-tour-stat', dataset: { tourScore: '1' }, text: `Pontos: ${p.score}` }),
          el('span', { class: 'ew-tour-stat', text: `Combo: x${mult.toFixed(2)}` }),
          el('span', { class: 'ew-tour-stat ew-tour-timer', dataset: { tourLeft: '1' }, text: `Tempo: ${leftSec}s` }),
          button('Encerrar & Salvar', () => finishPlay(true), {
            class: 'ew-btn--primary ew-btn--small',
            dataset: { tourFinish: '1' },
          }),
        ),
        el('div', { class: 'ew-tour-feedback', text: p.feedback }),
        el(
          'div',
          { class: 'ew-tour-stage-grid' },
          el('div', { class: 'ew-codex-blueprint' }, renderStructureBlueprintSvg(p.current)),
          (() => {
            const box = el('div', { class: 'ew-tour-choices' });
            box.append(el('h4', { text: 'Qual é esta estrutura MT/BT?' }));
            for (const opt of p.choices) {
              const btn = el('button', {
                class: 'ew-choice ew-tour-choice',
                type: 'button',
                dataset: { tourChoice: opt.code },
              });
              btn.append(el('strong', { text: opt.code }), el('span', { text: opt.role }));
              btn.addEventListener('click', () => {
                if (!activePlay || activePlay.kind !== 'estruturas') return;
                activePlay.rounds++;
                if (opt.code === p.current.code) {
                  activePlay.streak++;
                  activePlay.hits++;
                  const gained = Math.round(120 * Math.min(2.5, 1 + (activePlay.streak - 1) * 0.25));
                  activePlay.score += gained;
                  activePlay.feedback = `✓ Correto! ${opt.code} (+${gained} pts)`;
                  audio.play('success');
                } else {
                  activePlay.streak = 0;
                  activePlay.feedback = `✗ Era ${p.current.code} (${p.current.shortTitle})`;
                  audio.play('error');
                }
                const next = nextStructureQuestion();
                activePlay.current = next.current;
                activePlay.choices = next.choices;
                render();
              });
              box.append(btn);
            }
            return box;
          })(),
        ),
      );
      content.append(wrap);
      return;
    }

    if (activePlay?.kind === 'manutencao') {
      const p = activePlay;
      const leftSec = Math.max(0, Math.ceil((p.endsAt - Date.now()) / 1000));
      const wrap = el('div', { class: 'ew-tour-play' });
      wrap.append(
        el(
          'div',
          { class: 'ew-tour-hudrow' },
          el('span', { class: 'ew-tour-stat', dataset: { tourScore: '1' }, text: `Pontos: ${p.score}` }),
          el('span', { class: 'ew-tour-stat', text: `Reparos: ${p.hits}` }),
          el('span', { class: 'ew-tour-stat ew-tour-timer', dataset: { tourLeft: '1' }, text: `Tempo: ${leftSec}s` }),
          button('Encerrar & Salvar', () => finishPlay(true), {
            class: 'ew-btn--primary ew-btn--small',
            dataset: { tourFinish: '1' },
          }),
        ),
        el('div', { class: 'ew-tour-feedback', text: p.feedback }),
        el(
          'div',
          { class: 'ew-pole-defect-banner' },
          el('strong', { text: `${p.defect.severity} · ${p.defect.title}` }),
          el('p', { text: p.defect.symptom }),
        ),
      );

      const matGrid = el('div', { class: 'ew-tour-mat-choices' });
      for (const matId of p.defect.materialChoices) {
        const mat = findMaterialGuide(matId);
        if (!mat) continue;
        const btn = el('button', {
          class: 'ew-pole-mat-btn',
          type: 'button',
          dataset: { tourMat: matId },
        });
        btn.append(
          renderMaterialSvg(mat.drawingKind, 'thumb'),
          el('div', { class: 'ew-pole-mat-meta' }, el('strong', { text: mat.shortName }), el('span', { text: mat.code })),
        );
        btn.addEventListener('click', () => {
          if (!activePlay || activePlay.kind !== 'manutencao') return;
          activePlay.rounds++;
          if (matId === p.defect.requiredMaterialId) {
            activePlay.streak++;
            activePlay.hits++;
            const gained = 150 + activePlay.streak * 25;
            activePlay.score += gained;
            activePlay.feedback = `✓ Reparo certo com ${mat.shortName}! (+${gained} pts)`;
            audio.play('success');
          } else {
            activePlay.streak = 0;
            activePlay.endsAt = Math.max(Date.now() + 1000, activePlay.endsAt - 3000);
            activePlay.feedback = `✗ Material errado (-3s): o correto era ${findMaterialGuide(p.defect.requiredMaterialId)?.shortName ?? p.defect.requiredMaterialId}`;
            audio.play('error');
          }
          activePlay.defect = nextMaintQuestion();
          render();
        });
        matGrid.append(btn);
      }
      wrap.append(matGrid);
      content.append(wrap);
      return;
    }

    const st = getTournamentStatus();
    const grid = el('div', { class: 'ew-tour-cards' });
    for (const g of TOURNAMENT_GAMES) {
      const card = el('article', { class: 'ew-tour-card' });
      card.append(
        el(
          'div',
          { class: 'ew-tour-card-top' },
          el('span', { class: 'ew-tour-icon', text: g.icon }),
          el('span', { class: 'ew-pill', text: `${g.durationSec}s · ${g.modeLabel}` }),
        ),
        el('h3', { text: g.name }),
        el('p', { text: g.shortDesc }),
        button(
          g.id === 'corrida' ? 'Iniciar Rally no Mapa' : `Jogar (${st.active ? 'Oficial' : 'Treino'})`,
          () => {
            if (g.id === 'estruturas') startStructuresGame();
            else if (g.id === 'manutencao') startMaintenanceGame();
            else {
              modal.close();
              gameEvents.emit('tournament:start-race', { official: st.active, windowKey: st.windowKey });
            }
          },
          { class: 'ew-btn--primary ew-btn--block', dataset: { startGame: g.id } },
        ),
      );
      grid.append(card);
    }
    content.append(grid);
  };

  const renderRanking = () => {
    const st = getTournamentStatus();
    const filterRow = el('div', { class: 'ew-tour-filters' });
    const filters: { id: 'all' | TournamentGameId; label: string }[] = [
      { id: 'all', label: 'Todos' },
      { id: 'estruturas', label: '⚡ Estruturas' },
      { id: 'manutencao', label: '🔧 Manutenção' },
      { id: 'corrida', label: '🚚 Rally da Vila' },
    ];
    for (const f of filters) {
      const btn = el('button', {
        class: 'ew-codex-chip',
        type: 'button',
        text: f.label,
        dataset: { rankFilter: f.id },
      });
      btn.setAttribute('aria-pressed', String(rankFilter === f.id));
      btn.addEventListener('click', () => {
        rankFilter = f.id;
        render();
      });
      filterRow.append(btn);
    }

    const entries = multiplayer
      .getTournamentEntries(st.windowKey)
      .filter((e) => rankFilter === 'all' || e.gameId === rankFilter);

    const wrap = el('div', { class: 'ew-tour-ranking' }, filterRow);
    if (!entries.length) {
      wrap.append(
        el('div', {
          class: 'ew-empty',
          text: 'Nenhuma pontuação registrada nesta janela ainda. Dispute um minigame na aba Arena para abrir o pódio!',
        }),
      );
    } else {
      const table = el('div', { class: 'ew-tour-board' });
      entries.slice(0, 20).forEach((entry, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
        const sec = (entry.timeMs / 1000).toFixed(1);
        table.append(
          el(
            'div',
            { class: `ew-tour-row ${idx < 3 ? 'is-podium' : ''}` },
            el('span', { class: 'ew-tour-pos', text: medal }),
            el('strong', { class: 'ew-tour-nick', text: entry.nickname }),
            el('span', { class: 'ew-tour-gname', text: gameTitle(entry.gameId) }),
            el('span', { class: `ew-pill ${entry.official ? 'ew-pill--ok' : 'ew-pill--warn'}`, text: entry.official ? 'OFICIAL' : 'TREINO' }),
            el('span', { class: 'ew-tour-pts', text: `${entry.score} pts · ${sec}s` }),
          ),
        );
      });
      wrap.append(table);
    }
    content.append(wrap);
  };

  const render = () => {
    if (destroyed) return;
    updateBanner();
    renderTabs();
    clearNode(content);
    if (tab === 'arena') renderArena();
    else renderRanking();
  };

  const offBoard = multiplayer.onTournamentBoard(() => {
    if (tab === 'ranking' && !activePlay) render();
  });

  tickTimer = window.setInterval(() => {
    if (destroyed) return;
    updateBanner();
    if (activePlay) {
      const leftEl = content.querySelector<HTMLElement>('[data-tour-left="1"]');
      const leftSec = Math.max(0, Math.ceil((activePlay.endsAt - Date.now()) / 1000));
      if (leftEl) leftEl.textContent = `Tempo: ${leftSec}s`;
      if (Date.now() >= activePlay.endsAt) finishPlay(true);
    }
  }, 300);

  multiplayer.requestTournamentBoard(getTournamentStatus().windowKey);
  render();
  return modal;
}
