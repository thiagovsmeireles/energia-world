import type { CharacterAppearance, PlayerProfile, SectorId, Track } from '@energia/shared';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

export interface ProfileRow {
  user_id: string;
  track: Track | null;
  /** Setor/função escolhido pelo jogador (null = personagem ainda não criado). */
  sector: SectorId | null;
  character_created_at: Date | null;
  appearance: CharacterAppearance;
}

export async function getProfileRow(q: Queryable, userId: string): Promise<ProfileRow | null> {
  const r = await q.query<ProfileRow>(
    'SELECT user_id, track, sector, character_created_at, appearance FROM profiles WHERE user_id = $1',
    [userId],
  );
  return r.rows[0] ?? null;
}

export async function insertProfile(
  q: Queryable,
  userId: string,
  appearance: CharacterAppearance,
  track: Track | null = null,
  sector: SectorId | null = null,
): Promise<void> {
  await q.query('INSERT INTO profiles (user_id, track, sector, appearance) VALUES ($1, $2, $3, $4::jsonb)', [
    userId,
    track,
    sector,
    json(appearance),
  ]);
}

export async function updateProfile(
  q: Queryable,
  userId: string,
  patch: { track?: Track | null; sector?: SectorId | null; appearance?: CharacterAppearance },
): Promise<void> {
  if (patch.track !== undefined) {
    await q.query('UPDATE profiles SET track = $2, updated_at = now() WHERE user_id = $1', [userId, patch.track]);
  }
  if (patch.sector !== undefined) {
    // Primeira escolha de setor marca a criação do personagem; trocar de função não apaga nada.
    await q.query(
      `UPDATE profiles SET sector = $2::text,
         character_created_at = CASE WHEN $2::text IS NOT NULL AND character_created_at IS NULL THEN now() ELSE character_created_at END,
         updated_at = now()
       WHERE user_id = $1`,
      [userId, patch.sector],
    );
  }
  if (patch.appearance !== undefined) {
    await q.query('UPDATE profiles SET appearance = $2::jsonb, updated_at = now() WHERE user_id = $1', [userId, json(patch.appearance)]);
  }
}

export function toPlayerProfile(user: { id: string; name: string; nickname: string }, p: ProfileRow): PlayerProfile {
  return {
    id: user.id,
    name: user.name,
    nickname: user.nickname,
    track: p.track,
    sector: p.sector,
    characterCreatedAt: p.character_created_at ? new Date(p.character_created_at).toISOString() : null,
    appearance: p.appearance,
  };
}
