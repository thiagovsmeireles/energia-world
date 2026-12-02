import { API, type ClaimKitResponse, type PrivacyExport, type TrainingView, type UpdateProfileRequest } from '@energia/contracts';
import { ALMOX_KIT, addItems, sanitizeAppearance } from '@energia/game-core';
import { isSectorId, type SectorId } from '@energia/shared';
import { z } from 'zod';
import { conflict, notFound } from '../lib/errors';
import { parse } from '../lib/validation';
import { getProfileRow, toPlayerProfile, updateProfile } from '../repos/profiles';
import { getProgress, saveProgress } from '../repos/progress';
import { listReportsByReporter } from '../repos/reports';
import { listBlocks, listFriends } from '../repos/social';
import { findUserById, toUserPublic, updateUser } from '../repos/users';
import { track } from '../schemas/common';
import { assertNicknameAvailable } from '../services/auth';
import { buildProgressView, loadProgressView } from '../services/progress';
import { trainingsForUser } from '../services/trainings';
import type { RouteModule } from './types';

// Valores fora do domínio NÃO geram erro: sanitizeAppearance normaliza (índice inválido volta ao padrão).
const AppearanceBody = z
  .object({
    gender: z.unknown(),
    skin: z.unknown(),
    hair: z.unknown(),
    hairColor: z.unknown(),
    helmet: z.unknown(),
    uniform: z.unknown(),
    boots: z.unknown(),
    teamBadge: z.unknown(),
    ppe: z.object({ gloves: z.boolean(), glasses: z.boolean() }).partial(),
    tool: z.unknown(),
  })
  .partial();

const ProfileBody = z.object({
  nickname: z.string().trim().min(1).max(60).optional(),
  track: track.nullable().optional(),
  /** Setor/função: escolha inicial ou troca (mantém o progresso). */
  sector: z
    .unknown()
    .refine((v) => v === null || v === undefined || isSectorId(v), 'Setor inválido.')
    .optional(),
  appearance: AppearanceBody.optional(),
});

export const registerPlayerRoutes: RouteModule = (app, ctx, g) => {
  const auth = { preHandler: g.authenticate };

  app.get(API.profile, auth, async (req) => {
    const row = await getProfileRow(ctx.db, req.auth.user.id);
    if (!row) throw notFound('Perfil não encontrado.');
    return toPlayerProfile(req.auth.user, row);
  });

  app.put(API.profile, auth, async (req) => {
    const body = parse(ProfileBody, req.body) as UpdateProfileRequest;
    const patch = Object.fromEntries(Object.entries(body.appearance ?? {}).filter(([, v]) => v !== undefined)) as UpdateProfileRequest['appearance'];
    const userId = req.auth.user.id;
    return ctx.db.transaction(async (tx) => {
      const user = await findUserById(tx, userId);
      const row = await getProfileRow(tx, userId);
      if (!user || !row) throw notFound('Perfil não encontrado.');
      let current = user;
      if (body.nickname !== undefined && body.nickname.trim().toLowerCase() !== user.nickname.toLowerCase()) {
        await assertNicknameAvailable(tx, body.nickname, userId);
        current = (await updateUser(tx, userId, { nickname: body.nickname.trim() })) ?? user;
      }
      // EPI obrigatório não é removível: sanitizeAppearance reaplica capacete e calçado sempre.
      const appearance = body.appearance
        ? sanitizeAppearance({ ...row.appearance, ...patch, ppe: { ...row.appearance.ppe, ...patch?.ppe } })
        : undefined;
      await updateProfile(tx, userId, { track: body.track, sector: body.sector as SectorId | null | undefined, appearance });
      const fresh = (await getProfileRow(tx, userId))!;
      return toPlayerProfile(toUserPublic(current), fresh);
    });
  });

  app.get(API.progress, auth, async (req) => loadProgressView(ctx.db, req.auth.user.id));

  app.post(API.inventory.claimKit, auth, async (req): Promise<ClaimKitResponse> =>
    ctx.db.transaction(async (tx) => {
      const rec = await getProgress(tx, req.auth.user.id, true);
      if (!rec) throw notFound('Progresso não encontrado.');
      if (rec.kitClaimedAt) throw conflict('O kit do almoxarifado já foi retirado.');
      const progress = { ...rec.progress, inventory: addItems(rec.progress.inventory, ALMOX_KIT) };
      await saveProgress(tx, progress, { kitClaimedAt: new Date() });
      return { granted: ALMOX_KIT.map((i) => ({ ...i })), progress: await buildProgressView(tx, progress) };
    }),
  );

  app.get(API.trainings.mine, auth, async (req): Promise<TrainingView[]> =>
    trainingsForUser(ctx.db, req.auth.user.id, req.auth.user.teamId),
  );

  // LGPD art. 18 — direito de acesso do titular.
  app.get(API.privacy.export, auth, async (req): Promise<PrivacyExport> => {
    const userId = req.auth.user.id;
    const user = await findUserById(ctx.db, userId);
    const profile = await getProfileRow(ctx.db, userId);
    const progress = await getProgress(ctx.db, userId);
    if (!user || !profile || !progress) throw notFound();
    return {
      exportedAt: new Date().toISOString(),
      user: toUserPublic(user),
      profile: toPlayerProfile(user, profile),
      progress: progress.progress,
      friends: await listFriends(ctx.db, userId),
      blocks: await listBlocks(ctx.db, userId),
      reportsMade: await listReportsByReporter(ctx.db, userId),
    };
  });
};
