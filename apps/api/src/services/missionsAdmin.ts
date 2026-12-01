import type { MissionStatusRequest, SaveMissionResponse } from '@energia/contracts';
import { TRANSITIONS } from '@energia/knowledge';
import { validateMission, type Mission } from '@energia/missions';
import { can } from '@energia/shared';
import type { Actor } from '../context';
import type { Queryable } from '../db';
import { conflict, domainError, forbidden, notFound } from '../lib/errors';
import { getMission, insertMissionIfAbsent, setMissionStatus, updateMission } from '../repos/missions';
import type { MissionInput } from '../schemas/mission';
import { audit } from './audit';

function checked(input: MissionInput): { mission: Mission; issues: ReturnType<typeof validateMission> } {
  // Edições sempre voltam a RASCUNHO; o fluxo editorial é controlado pelo servidor.
  const mission: Mission = { ...input, status: 'RASCUNHO' };
  const issues = validateMission(mission);
  if (issues.some((i) => i.level === 'erro')) {
    throw domainError('A missão possui erros de validação e não pode ser salva.', { issues });
  }
  return { mission, issues };
}

export async function createMission(tx: Queryable, actor: Actor, input: MissionInput): Promise<SaveMissionResponse> {
  const { mission, issues } = checked(input);
  if (!(await insertMissionIfAbsent(tx, mission, actor.id))) throw conflict('Já existe uma missão com este identificador.');
  await audit(tx, actor, 'mission.create', `mission:${mission.id}`);
  return { mission, issues };
}

export async function saveMission(tx: Queryable, actor: Actor, id: string, input: MissionInput): Promise<SaveMissionResponse> {
  if (input.id !== id) throw domainError('O identificador da missão não pode ser alterado.');
  const current = await getMission(tx, id, true);
  if (!current) throw notFound('Missão não encontrada.');
  const { mission, issues } = checked(input);
  const version = await updateMission(tx, mission, actor.id);
  await audit(tx, actor, 'mission.edit', `mission:${id}`, { version, previousStatus: current.status });
  return { mission, issues };
}

export async function changeMissionStatus(tx: Queryable, actor: Actor, id: string, req: MissionStatusRequest): Promise<Mission> {
  const needed = req.to === 'APROVADO' || req.to === 'PUBLICADO' ? 'missions:publish' : 'missions:edit';
  if (!can(actor.role, needed)) throw forbidden(`Seu perfil não pode mover a missão para "${req.to}".`);
  const current = await getMission(tx, id, true);
  if (!current) throw notFound('Missão não encontrada.');
  if (!TRANSITIONS[current.status].includes(req.to)) throw domainError(`Transição inválida: ${current.status} → ${req.to}`);
  if (req.to === 'APROVADO' || req.to === 'PUBLICADO') {
    const errors = validateMission({ ...current, status: req.to }).filter((i) => i.level === 'erro');
    if (errors.length) throw domainError('A missão possui erros de validação e não pode ser aprovada/publicada.', { issues: errors });
  }
  await setMissionStatus(tx, id, req.to, actor.id);
  await audit(tx, actor, 'mission.status', `mission:${id}`, { from: current.status, to: req.to, note: req.note ? true : undefined });
  const { version: _v, ...rest } = current;
  return { ...rest, status: req.to };
}
