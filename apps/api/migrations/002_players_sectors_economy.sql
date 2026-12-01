-- Jogadores sem e-mail obrigatório, setor/função e economia.
-- Idempotente: pode ser reaplicada com segurança em ambientes já migrados.

ALTER TABLE users ADD COLUMN IF NOT EXISTS username text;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (lower(username)) WHERE username IS NOT NULL;

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS sector text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS character_created_at timestamptz;
