'use client';

import { MISSION_CATEGORIES, type Mission } from '@energia/missions';
import { COMPETENCIES, type Competency, type RegionId, type Track } from '@energia/shared';
import type { Dispatch } from 'react';
import { Field } from '../../components/Field';
import { parseList, joinList } from '../../lib/docForm';
import type { EditorAction, MissionMeta } from '../../lib/missionEditor';
import { DIFFICULTY_LABELS, REGION_IDS, REGION_LABELS } from '../../lib/labels';
import { TRACKS, TRACK_LABELS } from '../../lib/validators';

/** Metadados da missão: id, descrição, categoria, dificuldade, região, NPC, XP, competências, referências, pré-requisitos e cooperação. */
export function MetaForm({
  mission,
  isNew,
  otherMissions,
  docOptions,
  dispatch,
}: {
  mission: Mission;
  isNew: boolean;
  otherMissions: { id: string; name: string }[];
  /** Documentos publicados/consultáveis para referência; null quando a lista não está disponível. */
  docOptions: { id: string; title: string }[] | null;
  dispatch: Dispatch<EditorAction>;
}) {
  const meta = (patch: Partial<MissionMeta>) => dispatch({ type: 'setMeta', patch });
  const toggleCompetency = (id: Competency, on: boolean) =>
    meta({ competencies: on ? [...new Set([...mission.competencies, id])] : mission.competencies.filter((c) => c !== id) });
  const toggleReference = (id: string, on: boolean) => meta({ references: on ? [...new Set([...mission.references, id])] : mission.references.filter((r) => r !== id) });
  const toggleRequired = (id: string, on: boolean) => {
    const cur = mission.prerequisites.missions ?? [];
    dispatch({ type: 'setPrerequisites', patch: { missions: on ? [...cur, id] : cur.filter((x) => x !== id) } });
  };

  return (
    <div className="form-grid">
      <Field label="Identificador" required hint={isNew ? 'Minúsculas, números e hífens. Não poderá ser alterado depois.' : 'Imutável em missões já criadas.'}>
        <input className="ew-input mono" value={mission.id} disabled={!isNew} onChange={(e) => meta({ id: e.target.value.trim().toLowerCase() })} />
      </Field>
      <Field label="Nome" required>
        <input className="ew-input" value={mission.name} onChange={(e) => meta({ name: e.target.value })} />
      </Field>
      <Field label="Descrição" className="span-2">
        <textarea className="ew-textarea" rows={2} value={mission.description} onChange={(e) => meta({ description: e.target.value })} />
      </Field>
      <Field label="Categoria">
        <select className="ew-select" value={mission.category} onChange={(e) => meta({ category: e.target.value as Mission['category'] })}>
          {MISSION_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Dificuldade">
        <select className="ew-select" value={mission.difficulty} onChange={(e) => meta({ difficulty: Number(e.target.value) as Mission['difficulty'] })}>
          {([1, 2, 3, 4, 5] as const).map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABELS[d]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Região">
        <select className="ew-select" value={mission.region} onChange={(e) => meta({ region: e.target.value as RegionId })}>
          {REGION_IDS.map((r) => (
            <option key={r} value={r}>
              {REGION_LABELS[r]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="NPC que oferece a missão" hint="Identificador do NPC (ex.: instrutora-ana).">
        <input className="ew-input" value={mission.giverNpc} onChange={(e) => meta({ giverNpc: e.target.value })} />
      </Field>
      <Field label="XP da missão" hint="Teto de XP; o resultado real é calculado pelo servidor.">
        <input className="ew-input" type="number" min={0} step={1} value={Number.isFinite(mission.xp) ? mission.xp : ''} onChange={(e) => meta({ xp: e.target.value === '' ? Number.NaN : Number(e.target.value) })} />
      </Field>

      <fieldset className="span-2 fieldset">
        <legend>Competências avaliadas</legend>
        <div className="checklist checklist--inline">
          {COMPETENCIES.map((c) => (
            <label key={c.id} className="check">
              <input type="checkbox" checked={mission.competencies.includes(c.id)} onChange={(e) => toggleCompetency(c.id, e.target.checked)} />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      {docOptions ? (
        <fieldset className="span-2 fieldset">
          <legend>Referências técnicas (documentos da biblioteca)</legend>
          {docOptions.length ? (
            <div className="checklist">
              {docOptions.map((d) => (
                <label key={d.id} className="check">
                  <input type="checkbox" checked={mission.references.includes(d.id)} onChange={(e) => toggleReference(d.id, e.target.checked)} />
                  {d.title}
                </label>
              ))}
            </div>
          ) : (
            <p className="muted small">Nenhum documento disponível na biblioteca.</p>
          )}
        </fieldset>
      ) : (
        <Field label="Referências técnicas" className="span-2" hint="Identificadores de documentos, separados por vírgulas.">
          <input className="ew-input" defaultValue={joinList(mission.references)} onBlur={(e) => meta({ references: parseList(e.target.value) })} />
        </Field>
      )}

      <fieldset className="span-2 fieldset">
        <legend>Pré-requisitos</legend>
        <div className="form-grid">
          <Field label="Nível mínimo do jogador">
            <input
              className="ew-input"
              type="number"
              min={0}
              step={1}
              value={mission.prerequisites.minLevel ?? ''}
              onChange={(e) => dispatch({ type: 'setPrerequisites', patch: { minLevel: e.target.value === '' ? undefined : Number(e.target.value) } })}
            />
          </Field>
          <Field label="Trilha exigida">
            <select
              className="ew-select"
              value={mission.prerequisites.track ?? ''}
              onChange={(e) => dispatch({ type: 'setPrerequisites', patch: { track: (e.target.value || undefined) as Track | undefined } })}
            >
              <option value="">Qualquer trilha</option>
              {TRACKS.map((t) => (
                <option key={t} value={t}>
                  {TRACK_LABELS[t]}
                </option>
              ))}
            </select>
          </Field>
          <div className="span-2">
            <span className="field__label">Missões que devem estar concluídas</span>
            {otherMissions.length ? (
              <div className="checklist">
                {otherMissions.map((o) => (
                  <label key={o.id} className="check">
                    <input type="checkbox" checked={(mission.prerequisites.missions ?? []).includes(o.id)} onChange={(e) => toggleRequired(o.id, e.target.checked)} />
                    {o.name} <span className="muted mono">({o.id})</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="muted small">Nenhuma outra missão cadastrada.</p>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="span-2 fieldset">
        <legend>Cooperação e conteúdo</legend>
        <div className="row">
          <label className="check">
            <input type="checkbox" checked={!!mission.coop} onChange={(e) => dispatch({ type: 'setCoop', minPlayers: e.target.checked ? 2 : null })} />
            Missão cooperativa
          </label>
          {mission.coop ? (
            <Field label="Mínimo de jogadores">
              <input className="ew-input" type="number" min={2} step={1} value={mission.coop.minPlayers} onChange={(e) => dispatch({ type: 'setCoop', minPlayers: Number(e.target.value) })} />
            </Field>
          ) : null}
          <label className="check">
            <input type="checkbox" checked={mission.demo} onChange={(e) => meta({ demo: e.target.checked })} />
            Conteúdo demonstrativo (exibe o selo até a homologação)
          </label>
        </div>
      </fieldset>
    </div>
  );
}
