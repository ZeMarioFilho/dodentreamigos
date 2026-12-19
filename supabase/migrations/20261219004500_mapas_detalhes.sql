-- Detalhes de jogo do mapa: bandeiras por valor (1 a 4 pontos), TNT, noite e tamanho (1 pequeno, 2 médio, 3 grande).
-- Idempotente. Leitura pública já coberta pela policy "Public read maps".
ALTER TABLE public.maps
  ADD COLUMN IF NOT EXISTS flags_1 smallint CHECK (flags_1 BETWEEN 0 AND 20),
  ADD COLUMN IF NOT EXISTS flags_2 smallint CHECK (flags_2 BETWEEN 0 AND 20),
  ADD COLUMN IF NOT EXISTS flags_3 smallint CHECK (flags_3 BETWEEN 0 AND 20),
  ADD COLUMN IF NOT EXISTS flags_4 smallint CHECK (flags_4 BETWEEN 0 AND 20),
  ADD COLUMN IF NOT EXISTS is_tnt boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_night boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS size smallint CHECK (size BETWEEN 1 AND 3);
