import type { MissionSummary, PlayerMissionNode } from '@energia/contracts';
import { REGIONS } from '@energia/game-core';
import type { MissionRun } from '@energia/missions';
import { sectorInfo } from '@energia/shared';
import { ApiClientError, api } from '../../../net/api';
import { Modal, button, clearNode, el } from '../dom';
import { missionRunner } from '../missionRunner';
import { shellState } from '../state';
import { openLibrary } from './library';

function regionName(id: string): string {
  return REGIONS.find((r) => r.id === id)?.name ?? id;
}

function safetyClass(safety: string): string {
  if (safety === 'segura') return 'ew-feedback';
  if (safety === 'insegura') return 'ew-feedback ew-feedback--bad';
  return 'ew-feedback ew-feedback--neutral';
}

export interface MissionsPanelOptions {
  onClose?: () => void;
}

/**
 * Painel de missões e fases. Lista o catálogo publicado, retoma a execução ativa e
 * conduz os nós (diálogo, objetivo, decisão, fim) sempre via servidor.
 */
export function openMissionsPanel(root: HTMLElement, opts: MissionsPanelOptions = {}): Modal {
  const modal = new Modal(root, {
    title: 'Missões e fases',
    eyebrow: 'Trilha do setor',
    subtitle: 'Cada decisão é registrada no servidor. Segurança vale mais que velocidade.',
    wide: true,
    onClose: opts.onClose,
  });

  let summaries: MissionSummary[] = [];
  let loading = true;
  let error: string | null = null;
  let view: 'list' | 'runner' = missionRunner.currentMission ? 'runner' : 'list';

  const off = missionRunner.subscribe(() => {
    if (view === 'runner') render();
  });

  const recommended = (() => {
    const sector = shellState.profile?.sector;
    if (!sector) return new Set<string>();
    const info = sectorInfo(sector);
    return new Set([info.startMission, ...info.recommendedMissions]);
  })();

  const rank = (m: MissionSummary): number => {
    if (m.completed) return 2;
    if (recommended.has(m.id)) return 0;
    if (m.available) return 1;
    return 3;
  };

  const load = async () => {
    loading = true;
    error = null;
    render();
    if (!shellState.authenticated) {
      loading = false;
      error = 'Entre com sua conta para ver as missões.';
      render();
      return;
    }
    try {
      summaries = (await api.missions()).sort((a, b) => rank(a) - rank(b) || a.difficulty - b.difficulty);
    } catch (e) {
      error = e instanceof ApiClientError ? e.message : 'Não foi possível carregar as missões.';
    } finally {
      loading = false;
      render();
    }
  };

  const renderList = () => {
    const wrap = el('div', { class: 'ew-form' });
    if (loading) {
      wrap.append(el('p', { class: 'ew-empty', text: 'Carregando missões…' }));
    } else if (error) {
      wrap.append(el('p', { class: 'ew-form-error', text: error }));
      wrap.append(button('Tentar de novo', () => void load(), { class: 'ew-btn--small' }));
    } else if (!summaries.length) {
      wrap.append(el('p', { class: 'ew-empty', text: 'Nenhuma missão publicada para este setor ainda.' }));
    } else {
      const list = el('div', { class: 'ew-mission-list' });
      for (const m of summaries) {
        const item = el('div', { class: 'ew-mission-item' });
        const info = el('div', {});
        const title = el('h4', { text: `${recommended.has(m.id) ? '★ ' : ''}${m.name}` });
        const meta = el('p', {
          text: `${regionName(m.region)} · ${m.categoryLabel} · dificuldade ${m.difficulty}/5 · +${m.xp} XP`,
        });
        info.append(title, meta, el('p', { class: 'ew-small ew-muted', text: m.description }));
        const pills = el('div', { class: 'ew-doc-tags' });
        if (m.completed) pills.append(el('span', { class: 'ew-pill ew-pill--ok', text: 'Concluída' }));
        else if (m.available) pills.append(el('span', { class: 'ew-pill', text: 'Disponível' }));
        else pills.append(el('span', { class: 'ew-pill ew-pill--off', text: 'Bloqueada' }));
        if (m.coop) pills.append(el('span', { class: 'ew-pill ew-pill--warn', text: `Coop ${m.coop.minPlayers}+` }));
        if (m.demo) pills.append(el('span', { class: 'ew-pill ew-pill--warn', text: 'DEMO' }));
        info.append(pills);
        if (m.missing.length) info.append(el('p', { class: 'ew-small ew-muted', text: `Pendências: ${m.missing.join('; ')}` }));

        let action: HTMLButtonElement;
        const isCurrent = missionRunner.currentSummary?.id === m.id && missionRunner.active;
        if (isCurrent) {
          action = button('Continuar', () => {
            view = 'runner';
            render();
          }, { class: 'ew-btn--primary ew-btn--small' });
        } else if (!m.available) {
          action = button('Indisponível', () => undefined, { class: 'ew-btn--small', disabled: true });
        } else {
          action = button(m.completed ? 'Rejogar' : 'Iniciar', async () => {
            action.disabled = true;
            const ok = await missionRunner.start(m.id, m);
            if (ok) {
              view = 'runner';
              render();
            } else {
              action.disabled = false;
            }
          }, { class: m.completed ? 'ew-btn--small' : 'ew-btn--primary ew-btn--small' });
        }
        item.append(info, action);
        list.append(item);
      }
      wrap.append(list);
    }
    clearNode(modal.body);
    modal.body.append(wrap);
  };

  const renderNode = (node: PlayerMissionNode, run: MissionRun) => {
    const wrap = el('div', { class: 'ew-mission-stage' });
    if (node.type === 'dialogo') {
      const d = el('div', { class: 'ew-dialogue' });
      d.append(el('span', { class: 'who', text: node.speaker }), document.createTextNode(node.text));
      wrap.append(d);
      const next = button('Continuar', () => void missionRunner.continueDialogue(), { class: 'ew-btn--primary' });
      next.disabled = missionRunner.isBusy;
      wrap.append(next);
    } else if (node.type === 'objetivo') {
      const o = el('div', { class: 'ew-objective' });
      o.append(el('h4', { text: 'Objetivo' }), el('p', { text: node.text }));
      if (node.hint) o.append(el('p', { class: 'ew-small ew-muted', text: node.hint }));
      o.append(el('p', { class: 'ew-small ew-muted', text: `Ação esperada: ${node.action.kind} · ${node.action.target}` }));
      wrap.append(o);
      const done = button('Já realizei esta ação', () => void missionRunner.reportAction(node.action.kind, node.action.target), {
        class: 'ew-btn--primary',
      });
      done.disabled = missionRunner.isBusy;
      wrap.append(done);
    } else if (node.type === 'decisao') {
      const prompt = el('div', { class: 'ew-dialogue' });
      if (node.speaker) prompt.append(el('span', { class: 'who', text: node.speaker }));
      prompt.append(document.createTextNode(node.prompt));
      wrap.append(prompt);
      const choices = el('div', { class: 'ew-choice-list' });
      for (const c of node.choices) {
        const b = el('button', { class: 'ew-choice', type: 'button', text: c.text });
        const locked = (c.requiresClue && !(run.clues ?? []).includes(c.requiresClue)) || (c.requiresFlag && !(run.flags ?? []).includes(c.requiresFlag));
        b.disabled = missionRunner.isBusy || Boolean(locked);
        b.addEventListener('click', () => void missionRunner.choose(c.id));
        choices.append(b);
        if (locked) choices.append(el('p', { class: 'ew-small ew-muted', text: 'Esta opção será liberada após encontrar uma pista ou cumprir uma condição da missão.' }));
      }
      wrap.append(choices);
    } else if (node.type === 'checklist') {
      const done = new Set(run.checklist?.[node.id] ?? []);
      const required = node.required ?? node.items.length;
      const objective = el('div', { class: 'ew-objective' });
      objective.append(el('h4', { text: node.text }), el('p', { class: 'ew-small ew-muted', text: `Itens concluídos: ${done.size}/${node.items.length} · necessário: ${required}` }));
      if (node.hint) objective.append(el('p', { class: 'ew-small ew-muted', text: node.hint }));
      const items = el('div', { class: 'ew-checklist' });
      for (const item of node.items) {
        const row = el('div', { class: 'ew-checklist-item' });
        row.append(el('span', { text: `${done.has(item.id) ? '✓' : '○'} ${item.text}` }));
        if (done.has(item.id)) row.append(el('span', { class: 'ew-pill ew-pill--ok', text: 'Concluído' }));
        else {
          const action = button(`Registrar: ${item.action.kind} · ${item.action.target}`, () => void missionRunner.reportAction(item.action.kind, item.action.target), { class: 'ew-btn--small' });
          action.disabled = missionRunner.isBusy;
          row.append(action);
        }
        items.append(row);
      }
      objective.append(items);
      const next = button('Concluir checklist', () => void missionRunner.continueChecklist(), { class: 'ew-btn--primary' });
      next.disabled = missionRunner.isBusy || done.size < required;
      objective.append(next);
      wrap.append(objective);
    } else if (node.type === 'quiz') {
      const prompt = el('div', { class: 'ew-dialogue' });
      if (node.speaker) prompt.append(el('span', { class: 'who', text: node.speaker }));
      prompt.append(document.createTextNode(node.prompt));
      wrap.append(prompt);
      const options = el('div', { class: 'ew-choice-list' });
      for (const option of node.options) {
        const answer = el('button', { class: 'ew-choice', type: 'button', text: option.text });
        answer.disabled = missionRunner.isBusy;
        answer.addEventListener('click', () => void missionRunner.choose(option.id));
        options.append(answer);
      }
      wrap.append(options);
    } else if (node.type === 'ramo') {
      wrap.append(el('p', { class: 'ew-empty', text: 'Atualizando o próximo passo da missão…' }));
    } else {
      wrap.append(
        el('div', { class: 'ew-dialogue' }, el('span', { class: 'who', text: 'Fim da missão' }), document.createTextNode(node.text)),
      );
    }
    return wrap;
  };

  const renderClues = (): HTMLElement | null => {
    const clues = missionRunner.clues;
    if (!clues.length) return null;
    const box = el('section', { class: 'ew-objective ew-mission-clues' });
    box.append(el('h4', { text: 'Pistas encontradas' }));
    for (const clue of clues) {
      box.append(el('strong', { text: clue.title }), el('p', { text: clue.text }));
    }
    return box;
  };

  const renderRunner = () => {
    const mission = missionRunner.currentMission;
    const run = missionRunner.currentRun;
    const finished = missionRunner.lastFinished;
    const wrap = el('div', { class: 'ew-form' });

    if (!mission || !run) {
      view = 'list';
      renderList();
      return;
    }

    const head = el('div', { class: 'ew-coins-bar' });
    head.append(
      el('span', { text: mission.name }),
      el('strong', { text: `${run.score}/${run.maxScore} pts` }),
    );
    wrap.append(head);

    if (finished) {
      const out = finished.outcome;
      const f = el('div', { class: safetyClass(out.outcome === 'INTERROMPIDA' ? 'insegura' : 'segura') });
      f.append(
        el('strong', { text: out.outcome === 'SUCESSO' ? 'Missão concluída!' : out.outcome === 'PARCIAL' ? 'Conclusão parcial.' : 'Simulação interrompida.' }),
        el('p', { text: `XP ganho: +${out.xp} · Acertos: ${out.score}/${out.maxScore}` }),
      );
      for (const line of out.feedback) f.append(el('p', { text: line }));
      if (out.recommendedDocs.length) {
        for (const docId of out.recommendedDocs) {
          f.append(button(`Ler documento recomendado (${docId})`, () => openLibrary(root, { initialDocId: docId }), { class: 'ew-btn--small' }));
        }
      }
      wrap.append(f);
      if (finished.newAchievements.length) {
        wrap.append(el('p', { class: 'ew-form-ok', text: `Novas conquistas: ${finished.newAchievements.join(', ')}` }));
      }
      const row = el('div', { class: 'ew-hud-actions' });
      row.append(
        button('Voltar às missões', () => {
          view = 'list';
          void load();
        }, { class: 'ew-btn--small' }),
        button('Jogar de novo', () => void missionRunner.start(mission.id), { class: 'ew-btn--primary ew-btn--small' }),
      );
      wrap.append(row);
      clearNode(modal.body);
      modal.body.append(wrap);
      return;
    }

    const node = missionRunner.currentNode();
    if (run.status !== 'ATIVA') {
      wrap.append(el('p', { class: 'ew-empty', text: `Execução ${run.status.toLowerCase()}.` }));
    } else if (node) {
      wrap.append(renderNode(node, run));
      const clueBox = renderClues();
      if (clueBox) wrap.append(clueBox);
    } else {
      wrap.append(el('p', { class: 'ew-empty', text: 'Nó da missão não encontrado.' }));
    }

    const feedback = missionRunner.lastFeedback;
    if (feedback) {
      const box = el('div', { class: safetyClass(feedback.safety) });
      box.append(el('strong', { text: feedback.safety === 'insegura' ? 'Atenção' : feedback.safety === 'segura' ? 'Correto' : 'Observação' }), el('p', { text: feedback.text }));
      if (feedback.reference) {
        box.append(button('Estudar o documento', () => openLibrary(root, { initialDocId: feedback.reference }), { class: 'ew-btn--small' }));
      }
      wrap.append(box);
    }

    const foot = el('div', { class: 'ew-hud-actions' });
    if (!missionRunner.active) {
      foot.append(button('Voltar às missões', () => {
        view = 'list';
        void load();
      }, { class: 'ew-btn--small' }));
    } else {
      foot.append(button('Arquivar missão', () => {
        if (!window.confirm('Arquivar esta missão? Você poderá iniciá-la de novo depois.')) return;
        void missionRunner.abandon().then(() => {
          view = 'list';
          void load();
        });
      }, { class: 'ew-btn--danger ew-btn--small' }));
    }
    wrap.append(foot);

    clearNode(modal.body);
    modal.body.append(wrap);
  };

  const render = () => {
    clearNode(modal.body);
    if (view === 'runner') renderRunner();
    else renderList();
    modal.footer.replaceChildren();
    modal.footer.append(
      button('Fechar', () => modal.close(), { class: 'ew-btn--ghost' }),
    );
  };

  modal.element.addEventListener('DOMNodeRemoved', () => off(), { once: true });
  // onClose do Modal é chamado no fechamento; garantir unsubscribe mesmo se o DOM for removido por outro caminho.
  const originalClose = modal.close.bind(modal);
  modal.close = () => {
    off();
    originalClose();
  };

  if (view === 'runner') render();
  else void load();

  return modal;
}

