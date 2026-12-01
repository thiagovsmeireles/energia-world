import { randomUUID } from 'node:crypto';
import { SEED_DOCS } from '@energia/knowledge';
import { MISSIONS } from '@energia/missions';
import type { Role, Track } from '@energia/shared';
import type { AppConfig } from './config';
import type { Db } from './db';
import { insertDocIfAbsent } from './repos/docs';
import { insertMissionIfAbsent } from './repos/missions';
import { defaultSettings, ensureSettings } from './repos/settings';
import { findTeamByName, insertTeam } from './repos/teams';
import { findUserByEmail } from './repos/users';
import { createAccount, hashPassword } from './services/auth';

export const DEMO_TEAMS: { name: string; track: Track; badgeColor: string }[] = [
  { name: 'Equipe Linha Viva (demo)', track: 'LINHA_VIVA', badgeColor: '#F2B705' },
  { name: 'Equipe Linha Morta (demo)', track: 'LINHA_MORTA', badgeColor: '#2B7BD6' },
  { name: 'Equipe Apoio (demo)', track: 'LINHA_MORTA', badgeColor: '#2BB673' },
];

/** Contas demonstrativas: nomes claramente fictícios. Criadas apenas com SEED_DEMO=true. */
export const DEMO_USERS: { email: string; name: string; nickname: string; role: Role; team: number | null }[] = [
  { email: 'admin@energia.demo', name: 'Admin Demonstração', nickname: 'admin_demo', role: 'ADMIN', team: null },
  { email: 'gestor@energia.demo', name: 'Gestor Demonstração', nickname: 'gestor_demo', role: 'GESTOR', team: null },
  { email: 'instrutor@energia.demo', name: 'Instrutor Demonstração', nickname: 'instrutor_demo', role: 'INSTRUTOR', team: 2 },
  { email: 'tst@energia.demo', name: 'Técnico de Segurança Demonstração', nickname: 'tst_demo', role: 'TECNICO_SEGURANCA', team: 2 },
  { email: 'supervisor@energia.demo', name: 'Supervisor Demonstração', nickname: 'supervisor_demo', role: 'SUPERVISOR', team: 1 },
  { email: 'colaborador@energia.demo', name: 'Colaborador Demonstração', nickname: 'colab_demo', role: 'COLABORADOR', team: 0 },
];

export interface SeedReport {
  teams: number;
  users: number;
  missions: number;
  docs: number;
  bootstrapAdmin: boolean;
}

/**
 * Seed idempotente: nunca sobrescreve nada que já exista (edições, senhas e status são preservados).
 *  - Sempre: settings padrão.
 *  - SEED_DEMO=true: equipes, contas, missões do catálogo e documentos demonstrativos.
 *  - BOOTSTRAP_ADMIN_*: cria o primeiro administrador real (útil em produção com SEED_DEMO=false).
 */
export async function seedDatabase(db: Db, config: AppConfig): Promise<SeedReport> {
  const production = config.env === 'production';
  const report: SeedReport = { teams: 0, users: 0, missions: 0, docs: 0, bootstrapAdmin: false };
  // Hash calculado fora da transação (CPU) e reaproveitado por todas as contas demo.
  const demoHash = config.seedDemo ? await hashPassword(config.seedDemoPassword) : '';
  const bootstrapHash = config.bootstrapAdmin ? await hashPassword(config.bootstrapAdmin.password) : '';

  await db.transaction(async (tx) => {
    await ensureSettings(tx, defaultSettings(production));

    if (config.seedDemo) {
      const teamIds: string[] = [];
      for (const t of DEMO_TEAMS) {
        const existing = await findTeamByName(tx, t.name);
        if (existing) {
          teamIds.push(existing.id);
          continue;
        }
        const id = randomUUID();
        await insertTeam(tx, { id, ...t });
        teamIds.push(id);
        report.teams++;
      }
      for (const u of DEMO_USERS) {
        if (await findUserByEmail(tx, u.email)) continue;
        await createAccount(tx, {
          email: u.email,
          name: u.name,
          nickname: u.nickname,
          role: u.role,
          teamId: u.team === null ? null : teamIds[u.team]!,
          passwordHash: demoHash,
        });
        report.users++;
      }
      for (const m of MISSIONS) if (await insertMissionIfAbsent(tx, m, null)) report.missions++;
      for (const d of SEED_DOCS) if (await insertDocIfAbsent(tx, d)) report.docs++;
    }

    if (config.bootstrapAdmin && !(await findUserByEmail(tx, config.bootstrapAdmin.email))) {
      await createAccount(tx, {
        email: config.bootstrapAdmin.email,
        name: config.bootstrapAdmin.name,
        nickname: 'admin',
        role: 'ADMIN',
        teamId: null,
        passwordHash: bootstrapHash,
      });
      report.bootstrapAdmin = true;
    }
  });
  return report;
}
