import { STRUCTURES, type StructureModel } from '@energia/knowledge';
import type { RegionId } from '@energia/shared';
import { sectorInfo } from '@energia/shared';
import { gameEvents } from '../../core/events';
import { USE_CF_MULTIPLAYER, USE_P2P_MULTIPLAYER } from '../../core/config';
import { gameApi } from '../../core/gameApi';
import { installPlatformSync } from '../../core/platform';
import { session } from '../../core/session';
import { vitals } from '../../core/vitals';
import { audio } from '../../audio/AudioService';
import { api } from '../../net/api';
import { multiplayer } from '../../net/multiplayer';
import { mountAudioToggle } from './audioToggle';
import { openLoginModal, openRegisterModal } from './authModals';
import { openCharacterModal } from './character';
import { Modal, button, el, hasOpenModal, toast } from './dom';
import { mountHud, type HudHandle } from './hud';
import { renderTitleMenu } from './menu';
import { missionRunner } from './missionRunner';
import { openChat, initChatLog } from './panels/chat';
import { openClinicBelModal } from './panels/clinic';
import { openHelp } from './panels/help';
import { openLibrary } from './panels/library';
import { openMissionsPanel } from './panels/missions';
import { openPoleMaintenanceModal } from './panels/poleMaintenance';
import { openProfile } from './panels/profile';
import { openShop } from './panels/shop';
import { openSnacksModal } from './panels/snacks';
import { openStructureById } from './panels/structure';
import { openTournamentsModal } from './panels/tournaments';
import { shellState } from './state';
import { ensureShellStyles } from './styles';

/**
 * Montagem da interface do jogo. Liga menu de título, HUD, painéis, chat e missões
 * aos eventos do mundo (`gameEvents`) e à fachada `gameApi`. Nenhum arquivo de cena
 * é alterado: a integração usa apenas os pontos de extensão oficiais.
 */

let mounted = false;
let hud: HudHandle | null = null;
let structures: StructureModel[] = STRUCTURES;
let region: RegionId = 'vila';
let lastScene: 'boot' | 'title' | 'world' | 'interior' = 'boot';
let missionBootstrapped = false;
let regionSinceConnect: RegionId | null = null;

function root(): HTMLElement {
  return document.getElementById('ui-root') ?? document.body;
}

function refreshTitleMenu() {
  const slot = document.querySelector<HTMLElement>('[data-slot="menu"]');
  if (!slot) return;
  const profile = shellState.profile;
  const sector = profile?.sector ? sectorInfo(profile.sector) : null;
  renderTitleMenu(slot, {
    login: openLogin,
    register: openRegister,
    play: () => void enterWorld(),
    character: () => {
      if (!shellState.authenticated) return openLogin();
      openCharacterModal(root(), {
        firstTime: !sector,
        onDone: (updated) => {
          refreshTitleMenu();
          if (!sector) {
            // Primeira criação: o jogador cai direto na vila com a missão do setor.
            gameApi.startWorld({
              region: sectorInfo(updated.sector ?? 'ELETRICISTA').startingRegion,
              spawn: 'default',
              appearance: updated.appearance,
              nickname: updated.nickname || shellState.me?.user.nickname,
              autoDialogue: false,
            });
          }
        },
      });
    },
    logout: () => {
      if (!window.confirm('Sair da conta? Seu progresso fica salvo no servidor.')) return;
      shellState.logout();
      missionRunner.reset();
      if (gameApi.getWorld()) gameApi.showTitle();
      refreshTitleMenu();
    },
    help: () => openHelp(root()),
    credits: () => openHelp(root()),
    sandbox: () => gameApi.startWorld({ region: session.region }),
  });
}

function openLogin() {
  openLoginModal(root(), {
    onSuccess: () => {
      refreshTitleMenu();
      if (!shellState.profile?.sector) {
        openCharacterModal(root(), {
          firstTime: true,
          onDone: () => void enterWorld(),
        });
      }
    },
    onRegister: openRegister,
  });
}

function openRegister() {
  openRegisterModal(root(), {
    onSuccess: () => {
      refreshTitleMenu();
      openCharacterModal(root(), {
        firstTime: true,
        onDone: () => void enterWorld(),
      });
    },
    onLogin: openLogin,
  });
}

async function enterWorld(): Promise<void> {
  const me = shellState.me;
  if (!me) return openLogin();
  const profile = me.profile;
  if (!profile.sector) {
    openCharacterModal(root(), { firstTime: true, onDone: () => void enterWorld() });
    return;
  }
  const sector = sectorInfo(profile.sector);
  missionBootstrapped = false;
  regionSinceConnect = null;
  gameApi.startWorld({
    region: sector.startingRegion,
    spawn: 'default',
    appearance: profile.appearance,
    nickname: profile.nickname || me.user.nickname,
    autoDialogue: false,
  });
}

function destroyHud() {
  hud?.destroy();
  hud = null;
}

function connectMultiplayer(target: RegionId, spawn: string) {
  const staticRoomMode = USE_CF_MULTIPLAYER || USE_P2P_MULTIPLAYER;
  if (!staticRoomMode && (!shellState.authenticated || !api.token)) return;
  if (!staticRoomMode && regionSinceConnect === target && multiplayer.active) return;
  regionSinceConnect = target;
  const profile = shellState.profile;
  const worldPlayer = gameApi.getWorld()?.player();
  void multiplayer.connect({
    token: api.token ?? (USE_CF_MULTIPLAYER ? 'cloudflare' : 'p2p'),
    region: target,
    spawn,
    appearance: profile?.appearance ?? session.appearance,
    nickname: profile?.nickname || shellState.me?.user.nickname || session.nickname,
    userId: shellState.me?.user.id,
    x: worldPlayer?.x,
    y: worldPlayer?.y,
  });
}

function missionCard(): void {
  if (!hud) return;
  const node = missionRunner.currentNode();
  const mission = missionRunner.currentMission;
  if (!missionRunner.active || !node || !mission) {
    hud.setMission(null);
    return;
  }
  if (node.type === 'dialogo') {
    hud.setMission({
      title: mission.name,
      text: `${node.speaker}: ${node.text.length > 160 ? `${node.text.slice(0, 157)}…` : node.text}`,
      hint: 'Abra as missões para continuar a conversa.',
      actionLabel: 'Continuar',
      onAction: () => openMissionsPanel(root(), { onClose: missionCard }),
    });
  } else if (node.type === 'objetivo') {
    hud.setMission({
      title: mission.name,
      text: node.text,
      hint: node.hint ?? `Ação: ${node.action.kind} · ${node.action.target}`,
      actionLabel: 'Abrir missão',
      onAction: () => openMissionsPanel(root(), { onClose: missionCard }),
    });
  } else if (node.type === 'decisao') {
    hud.setMission({
      title: mission.name,
      text: node.prompt,
      hint: 'Você precisa escolher uma resposta.',
      actionLabel: 'Responder',
      onAction: () => openMissionsPanel(root(), { onClose: missionCard }),
    });
  } else {
    hud.setMission({
      title: mission.name,
      text: 'text' in node ? node.text : 'prompt' in node ? node.prompt : '',
      actionLabel: 'Ver resultado',
      onAction: () => openMissionsPanel(root(), { onClose: missionCard }),
    });
  }
}

function bootstrapMission() {
  if (!shellState.authenticated || missionBootstrapped) return;
  missionBootstrapped = true;
  const sector = shellState.profile?.sector;
  void (async () => {
    const resumed = await missionRunner.resumeActive();
    if (resumed) {
      toast('Missão retomada de onde você parou.', 'info');
    } else if (sector) {
      await missionRunner.autoStartForSector(sector);
    }
    missionCard();
  })();
}

function infoModal(title: string, text: string, docId?: string) {
  const modal = new Modal(root(), {
    title,
    eyebrow: 'Informação do mundo',
    subtitle: 'Conteúdo demonstrativo.',
  });
  modal.body.append(el('p', { text }));
  if (docId) {
    modal.body.append(
      button('📚 Abrir documento na Biblioteca', () => {
        modal.close();
        openLibrary(root(), { initialDocId: docId });
      }, { class: 'ew-btn--primary ew-btn--small' }),
    );
  }
  modal.footer.append(button('Fechar', () => modal.close(), { class: 'ew-btn--ghost' }));
}

function openStructure(structureId: string, label: string) {
  void (async () => {
    let models = structures;
    if (shellState.authenticated) {
      try {
        const remote = await api.structures();
        if (remote.length) {
          structures = remote;
          models = remote;
        }
      } catch {
        /* usa o catálogo local */
      }
    }
    missionRunner.tryWorldAction('inspect', [structureId, label]);
    openStructureById(root(), structureId, models, label, {
      onDoc: (docId) => openLibrary(root(), { initialDocId: docId }),
    });
  })();
}

function openPanel(fn: () => void) {
  if (hasOpenModal()) return;
  fn();
}

function mountWorldUi() {
  if (hud) return;
  hud = mountHud(root(), {
    missions: () => openPanel(() => openMissionsPanel(root(), { onClose: missionCard })),
    tournaments: () => openPanel(() => openTournamentsModal(root())),
    library: () => openPanel(() => openLibrary(root(), { onDocRead: (docId, title) => missionRunner.tryWorldAction('read', [docId, title]) })),
    shop: () => openPanel(() => openShop(root())),
    character: () => openPanel(() => openCharacterModal(root(), {
      onDone: (updated) => {
        gameApi.getWorld()?.applyAppearance(updated.appearance);
        multiplayer.sendAppearance(updated.appearance);
      },
    })),
    snacks: () => openPanel(() => openSnacksModal(root())),
    help: () => openPanel(() => openHelp(root())),
    chat: () => openPanel(() => openChat(root(), { onRetry: () => connectMultiplayer(region, session.spawn) })),
    logout: () => {
      if (!window.confirm('Sair da conta? Seu progresso fica salvo no servidor.')) return;
      shellState.logout();
      missionRunner.reset();
      gameApi.showTitle();
    },
    structure: (id, label) => openPanel(() => openStructure(id, label)),
  });
  missionCard();
  bootstrapMission();
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function onKeyDown(ev: KeyboardEvent) {
  if (hasOpenModal()) return;
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (isTypingTarget(ev.target)) return;
  if (lastScene !== 'world' && lastScene !== 'interior') return;

  const k = ev.key.toLowerCase();
  if (ev.code === 'Space' || k === ' ') {
    ev.preventDefault();
    openChat(root(), { onRetry: () => connectMultiplayer(region, session.spawn) });
    return;
  }
  if (k === 'm') {
    ev.preventDefault();
    openMissionsPanel(root(), { onClose: missionCard });
  } else if (k === 't') {
    ev.preventDefault();
    openTournamentsModal(root());
  } else if (k === 'l') {
    ev.preventDefault();
    openLibrary(root(), { onDocRead: (docId, title) => missionRunner.tryWorldAction('read', [docId, title]) });
  } else if (k === 'b') {
    ev.preventDefault();
    openShop(root());
  } else if (k === 'p') {
    ev.preventDefault();
    openProfile(root());
  } else if (k === 'k') {
    ev.preventDefault();
    openSnacksModal(root());
  } else if (k === '?' || k === '/') {
    ev.preventDefault();
    openHelp(root());
  }
}

export function mountGameShell() {
  if (mounted) return;
  mounted = true;
  ensureShellStyles();
  mountAudioToggle(root());
  installPlatformSync();
  initChatLog();

  shellState.subscribe(() => {
    if (lastScene === 'title') refreshTitleMenu();
  });

  gameEvents.on('game:ready', ({ mode }) => {
    if (mode === 'title') {
      destroyHud();
      refreshTitleMenu();
    } else {
      mountWorldUi();
    }
  });

  gameEvents.on('scene:changed', ({ scene }) => {
    lastScene = scene;
    if (scene === 'title' || scene === 'boot') destroyHud();
  });

  gameEvents.on('region:changed', ({ region: r, spawn }) => {
    region = r;
    session.region = r;
    session.spawn = spawn;
    if (USE_CF_MULTIPLAYER || USE_P2P_MULTIPLAYER || shellState.authenticated) connectMultiplayer(r, spawn);
  });

  gameEvents.on('player:moved', (p) => {
    if (lastScene !== 'world') return;
    multiplayer.sendMove(p.x, p.y, p.dir, p.moving, p.vehicle ?? null);
  });

  gameEvents.on('target:changed', ({ target }) => {
    hud?.setContext(target);
  });

  gameEvents.on('inspect:structure', ({ structureId, label }) => {
    openStructure(structureId, label);
  });

  gameEvents.on('inspect:pole', (poleInfo) => {
    missionRunner.tryWorldAction('inspect', [poleInfo.poleCode, poleInfo.structureCode, poleInfo.label]);
    openPanel(() => openPoleMaintenanceModal(root(), poleInfo));
  });

  gameEvents.on('interact:npc', ({ npcId, name }) => {
    if (npcId === 'bel') {
      openPanel(() => openClinicBelModal(root()));
      return;
    }
    if (lastScene === 'world') {
      missionRunner.tryWorldAction('talk', [npcId, name]);
    }
  });

  gameEvents.on('poi:enter', ({ name, label }) => {
    missionRunner.tryWorldAction('visit', [name, label]);
  });

  gameEvents.on('interact:object', ({ name, action, label, kind, props }) => {
    if (kind === 'building') {
      missionRunner.tryWorldAction('visit', [name, label]);
      return;
    }
    const done =
      missionRunner.tryWorldAction('interact', [name, label, action]) ||
      (action === 'info' || action === 'projeto' || action === 'diagrama' || action === 'painel'
        ? missionRunner.tryWorldAction('inspect', [name, label, action])
        : false);
    if (done) return;

    if (action === 'missoes') {
      openPanel(() => openMissionsPanel(root(), { onClose: missionCard }));
    } else if (action === 'torneio') {
      openPanel(() => openTournamentsModal(root()));
    } else if (action === 'biblioteca') {
      openPanel(() => openLibrary(root(), { onDocRead: (docId, title) => missionRunner.tryWorldAction('read', [docId, title]) }));
    } else if (action === 'conferencia') {
      openPanel(() => openLibrary(root(), { initialCategory: 'materiais' }));
    } else if (action === 'consulta_bel' || action === 'primeiros_socorros' || action === 'descansar' || action === 'checkup') {
      openPanel(() => openClinicBelModal(root()));
    } else if (action === 'hidratar') {
      vitals.eatFree('agua');
      audio.play('eat');
      toast('Hidratação feita! (+15 Alimentação · +5 Vida)', 'success');
    } else if (action === 'refeitorio') {
      openPanel(() => openSnacksModal(root(), { mode: 'cafeteria' }));
    } else if (action === 'info' || action === 'projeto' || action === 'diagrama' || action === 'painel' || action === 'veiculo_info') {
      const text = typeof props.info === 'string' ? props.info : `${label}: conteúdo demonstrativo.`;
      const doc = typeof props.doc === 'string' ? props.doc : undefined;
      openPanel(() => infoModal(label, text, doc));
    }
  });

  gameEvents.on('vitals:fainted', () => {
    toast('Energia esgotada! Você foi levado ao Consultório Médico da Dra. Bel.', 'warn', 5000);
  });

  gameEvents.on('vehicle:enter', ({ vehicleId }) => toast(`Veículo em uso: ${vehicleId.replace(/_/g, ' ')}`, 'info'));
  gameEvents.on('vehicle:exit', () => toast('Você saiu do veículo.', 'info'));
  gameEvents.on('tournament:open', ({ tab }) => openPanel(() => openTournamentsModal(root(), { initialTab: tab })));
  gameEvents.on('tournament:race-finished', ({ elapsedMs, score, official, windowKey, aborted }) => {
    if (aborted) {
      toast('Rally cancelado.', 'warn');
      return;
    }
    const nickname =
      shellState.profile?.nickname ||
      shellState.me?.user.nickname ||
      session.nickname ||
      'Visitante';
    multiplayer.submitTournamentScore({
      windowKey,
      gameId: 'corrida',
      score,
      timeMs: elapsedMs,
      official,
      nickname,
    });
    audio.play('levelup');
    toast(`🏁 Rally concluído em ${(elapsedMs / 1000).toFixed(1)}s · ${score} pts!`, 'success', 4800);
    openPanel(() => openTournamentsModal(root(), { initialTab: 'ranking' }));
  });

  missionRunner.subscribe(() => missionCard());

  document.addEventListener('keydown', onKeyDown);

  // Restaura a sessão salva e atualiza o menu assim que o título aparecer.
  void shellState.restore().then(() => {
    refreshTitleMenu();
    if (shellState.authenticated) {
      void api.structures().then((list) => {
        if (list.length) structures = list;
      }).catch(() => { /* catálogo local */ });
    }
  });
}
