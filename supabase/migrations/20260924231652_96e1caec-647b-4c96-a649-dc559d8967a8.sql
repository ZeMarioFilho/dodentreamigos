CREATE TABLE public.player_avatars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  image_url text NOT NULL,
  category text NOT NULL DEFAULT 'Diversos' CHECK (category IN ('Militar','Gamer','Personagem','Diversos')),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.player_avatars TO anon, authenticated;
GRANT ALL ON public.player_avatars TO service_role;
ALTER TABLE public.player_avatars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read avatars" ON public.player_avatars FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.players
  ADD COLUMN dea_name text,
  ADD COLUMN bio text,
  ADD COLUMN avatar_id uuid REFERENCES public.player_avatars(id) ON DELETE SET NULL;

ALTER TABLE public.maps ADD COLUMN dea_name text;

CREATE TABLE public.weapons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dod_name text NOT NULL UNIQUE,
  dea_name text NOT NULL,
  image_url text,
  category text NOT NULL DEFAULT 'Outros' CHECK (category IN ('Arma de fogo','Faca','Pá','Soco','Granada','Outros')),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.weapons TO anon, authenticated;
GRANT ALL ON public.weapons TO service_role;
ALTER TABLE public.weapons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read weapons" ON public.weapons FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.map_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  map_id uuid NOT NULL REFERENCES public.maps(id) ON DELETE CASCADE,
  image_type text NOT NULL CHECK (image_type IN ('dod','ww2','current')),
  image_url text NOT NULL,
  title text,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_map_images_map ON public.map_images(map_id, sort_order);
GRANT SELECT ON public.map_images TO anon, authenticated;
GRANT ALL ON public.map_images TO service_role;
ALTER TABLE public.map_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read map images" ON public.map_images FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.update_cadastros_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER trg_player_avatars_updated BEFORE UPDATE ON public.player_avatars FOR EACH ROW EXECUTE FUNCTION public.update_cadastros_updated_at();
CREATE TRIGGER trg_weapons_updated BEFORE UPDATE ON public.weapons FOR EACH ROW EXECUTE FUNCTION public.update_cadastros_updated_at();
CREATE TRIGGER trg_map_images_updated BEFORE UPDATE ON public.map_images FOR EACH ROW EXECUTE FUNCTION public.update_cadastros_updated_at();

-- players/maps: leitura pública (anon + authenticated), sem escrita direta.
DROP POLICY IF EXISTS "Auth All" ON public.players;
DROP POLICY IF EXISTS "Auth All" ON public.maps;
DROP POLICY IF EXISTS "Public Read" ON public.players;
DROP POLICY IF EXISTS "Public Read" ON public.maps;
CREATE POLICY "Public read players" ON public.players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read maps" ON public.maps FOR SELECT TO anon, authenticated USING (true);