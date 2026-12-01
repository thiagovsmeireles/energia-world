import type { TeamPublic } from '@energia/contracts';
import type { Team, Track } from '@energia/shared';
import type { Queryable } from '../db';
import { buildSet } from '../lib/sql';

interface TeamRow {
  id: string;
  name: string;
  track: Track;
  badge_color: string;
}

const MEMBERS_SQL = `SELECT id, team_id FROM users WHERE team_id IS NOT NULL AND active AND anonymized_at IS NULL ORDER BY lower(name)`;

async function membersByTeam(q: Queryable): Promise<Map<string, string[]>> {
  const r = await q.query<{ id: string; team_id: string }>(MEMBERS_SQL);
  const map = new Map<string, string[]>();
  for (const row of r.rows) map.set(row.team_id, [...(map.get(row.team_id) ?? []), row.id]);
  return map;
}

const toTeam = (t: TeamRow, members: string[]): Team => ({ id: t.id, name: t.name, track: t.track, badgeColor: t.badge_color, members });

export async function listTeams(q: Queryable): Promise<Team[]> {
  const rows = (await q.query<TeamRow>('SELECT id, name, track, badge_color FROM teams ORDER BY lower(name)')).rows;
  const members = await membersByTeam(q);
  return rows.map((t) => toTeam(t, members.get(t.id) ?? []));
}

export async function listTeamsPublic(q: Queryable): Promise<TeamPublic[]> {
  return (await listTeams(q)).map((t) => ({ id: t.id, name: t.name, track: t.track, badgeColor: t.badgeColor, memberCount: t.members.length }));
}

export async function findTeam(q: Queryable, id: string): Promise<Team | null> {
  const row = (await q.query<TeamRow>('SELECT id, name, track, badge_color FROM teams WHERE id = $1', [id])).rows[0];
  if (!row) return null;
  const members = await membersByTeam(q);
  return toTeam(row, members.get(row.id) ?? []);
}

export async function findTeamByName(q: Queryable, name: string): Promise<{ id: string } | null> {
  const r = await q.query<{ id: string }>('SELECT id FROM teams WHERE lower(name) = lower($1)', [name.trim()]);
  return r.rows[0] ?? null;
}

export async function insertTeam(q: Queryable, t: { id: string; name: string; track: Track; badgeColor: string }): Promise<void> {
  await q.query('INSERT INTO teams (id, name, track, badge_color) VALUES ($1, $2, $3, $4)', [t.id, t.name.trim(), t.track, t.badgeColor]);
}

export async function updateTeam(q: Queryable, id: string, patch: { name?: string; track?: Track; badgeColor?: string }): Promise<void> {
  const { clause, values } = buildSet({ name: patch.name?.trim(), track: patch.track, badge_color: patch.badgeColor }, 2);
  if (!clause) return;
  await q.query(`UPDATE teams SET ${clause}, updated_at = now() WHERE id = $1`, [id, ...values]);
}

/** Define exatamente os membros da equipe: listados entram, os demais saem (team_id = NULL). */
export async function setTeamMembers(q: Queryable, teamId: string, memberIds: string[]): Promise<void> {
  const ids = JSON.stringify(memberIds);
  await q.query(
    `UPDATE users SET team_id = NULL WHERE team_id = $1 AND id::text NOT IN (SELECT jsonb_array_elements_text($2::jsonb))`,
    [teamId, ids],
  );
  await q.query(`UPDATE users SET team_id = $1 WHERE id::text IN (SELECT jsonb_array_elements_text($2::jsonb))`, [teamId, ids]);
}

export async function existingTeamIds(q: Queryable, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const r = await q.query<{ id: string }>(`SELECT id FROM teams WHERE id::text IN (SELECT jsonb_array_elements_text($1::jsonb))`, [
    JSON.stringify(ids),
  ]);
  return new Set(r.rows.map((x) => x.id));
}
