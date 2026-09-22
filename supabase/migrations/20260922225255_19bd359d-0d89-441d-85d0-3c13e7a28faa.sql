CREATE TABLE public.game_session_recaps (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  content text NOT NULL,
  generated_at timestamp with time zone NOT NULL DEFAULT now(),
  generated_by uuid,
  stats_version text NOT NULL,
  recap_version integer NOT NULL DEFAULT 1,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT game_session_recaps_session_unique UNIQUE (game_session_id)
);

GRANT SELECT ON public.game_session_recaps TO anon;
GRANT SELECT ON public.game_session_recaps TO authenticated;
GRANT ALL ON public.game_session_recaps TO service_role;

CREATE OR REPLACE FUNCTION public.is_game_session_closed(_game_session_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.game_session_closures
    WHERE game_session_id = _game_session_id AND status = 'closed'
  )
$$;

ALTER TABLE public.game_session_recaps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read recaps of closed nights"
ON public.game_session_recaps
FOR SELECT
USING (public.is_game_session_closed(game_session_id));

CREATE OR REPLACE FUNCTION public.update_game_session_recaps_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_game_session_recaps_updated_at
BEFORE UPDATE ON public.game_session_recaps
FOR EACH ROW EXECUTE FUNCTION public.update_game_session_recaps_updated_at();

CREATE INDEX idx_game_session_recaps_session ON public.game_session_recaps(game_session_id);