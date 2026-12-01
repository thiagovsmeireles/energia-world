'use client';

import type { UserAdminView } from '@energia/contracts';
import type { Team } from '@energia/shared';
import { useMemo, useState } from 'react';
import { useAuth } from '../../components/auth/AuthContext';
import { ColorBadge } from '../../components/Badges';
import { DataTable, type Column } from '../../components/DataTable';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/Layout';
import { Modal } from '../../components/Modal';
import { Alert, AsyncView } from '../../components/States';
import { useToast } from '../../components/Toasts';
import { useResource } from '../../hooks/useResource';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/http';
import { hasFieldErrors, HEX_COLOR_PATTERN, TRACK_LABELS, TRACKS, validateTeamForm, type FieldErrors, type TeamFormValues } from '../../lib/validators';

export function TeamsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('teams:manage');
  const [editing, setEditing] = useState<Team | 'new' | null>(null);
  const teams = useResource(() => api.admin.teams(), []);
  // A lista de usuários (para escolher membros) exige users:view; sem ela, os membros não são editados aqui.
  const users = useResource<UserAdminView[] | null>(() => api.admin.users().catch(() => null), []);
  const nameOf = useMemo(() => new Map((users.data ?? []).map((u) => [u.id, u.name])), [users.data]);

  const columns: Column<Team>[] = [
    { key: 'name', header: 'Equipe', sortValue: (t) => t.name, render: (t) => <strong>{t.name}</strong> },
    { key: 'track', header: 'Trilha', sortValue: (t) => TRACK_LABELS[t.track], render: (t) => TRACK_LABELS[t.track] },
    {
      key: 'color',
      header: 'Cor',
      render: (t) => (
        <span className="row">
          <span className="swatch" style={{ background: t.badgeColor }} aria-hidden />
          <span className="mono">{t.badgeColor}</span>
        </span>
      ),
    },
    { key: 'members', header: 'Membros', align: 'right', sortValue: (t) => t.members.length, render: (t) => t.members.length },
    {
      key: 'list',
      header: 'Integrantes',
      render: (t) =>
        t.members.length ? (
          <span className="small">{t.members.map((id) => nameOf.get(id) ?? id).join(', ')}</span>
        ) : (
          <span className="muted small">Nenhum</span>
        ),
    },
    ...(canManage
      ? ([
          {
            key: 'actions',
            header: 'Ações',
            className: 'actions',
            render: (t) => (
              <button type="button" className="ew-btn ew-btn--sm" onClick={() => setEditing(t)} aria-label={`Editar ${t.name}`}>
                <Icon name="edit" size={14} />
                Editar
              </button>
            ),
          },
        ] satisfies Column<Team>[])
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Equipes"
        description="Equipes de trabalho, trilha de aprendizagem e cor de identificação no jogo."
        actions={
          canManage ? (
            <button type="button" className="ew-btn ew-btn--primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={15} />
              Nova equipe
            </button>
          ) : null
        }
      />
      <Card>
        <AsyncView state={teams} loadingLabel="Carregando equipes…">
          {(rows) => (
            <DataTable rows={rows} columns={columns} rowKey={(t) => t.id} searchText={(t) => t.name} searchPlaceholder="Buscar equipe…" caption="Equipes" emptyTitle="Nenhuma equipe cadastrada" />
          )}
        </AsyncView>
      </Card>
      {editing ? (
        <TeamDialog
          team={editing === 'new' ? null : editing}
          users={users.data}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(editing === 'new' ? 'Equipe criada.' : 'Equipe atualizada.');
            setEditing(null);
            teams.reload();
          }}
        />
      ) : null}
    </>
  );
}

function TeamDialog({ team, users, onClose, onSaved }: { team: Team | null; users: UserAdminView[] | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState<TeamFormValues>({ name: team?.name ?? '', track: team?.track ?? 'LINHA_VIVA', badgeColor: team?.badgeColor ?? '#2B7BD6' });
  const [members, setMembers] = useState<string[]>(team?.members ?? []);
  const [errors, setErrors] = useState<FieldErrors<keyof TeamFormValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const found = validateTeamForm(v);
    setErrors(found);
    setFormError(null);
    if (hasFieldErrors(found)) return;
    setBusy(true);
    try {
      const body = { name: v.name.trim(), track: v.track, badgeColor: v.badgeColor };
      if (team) await api.admin.updateTeam(team.id, users ? { ...body, members } : body);
      else await api.admin.createTeam(body);
      onSaved();
    } catch (e) {
      setFormError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={team ? 'Editar equipe' : 'Nova equipe'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="ew-btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="ew-btn ew-btn--primary" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </>
      }
    >
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {formError ? <Alert tone="danger">{formError}</Alert> : null}
        <Field label="Nome da equipe" required error={errors.name}>
          <input className="ew-input" value={v.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value }))} data-autofocus />
        </Field>
        <div className="form-grid">
          <Field label="Trilha" required error={errors.track}>
            <select className="ew-select" value={v.track} onChange={(e) => setV((s) => ({ ...s, track: e.target.value as TeamFormValues['track'] }))}>
              {TRACKS.map((t) => (
                <option key={t} value={t}>
                  {TRACK_LABELS[t]}
                </option>
              ))}
            </select>
          </Field>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <Field label="Cor de identificação" required error={errors.badgeColor} hint="Formato #RRGGBB." className="grow">
              <input className="ew-input" value={v.badgeColor} onChange={(e) => setV((s) => ({ ...s, badgeColor: e.target.value }))} />
            </Field>
            <span style={{ marginTop: 26 }}>
              <ColorBadge color={HEX_COLOR_PATTERN.test(v.badgeColor) ? v.badgeColor : '#6B7A86'}>Prévia</ColorBadge>
            </span>
          </div>
        </div>
        {team && users ? (
          <fieldset className="fieldset">
            <legend>Membros</legend>
            <div className="checklist">
              {users.map((u) => (
                <label key={u.id} className="check">
                  <input
                    type="checkbox"
                    checked={members.includes(u.id)}
                    onChange={(e) => setMembers((cur) => (e.target.checked ? [...cur, u.id] : cur.filter((id) => id !== u.id)))}
                  />
                  {u.name} <span className="muted small">({u.nickname})</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {!team ? <p className="muted small">Depois de criar a equipe, edite-a para escolher os membros.</p> : null}
      </form>
    </Modal>
  );
}
