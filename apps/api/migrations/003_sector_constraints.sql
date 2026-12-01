-- Os campos base ficam em 002_players_sectors_economy.sql. Esta migration
-- acrescenta apenas validação e índice para o setor do personagem.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_sector_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_sector_check CHECK (
      sector IS NULL OR sector IN (
        'ELETRICISTA', 'SEGURANCA_TRABALHO', 'ENGENHEIRO', 'SUPERVISOR',
        'MOTORISTA', 'ALMOXARIFE', 'INSTRUTOR', 'OPERADOR_SUBESTACAO'
      )
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS profiles_sector_idx ON profiles (sector) WHERE sector IS NOT NULL;
