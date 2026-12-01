import { MISSION_CATEGORIES, type Mission } from '@energia/missions';
import { COMPETENCIES } from '@energia/shared';
import { z } from 'zod';
import { slugId, track } from './common';

const competency = z.enum(COMPETENCIES.map((c) => c.id) as [string, ...string[]]);
const nodeId = z.string().min(1).max(60);

const flagId = z.string().min(1).max(40);
const clueSchema = z.object({ id: z.string().min(1).max(40), title: z.string().min(1).max(80), text: z.string().min(1).max(600) });
const worldAction = z.object({ kind: z.enum(['talk', 'visit', 'inspect', 'interact', 'read']), target: z.string().min(1).max(100) });

const choice = z.object({
  id: z.string().min(1).max(40),
  text: z.string().min(1).max(600),
  // Opções que interrompem a simulação podem ter destino vazio.
  next: z.string().max(60),
  safety: z.enum(['segura', 'insegura', 'neutra']),
  points: z.number().int().min(0).max(1000),
  feedback: z.string().max(1500),
  competency: competency.optional(),
  interrupt: z.boolean().optional(),
  reference: z.string().max(100).optional(),
  requiresClue: z.string().min(1).max(40).optional(),
  requiresFlag: flagId.optional(),
  setFlags: z.array(flagId).max(10).optional(),
});

const node = z.discriminatedUnion('type', [
  z.object({
    id: nodeId, type: z.literal('dialogo'), speaker: z.string().min(1).max(80), text: z.string().min(1).max(2000), next: nodeId,
    when: z.array(z.object({ flag: flagId, text: z.string().min(1).max(2000), speaker: z.string().max(80).optional() })).max(10).optional(),
  }),
  z.object({
    id: nodeId,
    type: z.literal('objetivo'),
    text: z.string().min(1).max(600),
    action: z.object({ kind: z.enum(['talk', 'visit', 'inspect', 'interact', 'read']), target: z.string().min(1).max(100) }),
    hint: z.string().max(400).optional(),
    next: nodeId,
    clue: clueSchema.optional(),
  }),
  z.object({
    id: nodeId,
    type: z.literal('checklist'),
    text: z.string().min(1).max(600),
    items: z.array(z.object({ id: z.string().min(1).max(40), text: z.string().min(1).max(300), action: worldAction, clue: clueSchema.optional() })).min(1).max(12),
    required: z.number().int().min(1).max(12).optional(),
    hint: z.string().max(400).optional(),
    next: nodeId,
  }),
  z.object({
    id: nodeId,
    type: z.literal('quiz'),
    speaker: z.string().max(80).optional(),
    prompt: z.string().min(1).max(2000),
    options: z.array(z.object({ id: z.string().min(1).max(40), text: z.string().min(1).max(600) })).min(2).max(6),
    answer: z.string().min(1).max(40),
    explanation: z.string().min(1).max(1500),
    points: z.number().int().min(0).max(1000),
    competency: competency.optional(),
    reference: z.string().max(100).optional(),
    next: nodeId,
  }),
  z.object({
    id: nodeId,
    type: z.literal('ramo'),
    cases: z.array(z.object({ flag: flagId, next: nodeId, absent: z.boolean().optional() })).max(10),
    next: nodeId,
  }),
  z.object({
    id: nodeId,
    type: z.literal('decisao'),
    speaker: z.string().max(80).optional(),
    prompt: z.string().min(1).max(2000),
    choices: z.array(choice).max(10),
  }),
  z.object({ id: nodeId, type: z.literal('fim'), outcome: z.enum(['SUCESSO', 'PARCIAL']), text: z.string().min(1).max(1000) }),
]);

/** Missão enviada pelo editor. O status é ignorado: o servidor controla o fluxo editorial. */
export const MissionBody = z.object({
  id: slugId,
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1500),
  category: z.enum(MISSION_CATEGORIES.map((c) => c.id) as [string, ...string[]]),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  region: z.enum(['vila', 'rede', 'campo', 'subestacao', 'cidade']),
  giverNpc: z.string().min(1).max(60),
  prerequisites: z.object({
    missions: z.array(slugId).max(20).optional(),
    minLevel: z.number().int().min(1).max(100).optional(),
    track: track.optional(),
  }),
  start: nodeId,
  nodes: z.record(nodeId, node).refine((n) => Object.keys(n).length <= 300, 'Missão com nós demais (máximo 300).'),
  xp: z.number().int().min(0).max(5000),
  references: z.array(z.string().max(100)).max(30),
  competencies: z.array(competency).max(6),
  coop: z.object({ minPlayers: z.number().int().min(2).max(12) }).optional(),
  demo: z.boolean().default(true),
});

export type MissionInput = Omit<Mission, 'status'>;
