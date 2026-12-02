export type TournamentGameId = 'estruturas' | 'manutencao' | 'corrida';
export type TournamentWindowId = 'almoco' | 'noite';

export interface TournamentWindowDef {
  id: TournamentWindowId;
  label: string;
  startHour: number;
  endHour: number;
}

export interface TournamentStatus {
  active: boolean;
  windowId: TournamentWindowId | null;
  windowKey: string;
  title: string;
  scheduleText: string;
  remainingSec: number;
  nextWindowId: TournamentWindowId;
  nextWindowLabel: string;
  startsInSec: number;
}

export interface TournamentGameSpec {
  id: TournamentGameId;
  name: string;
  icon: string;
  durationSec: number;
  shortDesc: string;
  modeLabel: 'Quiz Técnico SVG' | 'Manutenção Rápida' | 'Direção no Mapa';
}

export interface RallyCheckpoint {
  index: number;
  label: string;
  tx: number;
  ty: number;
}

export const TOURNAMENT_WINDOWS: readonly TournamentWindowDef[] = [
  { id: 'almoco', label: 'Torneio do Almoço (12h–14h)', startHour: 12, endHour: 14 },
  { id: 'noite', label: 'Torneio da Noite (19h–21h)', startHour: 19, endHour: 21 },
];

export const TOURNAMENT_SCHEDULE_TEXT = 'Todos os dias · 12h–14h e 19h–21h (Horário de Brasília)';

export const TOURNAMENT_GAMES: readonly TournamentGameSpec[] = [
  {
    id: 'estruturas',
    name: 'Relâmpago de Estruturas',
    icon: '⚡',
    durationSec: 60,
    shortDesc: 'Identifique estruturas MT/BT pela prancha técnica exata com bônus de combo.',
    modeLabel: 'Quiz Técnico SVG',
  },
  {
    id: 'manutencao',
    name: 'Corrida de Manutenção',
    icon: '🔧',
    durationSec: 60,
    shortDesc: 'Diagnostique defeitos reais de rede e escolha o material correto sob pressão.',
    modeLabel: 'Manutenção Rápida',
  },
  {
    id: 'corrida',
    name: 'Rally da Vila (6 Checkpoints)',
    icon: '🚚',
    durationSec: 90,
    shortDesc: 'Corrida cronometrada pelas avenidas do mapa 8× passando por 6 checkpoints.',
    modeLabel: 'Direção no Mapa',
  },
];

export const VILA_RALLY_CHECKPOINTS: readonly RallyCheckpoint[] = [
  { index: 1, label: 'Largada · Avenida Cesto', tx: 28, ty: 28 },
  { index: 2, label: 'Arena de Torneios', tx: 86, ty: 20 },
  { index: 3, label: 'Rotatória Leste', tx: 139, ty: 58 },
  { index: 4, label: 'Curva Sul-Leste', tx: 87, ty: 93 },
  { index: 5, label: 'Reta Sul-Oeste', tx: 28, ty: 93 },
  { index: 6, label: 'Chegada · Cruzamento Central', tx: 28, ty: 58 },
];

function brtParts(now: Date) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, string> = {};
  for (const part of fmt.formatToParts(now)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour ?? 0);
  const minute = Number(map.minute ?? 0);
  const second = Number(map.second ?? 0);
  const secOfDay = hour * 3600 + minute * 60 + second;
  return { dateStr, hour, minute, second, secOfDay };
}

export function getTournamentStatus(now: Date = new Date()): TournamentStatus {
  const { dateStr, secOfDay } = brtParts(now);

  for (const w of TOURNAMENT_WINDOWS) {
    const startSec = w.startHour * 3600;
    const endSec = w.endHour * 3600;
    if (secOfDay >= startSec && secOfDay < endSec) {
      const next = w.id === 'almoco' ? TOURNAMENT_WINDOWS[1]! : TOURNAMENT_WINDOWS[0]!;
      return {
        active: true,
        windowId: w.id,
        windowKey: `${dateStr}-${w.id}`,
        title: w.label,
        scheduleText: TOURNAMENT_SCHEDULE_TEXT,
        remainingSec: endSec - secOfDay,
        nextWindowId: next.id,
        nextWindowLabel: w.id === 'almoco' ? 'Hoje · 19h–21h' : 'Amanhã · 12h–14h',
        startsInSec: 0,
      };
    }
  }

  const wLunch = TOURNAMENT_WINDOWS[0]!;
  const wNight = TOURNAMENT_WINDOWS[1]!;
  let nextWindowId: TournamentWindowId = 'almoco';
  let nextWindowLabel = 'Hoje · 12h–14h';
  let startsInSec = wLunch.startHour * 3600 - secOfDay;

  if (secOfDay >= wLunch.endHour * 3600 && secOfDay < wNight.startHour * 3600) {
    nextWindowId = 'noite';
    nextWindowLabel = 'Hoje · 19h–21h';
    startsInSec = wNight.startHour * 3600 - secOfDay;
  } else if (secOfDay >= wNight.endHour * 3600) {
    nextWindowId = 'almoco';
    nextWindowLabel = 'Amanhã · 12h–14h';
    startsInSec = 86400 - secOfDay + wLunch.startHour * 3600;
  }

  return {
    active: false,
    windowId: null,
    windowKey: `${dateStr}-treino`,
    title: 'Treino Livre (Fora da Janela)',
    scheduleText: TOURNAMENT_SCHEDULE_TEXT,
    remainingSec: 0,
    nextWindowId,
    nextWindowLabel,
    startsInSec: Math.max(0, startsInSec),
  };
}

export function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}h ${pad(m)}m ${pad(rem)}s` : `${pad(m)}m ${pad(rem)}s`;
}
