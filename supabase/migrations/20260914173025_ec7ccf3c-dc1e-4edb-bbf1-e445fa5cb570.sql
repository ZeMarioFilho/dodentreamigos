
CREATE TYPE public.stats_team AS ENUM ('allies','axis');
CREATE TYPE public.stats_team_scope AS ENUM ('allies','axis','total');
CREATE TYPE public.stats_result AS ENUM ('win','loss','draw');

-- 1. round_player_stats
CREATE TABLE public.round_player_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  map_session_id uuid NOT NULL REFERENCES public.map_sessions(id) ON DELETE CASCADE,
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  team_at_start public.stats_team,
  team_at_end public.stats_team,
  result public.stats_result NOT NULL,
  kills integer NOT NULL DEFAULT 0,
  deaths integer NOT NULL DEFAULT 0,
  team_kills integer NOT NULL DEFAULT 0,
  kd numeric(12,4) NOT NULL DEFAULT 0,
  captures integer NOT NULL DEFAULT 0,
  capblocks integer NOT NULL DEFAULT 0,
  conquests integer NOT NULL DEFAULT 0,
  victory integer NOT NULL DEFAULT 0,
  victory_bonus integer NOT NULL DEFAULT 0,
  tick_score integer NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  stats_version text NOT NULL,
  CONSTRAINT round_player_stats_unique UNIQUE (round_id, player_id)
);
CREATE INDEX idx_rps_map_session ON public.round_player_stats(map_session_id);
CREATE INDEX idx_rps_game_session ON public.round_player_stats(game_session_id);
CREATE INDEX idx_rps_player ON public.round_player_stats(player_id);
GRANT SELECT ON public.round_player_stats TO anon, authenticated;
GRANT ALL ON public.round_player_stats TO service_role;
ALTER TABLE public.round_player_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON public.round_player_stats FOR SELECT TO anon, authenticated USING (true);

-- 2. round_team_stats
CREATE TABLE public.round_team_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  map_session_id uuid NOT NULL REFERENCES public.map_sessions(id) ON DELETE CASCADE,
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  team public.stats_team NOT NULL,
  result public.stats_result NOT NULL,
  players integer NOT NULL DEFAULT 0,
  tick_score integer NOT NULL DEFAULT 0,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  stats_version text NOT NULL,
  CONSTRAINT round_team_stats_unique UNIQUE (round_id, team)
);
CREATE INDEX idx_rts_map_session ON public.round_team_stats(map_session_id);
CREATE INDEX idx_rts_game_session ON public.round_team_stats(game_session_id);
GRANT SELECT ON public.round_team_stats TO anon, authenticated;
GRANT ALL ON public.round_team_stats TO service_role;
ALTER TABLE public.round_team_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON public.round_team_stats FOR SELECT TO anon, authenticated USING (true);

-- 3. map_session_player_stats
CREATE TABLE public.map_session_player_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  map_session_id uuid NOT NULL REFERENCES public.map_sessions(id) ON DELETE CASCADE,
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  team public.stats_team_scope NOT NULL,
  rounds_played integer NOT NULL DEFAULT 0,
  rounds_won integer NOT NULL DEFAULT 0,
  rounds_lost integer NOT NULL DEFAULT 0,
  rounds_draw integer NOT NULL DEFAULT 0,
  victory integer NOT NULL DEFAULT 0,
  victory_bonus integer NOT NULL DEFAULT 0,
  kills integer NOT NULL DEFAULT 0,
  deaths integer NOT NULL DEFAULT 0,
  team_kills integer NOT NULL DEFAULT 0,
  tick_score integer NOT NULL DEFAULT 0,
  captures integer NOT NULL DEFAULT 0,
  capblocks integer NOT NULL DEFAULT 0,
  conquests integer NOT NULL DEFAULT 0,
  kd numeric(12,4) NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  stats_version text NOT NULL,
  CONSTRAINT map_session_player_stats_unique UNIQUE (map_session_id, player_id, team)
);
CREATE INDEX idx_msps_game_session ON public.map_session_player_stats(game_session_id);
CREATE INDEX idx_msps_player ON public.map_session_player_stats(player_id);
CREATE INDEX idx_msps_score ON public.map_session_player_stats(map_session_id, score DESC);
GRANT SELECT ON public.map_session_player_stats TO anon, authenticated;
GRANT ALL ON public.map_session_player_stats TO service_role;
ALTER TABLE public.map_session_player_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON public.map_session_player_stats FOR SELECT TO anon, authenticated USING (true);

-- 4. map_session_team_stats
CREATE TABLE public.map_session_team_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  map_session_id uuid NOT NULL REFERENCES public.map_sessions(id) ON DELETE CASCADE,
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  team public.stats_team NOT NULL,
  rounds integer NOT NULL DEFAULT 0,
  rounds_won integer NOT NULL DEFAULT 0,
  rounds_lost integer NOT NULL DEFAULT 0,
  rounds_draw integer NOT NULL DEFAULT 0,
  kills integer NOT NULL DEFAULT 0,
  deaths integer NOT NULL DEFAULT 0,
  team_kills integer NOT NULL DEFAULT 0,
  captures integer NOT NULL DEFAULT 0,
  capblocks integer NOT NULL DEFAULT 0,
  conquests integer NOT NULL DEFAULT 0,
  tick_score integer NOT NULL DEFAULT 0,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  stats_version text NOT NULL,
  CONSTRAINT map_session_team_stats_unique UNIQUE (map_session_id, team)
);
CREATE INDEX idx_msts_game_session ON public.map_session_team_stats(game_session_id);
GRANT SELECT ON public.map_session_team_stats TO anon, authenticated;
GRANT ALL ON public.map_session_team_stats TO service_role;
ALTER TABLE public.map_session_team_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON public.map_session_team_stats FOR SELECT TO anon, authenticated USING (true);

-- 5. game_session_player_stats
CREATE TABLE public.game_session_player_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  team public.stats_team_scope NOT NULL,
  rounds_played integer NOT NULL DEFAULT 0,
  rounds_won integer NOT NULL DEFAULT 0,
  rounds_lost integer NOT NULL DEFAULT 0,
  rounds_draw integer NOT NULL DEFAULT 0,
  maps_played integer NOT NULL DEFAULT 0,
  victory integer NOT NULL DEFAULT 0,
  victory_bonus integer NOT NULL DEFAULT 0,
  kills integer NOT NULL DEFAULT 0,
  deaths integer NOT NULL DEFAULT 0,
  team_kills integer NOT NULL DEFAULT 0,
  tick_score integer NOT NULL DEFAULT 0,
  captures integer NOT NULL DEFAULT 0,
  capblocks integer NOT NULL DEFAULT 0,
  conquests integer NOT NULL DEFAULT 0,
  kd numeric(12,4) NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  ranking_position integer,
  ranking_points integer,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  stats_version text NOT NULL,
  CONSTRAINT game_session_player_stats_unique UNIQUE (game_session_id, player_id, team)
);
CREATE INDEX idx_gsps_player ON public.game_session_player_stats(player_id);
CREATE INDEX idx_gsps_score ON public.game_session_player_stats(game_session_id, score DESC);
GRANT SELECT ON public.game_session_player_stats TO anon, authenticated;
GRANT ALL ON public.game_session_player_stats TO service_role;
ALTER TABLE public.game_session_player_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON public.game_session_player_stats FOR SELECT TO anon, authenticated USING (true);

-- 6. game_session_team_stats
CREATE TABLE public.game_session_team_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  team public.stats_team NOT NULL,
  rounds integer NOT NULL DEFAULT 0,
  rounds_won integer NOT NULL DEFAULT 0,
  rounds_lost integer NOT NULL DEFAULT 0,
  rounds_draw integer NOT NULL DEFAULT 0,
  kills integer NOT NULL DEFAULT 0,
  deaths integer NOT NULL DEFAULT 0,
  team_kills integer NOT NULL DEFAULT 0,
  captures integer NOT NULL DEFAULT 0,
  capblocks integer NOT NULL DEFAULT 0,
  conquests integer NOT NULL DEFAULT 0,
  tick_score integer NOT NULL DEFAULT 0,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  stats_version text NOT NULL,
  CONSTRAINT game_session_team_stats_unique UNIQUE (game_session_id, team)
);
GRANT SELECT ON public.game_session_team_stats TO anon, authenticated;
GRANT ALL ON public.game_session_team_stats TO service_role;
ALTER TABLE public.game_session_team_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON public.game_session_team_stats FOR SELECT TO anon, authenticated USING (true);
