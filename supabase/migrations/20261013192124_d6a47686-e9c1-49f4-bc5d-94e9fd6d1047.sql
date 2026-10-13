ALTER TABLE public.weapons ADD COLUMN combat_class text NULL
  CHECK (combat_class IS NULL OR combat_class IN ('Rifleman','Assault','Support','Sniper','Machine Gunner','Rocket'));

CREATE TABLE public.military_avatars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  image_url text NOT NULL,
  army text NOT NULL CHECK (army IN ('Allies','Axis')),
  combat_class text NOT NULL CHECK (combat_class IN ('Rifleman','Assault','Support','Sniper','Machine Gunner','Rocket')),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.military_avatars TO anon, authenticated;
GRANT ALL ON public.military_avatars TO service_role;
ALTER TABLE public.military_avatars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read military avatars" ON public.military_avatars FOR SELECT TO anon, authenticated USING (true);
CREATE TRIGGER trg_military_avatars_updated BEFORE UPDATE ON public.military_avatars
  FOR EACH ROW EXECUTE FUNCTION public.update_cadastros_updated_at();

ALTER TABLE public.players ADD COLUMN military_avatar_id uuid NULL
  REFERENCES public.military_avatars(id) ON DELETE RESTRICT;