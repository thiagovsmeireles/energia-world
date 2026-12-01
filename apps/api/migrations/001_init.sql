-- ENERGIA WORLD — esquema inicial (PostgreSQL 16 e PGlite).
-- Dados pessoais mínimos: nome, e-mail, apelido. Chat NÃO é persistido.

CREATE TABLE teams (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  track text NOT NULL CHECK (track IN ('LINHA_VIVA', 'LINHA_MORTA')),
  badge_color text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX teams_name_key ON teams (lower(name));

CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  password_hash text NOT NULL,
  name text NOT NULL,
  nickname text NOT NULL,
  role text NOT NULL CHECK (role IN ('ADMIN', 'GESTOR', 'INSTRUTOR', 'TECNICO_SEGURANCA', 'SUPERVISOR', 'COLABORADOR')),
  team_id uuid REFERENCES teams (id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  -- Tokens emitidos antes deste instante são recusados (troca de senha, anonimização).
  tokens_valid_after timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  anonymized_at timestamptz
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));
CREATE UNIQUE INDEX users_nickname_key ON users (lower(nickname));
CREATE INDEX users_team_idx ON users (team_id);

CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  track text CHECK (track IN ('LINHA_VIVA', 'LINHA_MORTA')),
  appearance jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Progresso autoritativo (PlayerProgress completo em data; xp/level espelhados para consultas).
CREATE TABLE progress (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  xp integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL,
  kit_claimed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE missions (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('RASCUNHO', 'REVISAO_TECNICA', 'APROVADO', 'PUBLICADO', 'REVISAO_ARQUIVADO')),
  version integer NOT NULL DEFAULT 1,
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mission_runs (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  mission_id text NOT NULL,
  -- Cópia da missão publicada no início da execução (edições posteriores não afetam execuções em andamento).
  mission_snapshot jsonb NOT NULL,
  run jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('ATIVA', 'SUCESSO', 'PARCIAL', 'INTERROMPIDA', 'ABANDONADA')),
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX mission_runs_user_status_idx ON mission_runs (user_id, status);
CREATE INDEX mission_runs_status_updated_idx ON mission_runs (status, updated_at);

CREATE TABLE mission_results (
  id uuid PRIMARY KEY,
  run_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  mission_id text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('SUCESSO', 'PARCIAL', 'INTERROMPIDA')),
  score integer NOT NULL,
  max_score integer NOT NULL,
  xp integer NOT NULL,
  decisions jsonb NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mission_results_user_idx ON mission_results (user_id, mission_id, completed_at DESC);
CREATE INDEX mission_results_mission_idx ON mission_results (mission_id);

CREATE TABLE docs (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('RASCUNHO', 'REVISAO_TECNICA', 'APROVADO', 'PUBLICADO', 'REVISAO_ARQUIVADO')),
  category text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX docs_status_idx ON docs (status);

CREATE TABLE doc_reads (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  doc_id text NOT NULL REFERENCES docs (id) ON DELETE CASCADE,
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  read_count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, doc_id)
);
CREATE INDEX doc_reads_doc_idx ON doc_reads (doc_id);

CREATE TABLE attachments (
  id uuid PRIMARY KEY,
  doc_id text NOT NULL REFERENCES docs (id) ON DELETE CASCADE,
  -- Nome apenas para exibição (sanitizado). O arquivo em disco usa storage_key aleatória.
  filename text NOT NULL,
  mime text NOT NULL CHECK (mime IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')),
  kind text NOT NULL CHECK (kind IN ('pdf', 'imagem')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  storage_key text NOT NULL UNIQUE,
  uploaded_by uuid REFERENCES users (id) ON DELETE SET NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachments_doc_idx ON attachments (doc_id);

CREATE TABLE trainings (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  mission_ids jsonb NOT NULL,
  doc_ids jsonb NOT NULL,
  team_ids jsonb NOT NULL,
  due_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE friendships (
  requester_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('PENDENTE', 'ACEITO')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX friendships_pair_key ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX friendships_addressee_idx ON friendships (addressee_id);

CREATE TABLE blocks (
  blocker_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX blocks_blocked_idx ON blocks (blocked_id);

CREATE TABLE reports (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  reporter_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  message_id text,
  -- Minimização: no máximo 240 caracteres do trecho denunciado.
  message_excerpt text CHECK (message_excerpt IS NULL OR char_length(message_excerpt) <= 240),
  reason text NOT NULL,
  source text NOT NULL CHECK (source IN ('jogador', 'chat')),
  status text NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA', 'EM_ANALISE', 'PROCEDENTE', 'IMPROCEDENTE')),
  resolution_note text,
  resolved_by uuid REFERENCES users (id) ON DELETE SET NULL,
  resolved_at timestamptz
);
CREATE INDEX reports_status_idx ON reports (status, created_at DESC);

CREATE TABLE sanctions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'mute' CHECK (type IN ('mute')),
  ends_at timestamptz NOT NULL,
  reason text NOT NULL,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  report_id uuid REFERENCES reports (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX sanctions_user_idx ON sanctions (user_id, ends_at);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  target text NOT NULL,
  details jsonb
);
CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);
CREATE INDEX audit_log_action_idx ON audit_log (action);

CREATE TABLE settings (
  id integer PRIMARY KEY CHECK (id = 1),
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
