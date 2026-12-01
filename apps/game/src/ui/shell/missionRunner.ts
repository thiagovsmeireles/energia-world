import type {
  ClueInfo,
  FinishedRun,
  MissionSummary,
  PlayerMission,
  PlayerMissionNode,
  StepResponse,
} from '@energia/contracts';
import type { MissionRun, WorldActionKind } from '@energia/missions';
import { ACHIEVEMENTS } from '@energia/game-core';
import { sectorInfo, type SectorId } from '@energia/shared';
import { ApiClientError, api } from '../../net/api';
import { toast } from './dom';
import { shellState } from './state';

export interface MissionFeedback {
  text: string;
  safety: string;
  reference?: string;
}

type Listener = () => void;

const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function matches(target: string, identifiers: string[]): boolean {
  const t = normalize(target);
  if (!t) return false;
  return identifiers.some((raw) => {
    const id = normalize(raw);
    if (!id) return false;
    return id === t || (t.length >= 3 && id.includes(t)) || (id.length >= 3 && t.includes(id));
  });
}

function achievementName(id: string): string {
  return ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id;
}

/**
 * Executor de missões no cliente. A missão e o resultado vivem no servidor; este módulo
 * apenas envia intenções (`advance`, `choose`, `action`) e exibe o nó atual.
 */
class MissionRunner {
  private mission: PlayerMission | null = null;
  private summary: MissionSummary | null = null;
  private run: MissionRun | null = null;
  private runId: string | null = null;
  private feedback: MissionFeedback | null = null;
  private finished: FinishedRun | null = null;
  private clueList: ClueInfo[] = [];
  private busy = false;
  private listeners = new Set<Listener>();
  private autoStarted = new Set<string>();

  get currentRun(): MissionRun | null {
    return this.run;
  }

  get currentRunId(): string | null {
    return this.runId;
  }

  get currentMission(): PlayerMission | null {
    return this.mission;
  }

  get currentSummary(): MissionSummary | null {
    return this.summary;
  }

  get lastFeedback(): MissionFeedback | null {
    return this.feedback;
  }

  get lastFinished(): FinishedRun | null {
    return this.finished;
  }

  /** Pistas coletadas na execução atual (texto completo, vindo do servidor). */
  get clues(): ClueInfo[] {
    return this.clueList;
  }

  get isBusy(): boolean {
    return this.busy;
  }

  get active(): boolean {
    return !!this.run && this.run.status === 'ATIVA';
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of [...this.listeners]) {
      try {
        fn();
      } catch {
        /* interface com erro não derruba a missão */
      }
    }
  }

  currentNode(): PlayerMissionNode | null {
    if (!this.mission || !this.run) return null;
    return this.mission.nodes[this.run.nodeId] ?? null;
  }

  reset() {
    this.mission = null;
    this.summary = null;
    this.run = null;
    this.runId = null;
    this.feedback = null;
    this.finished = null;
    this.clueList = [];
    this.busy = false;
    this.emit();
  }

  /** Retoma a execução ativa do jogador (se houver) ao entrar no mundo. */
  async resumeActive(summaries?: MissionSummary[]): Promise<boolean> {
    if (!shellState.authenticated) return false;
    try {
      const { runs } = await api.activeRuns();
      const active = runs.find((r) => r.run.status === 'ATIVA');
      if (!active) return false;
      const list = summaries ?? (await api.missions());
      const summary = list.find((m) => m.id === active.run.missionId) ?? null;
      const mission = await api.mission(active.run.missionId);
      this.run = active.run;
      this.clueList = active.clues ?? [];
      this.runId = active.runId;
      this.mission = mission;
      this.summary = summary;
      this.feedback = null;
      this.finished = null;
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Inicia a missão inicial do setor. Se ela tiver pré-requisitos pendentes, cai para a
   * primeira missão disponível (normalmente "Boas-vindas"), para o jogador nunca ficar sem rumo.
   */
  async autoStartForSector(sector: SectorId): Promise<boolean> {
    if (!shellState.authenticated || this.active) return false;
    const info = sectorInfo(sector);
    const key = `${sector}:${info.startMission}`;
    if (this.autoStarted.has(key)) return false;
    this.autoStarted.add(key);
    try {
      const list = await api.missions();
      const preferred = list.find((m) => m.id === info.startMission);
      let target: MissionSummary | undefined;
      if (preferred && preferred.available && !preferred.completed) target = preferred;
      if (!target) {
        target = list.find((m) => m.id === 'm01-boas-vindas' && m.available && !m.completed);
      }
      if (!target) target = list.find((m) => m.available && !m.completed && m.region === 'vila');
      if (!target) return false;
      await this.start(target.id, target);
      return true;
    } catch {
      return false;
    }
  }

  async start(missionId: string, summary?: MissionSummary): Promise<boolean> {
    if (this.busy || !shellState.authenticated) return false;
    this.busy = true;
    this.emit();
    try {
      const started = await api.startRun(missionId);
      const mission = await api.mission(missionId);
      this.run = started.run;
      this.clueList = started.clues ?? [];
      this.runId = started.runId;
      this.mission = mission;
      this.summary = summary ?? (await api.missions()).find((m) => m.id === missionId) ?? null;
      this.feedback = null;
      this.finished = null;
      toast(`Missão iniciada: ${mission.name}`, 'success');
      this.emit();
      return true;
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Não foi possível iniciar a missão.', 'error');
      return false;
    } finally {
      this.busy = false;
      this.emit();
    }
  }

  /** Avança um nó de diálogo. */
  async continueDialogue(): Promise<void> {
    const node = this.currentNode();
    if (!node || node.type !== 'dialogo' || this.busy) return;
    await this.step({ type: 'advance' });
  }

  /** Conclui uma investigação (checklist com o mínimo atingido). */
  async continueChecklist(): Promise<void> {
    const node = this.currentNode();
    if (!node || node.type !== 'checklist' || this.busy) return;
    await this.step({ type: 'advance' });
  }

  async choose(choiceId: string): Promise<void> {
    if (this.busy) return;
    await this.step({ type: 'choose', choiceId });
  }

  /** Envia uma ação de mundo exata (usada pelo botão de acessibilidade do painel). */
  async reportAction(kind: WorldActionKind, target: string): Promise<void> {
    if (this.busy) return;
    await this.step({ type: 'action', action: { kind, target } });
  }

  /**
   * Tenta casar um acontecimento do mundo com o objetivo atual. O alvo enviado ao servidor
   * é sempre o texto da missão (nunca o rótulo livre do evento), garantindo comparação exata.
   */
  tryWorldAction(kind: WorldActionKind, identifiers: (string | null | undefined)[], label?: string): boolean {
    if (!this.active) return false;
    const node = this.currentNode();
    if (!node) return false;
    const list = [...identifiers, label].filter((x): x is string => typeof x === 'string' && x.length > 0);
    if (node.type === 'checklist') {
      const done = this.run?.checklist?.[node.id] ?? [];
      const item = node.items.find((i) => !done.includes(i.id) && i.action.kind === kind && matches(i.action.target, list));
      if (!item) return false;
      void this.reportAction(kind, item.action.target);
      return true;
    }
    if (node.type !== 'objetivo' || node.action.kind !== kind) return false;
    if (!matches(node.action.target, list)) return false;
    void this.reportAction(kind, node.action.target);
    return true;
  }

  private async step(step: Parameters<typeof api.step>[1]): Promise<void> {
    if (!this.run || !this.runId || this.busy) return;
    this.busy = true;
    this.emit();
    try {
      const res: StepResponse = await api.step(this.runId, step);
      this.run = res.run;
      if (res.clues) this.clueList = res.clues;
      for (const c of res.gained ?? []) toast(`Pista coletada: ${c.title}`, 'info');
      if (res.log) {
        this.feedback = {
          text: res.log.feedback,
          safety: res.log.safety,
        };
      } else {
        this.feedback = null;
      }
      if (res.finished) {
        this.finished = res.finished;
        const before = shellState.progress?.coins ?? 0;
        shellState.setProgress(res.finished.progress);
        const gained = Math.max(0, res.finished.progress.coins - before);
        const outcome = res.finished.outcome.outcome;
        const kind = outcome === 'SUCESSO' ? 'success' : outcome === 'PARCIAL' ? 'warn' : 'error';
        toast(
          `${outcome === 'SUCESSO' ? 'Missão concluída!' : outcome === 'PARCIAL' ? 'Missão parcial.' : 'Simulação interrompida.'} ` +
            `+${res.finished.outcome.xp} XP${gained > 0 ? ` · +${gained} moedas` : ''}`,
          kind,
        );
        for (const id of res.finished.newAchievements) toast(`Conquista: ${achievementName(id)}`, 'success');
      }
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Não foi possível registrar o passo da missão.', 'error');
    } finally {
      this.busy = false;
      this.emit();
    }
  }

  async abandon(): Promise<void> {
    if (!this.run || !this.runId || this.busy) return;
    this.busy = true;
    this.emit();
    try {
      await api.abandonRun(this.runId);
      this.run = null;
      this.runId = null;
      this.mission = null;
      this.summary = null;
      this.feedback = null;
      this.finished = null;
      this.clueList = [];
      toast('Missão arquivada. Você pode iniciá-la de novo quando quiser.', 'info');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Não foi possível arquivar a missão.', 'error');
    } finally {
      this.busy = false;
      this.emit();
    }
  }
}

export const missionRunner = new MissionRunner();
