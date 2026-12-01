import type { CharacterAppearance, PlayerProfile, Track } from '@energia/shared';
import type { Queryable } from '../db';
import { json } from '../lib/sql';

export interface ProfileRow {
  user_id: string;
  track: Track | null;
  appearance: CharacterAppearance;
}

export async function getProfileRow(q: Queryable, userId: string): Promise<ProfileRow | null> {
  const r = await q.query<ProfileRow>('SELECT user_id, track, appearance FROM profiles WHERE user_id = $1', [userId]);
  return r.rows[0] ?? null;
}

export async function insertProfile(q: Queryable, userId: string, appearance: CharacterAppearance, track: Track | null = null): Promise<void> {
  await q.query('INSERT INTO profiles (user_id, track, appearance) VALUES ($1, $2, $3::jsonb)', [userId, track, json(appearance)]);
}

export async function updateProfile(
  q: Queryable,
  userId: string,
  patch: { track?: Track | null; appearance?: CharacterAppearance },
): Promise<void> {
  if (patch.track !== undefined) {
    await q.query('UPDATE profiles SET track = $2, updated_at = now() WHERE user_id = $1', [userId, patch.track]);
  }
  if (patch.appearance !== undefined) {
    await q.query('UPDATE profiles SET appearance = $2::jsonb, updated_at = now() WHERE user_id = $1', [userId, json(patch.appearance)]);
  }
}

export function toPlayerProfile(user: { id: string; name: string; nickname: string }, p: ProfileRow): PlayerProfile {
  return { id: user.id, name: user.name, nickname: user.nickname, track: p.track, appearance: p.appearance };
}
