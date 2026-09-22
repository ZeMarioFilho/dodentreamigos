CREATE TYPE public.session_closure_status AS ENUM ('closed', 'reopened');

CREATE TABLE public.game_session_closures (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  status public.session_closure_status NOT NULL DEFAULT 'closed',
  closed_at timestamp with time zone,
  closed_by uuid,
  reopened_at timestamp with time zone,
  reopened_by uuid,
  stats_version text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT game_session_closures_session_unique UNIQUE (game_session_id)
);

CREATE INDEX idx_game_session_closures_status ON public.game_session_closures (status);

GRANT SELECT ON public.game_session_closures TO authenticated;
GRANT ALL ON public.game_session_closures TO service_role;

ALTER TABLE public.game_session_closures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read session closures"
ON public.game_session_closures
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE FUNCTION public.update_game_session_closures_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_game_session_closures_updated_at
BEFORE UPDATE ON public.game_session_closures
FOR EACH ROW EXECUTE FUNCTION public.update_game_session_closures_updated_at();