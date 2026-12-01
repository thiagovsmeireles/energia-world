import type { Competency, MissionResultRecord, PlayerProgress } from '@energia/shared';
import { COMPETENCIES } from '@energia/shared';
import type { MissionOutcome } from '@energia/missions';
import { SEED_DOCS } from '@energia/knowledge';
import { STARTER_INVENTORY } from './items';
import { ACHIEVEMENT_COINS } from './economy';

/** XP acumulado necessário para atingir o nível n (n>=1): 100 * n(n-1)/2 */
export function xpForLevel(n: number) {
  return (100 * n * (n - 1)) / 2;
}
export function levelForXp(xp: number) {
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  return n;
}
export function levelProgress(xp: number) {
  const lvl = levelForXp(xp);
  const cur = xpForLevel(lvl), next = xpForLevel(lvl + 1);
  return { level: lvl, current: xp - cur, needed: next - cur, ratio: (xp - cur) / (next - cur) };
}

export interface AchievementDef { id: string; name: string; description: string; icon: string; /** Moedas concedidas ao desbloquear. */ coins: number; check: (p: PlayerProgress) => boolean }

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'primeiro_passo', coins: 25, name: 'Primeiro Passo', description: 'Conclua sua primeira missão.', icon: '⚡', check: (p) => p.completedMissions.length >= 1 },
  { id: 'seguranca_primeiro', coins: 40, name: 'Segurança em Primeiro Lugar', description: 'Conclua 3 missões sem nenhuma decisão insegura.', icon: '🦺', check: (p) => p.results.filter((r) => r.outcome === 'SUCESSO' && r.score > 0).length >= 3 },
  { id: 'leitor', coins: 30, name: 'Leitor Técnico', description: 'Consulte 5 documentos da Biblioteca.', icon: '📘', check: (p) => p.consultedDocs.length >= 5 },
  { id: 'explorador', coins: 50, name: 'Explorador', description: 'Conclua missões em 3 regiões diferentes.', icon: '🗺️', check: (p) => p.completedMissions.length >= 4 },
  { id: 'aprender_com_erro', coins: 35, name: 'Aprender com o Erro', description: 'Refaça e conclua uma missão que havia sido interrompida.', icon: '🔁', check: (p) => p.results.some((r) => r.outcome === 'INTERROMPIDA' && p.completedMissions.includes(r.missionId)) },
  { id: 'nivel5', coins: 100, name: 'Veterano da Vila', description: 'Alcance o nível 5.', icon: '🏅', check: (p) => p.level >= 5 },
  { id: 'equipe', coins: 80, name: 'Espírito de Equipe', description: 'Conclua a missão cooperativa.', icon: '🤝', check: (p) => p.completedMissions.includes('m11-coop-cidade') },
];

/** Normaliza progresso legado (JSON sem campos de economia) sem quebrar dados existentes. */
export function normalizeProgress(p: PlayerProgress): PlayerProgress {
  const coins = Number.isFinite(p.coins) ? Math.max(0, Math.floor(p.coins)) : 0;
  return {
    ...p,
    coins,
    unlocks: Array.isArray(p.unlocks) ? p.unlocks.filter((u): u is string => typeof u === 'string') : [],
    upgrades: p.upgrades && typeof p.upgrades === 'object' ? { ...p.upgrades } : {},
  };
}

export function newProgress(userId: string): PlayerProgress {
  return {
    userId, xp: 0, level: 1, completedMissions: [], results: [], achievements: [],
    competencies: Object.fromEntries(COMPETENCIES.map((c) => [c.id, { correct: 0, total: 0 }])),
    consultedDocs: [], inventory: STARTER_INVENTORY.map((i) => ({ ...i })),
    coins: 0, unlocks: [], upgrades: {},
  };
}

/** Aplica um resultado de missão validado pelo motor. Retorna novo progresso + conquistas novas. */
export function applyOutcome(p: PlayerProgress, out: MissionOutcome, decisions: string[], now = new Date()): { progress: PlayerProgress; newAchievements: string[]; leveledUp: boolean; coinsEarned: number } {
  const next: PlayerProgress = structuredClone(p);
  const alreadyDone = next.completedMissions.includes(out.missionId);
  // Repetir missão concluída rende só 25% do XP (evita farm), interrompida rende 0.
  const xp = alreadyDone ? Math.round(out.xp * 0.25) : out.xp;
  next.xp += xp;
  const before = p.level;
  next.level = levelForXp(next.xp);
  if (out.outcome !== 'INTERROMPIDA' && !alreadyDone) next.completedMissions.push(out.missionId);
  for (const d of out.competencyDeltas) {
    const c = (next.competencies[d.competency] ??= { correct: 0, total: 0 });
    c.total += 1;
    if (d.correct) c.correct += 1;
  }
  const rec: MissionResultRecord = { missionId: out.missionId, outcome: out.outcome, score: out.score, xp, decisions, completedAt: now.toISOString() };
  next.results.push(rec);
  const newAchievements = ACHIEVEMENTS.filter((a) => !next.achievements.includes(a.id) && a.check(next)).map((a) => a.id);
  next.achievements.push(...newAchievements);
  // Moedas: servidor-authoritative. Repetir missão concluída rende metade; interrompida rende zero.
  let coins = 0;
  if (out.outcome !== 'INTERROMPIDA') {
    coins = Math.round(out.score / 10) + (out.outcome === 'SUCESSO' ? 20 : 0);
    if (alreadyDone) coins = Math.round(coins / 2);
  }
  for (const id of newAchievements) coins += ACHIEVEMENT_COINS[id] ?? 0;
  next.coins = Math.max(0, (next.coins ?? 0) + coins);
  return { progress: next, newAchievements, leveledUp: next.level > before, coinsEarned: coins };
}

export function registerDocRead(p: PlayerProgress, docId: string): { progress: PlayerProgress; newAchievements: string[]; coinsEarned: number } {
  if (p.consultedDocs.includes(docId)) return { progress: p, newAchievements: [], coinsEarned: 0 };
  const next = { ...p, consultedDocs: [...p.consultedDocs, docId], achievements: [...p.achievements] };
  const newAchievements = ACHIEVEMENTS.filter((a) => !next.achievements.includes(a.id) && a.check(next)).map((a) => a.id);
  next.achievements.push(...newAchievements);
  const coinsEarned = newAchievements.reduce((sum, id) => sum + (ACHIEVEMENT_COINS[id] ?? 0), 0);
  next.coins = Math.max(0, (next.coins ?? 0) + coinsEarned);
  return { progress: next, newAchievements, coinsEarned };
}

const COMPETENCY_DOC_TAGS: Record<Competency, string[]> = {
  conhecimento_tecnico: ['eletrotecnica', 'equipamentos', 'redes'],
  seguranca: ['seguranca', 'procedimentos'],
  identificacao_equipamentos: ['estruturas', 'equipamentos', 'materiais'],
  interpretacao_projetos: ['projetos', 'desenhos', 'diagramas'],
  resolucao_problemas: ['seguranca', 'materiais', 'projetos'],
  trabalho_equipe: ['treinamentos', 'seguranca'],
};

export function competencyRatio(p: PlayerProgress, c: Competency) {
  const s = p.competencies[c];
  return !s || s.total === 0 ? null : s.correct / s.total;
}

/** Recomenda conteúdos com base nas competências de menor aproveitamento (< 70%). */
export function recommendContent(p: PlayerProgress, limit = 4) {
  const weak = COMPETENCIES
    .map((c) => ({ id: c.id, label: c.label, ratio: competencyRatio(p, c.id) }))
    .filter((c) => c.ratio !== null && c.ratio < 0.7)
    .sort((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0));
  const recs: { docId: string; title: string; reason: string }[] = [];
  for (const w of weak) {
    for (const d of SEED_DOCS.filter((d) => COMPETENCY_DOC_TAGS[w.id as Competency].includes(d.category))) {
      if (recs.length >= limit) break;
      if (recs.some((r) => r.docId === d.id) || p.consultedDocs.includes(d.id)) continue;
      recs.push({ docId: d.id, title: d.title, reason: `Reforço em ${w.label} (${Math.round((w.ratio ?? 0) * 100)}% de acerto)` });
    }
  }
  return { weak, recs };
}
