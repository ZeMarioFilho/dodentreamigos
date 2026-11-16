-- SYNTHETIC prerequisites only: original initial DEA DDL is not versioned.
-- This is not a production dump or a migration for deployment.
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,service_role;
CREATE TYPE public.app_role AS ENUM ('admin','moderator','user');
CREATE TYPE public.player_team AS ENUM ('allies','axis','spectator','unknown');
CREATE TYPE public.winner_team_type AS ENUM ('allies','axis','draw');
CREATE TABLE public.user_roles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,role public.app_role NOT NULL,UNIQUE(user_id,role));
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
CREATE TABLE public.players(id uuid PRIMARY KEY);
CREATE TABLE public.game_sessions(id uuid PRIMARY KEY,game_date date NOT NULL);
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth All" ON public.game_sessions TO authenticated USING(true) WITH CHECK(true);
CREATE TABLE public.map_sessions(id uuid PRIMARY KEY,game_session_id uuid NOT NULL REFERENCES public.game_sessions(id),map_id uuid);
CREATE TABLE public.rounds(id uuid PRIMARY KEY,map_session_id uuid NOT NULL REFERENCES public.map_sessions(id),round_number integer,winner_team public.winner_team_type,allies_tickpoints integer,axis_tickpoints integer);
CREATE TABLE public.source_files(id uuid PRIMARY KEY,game_session_id uuid REFERENCES public.game_sessions(id));
CREATE TABLE public.round_events(id bigint PRIMARY KEY,round_id uuid REFERENCES public.rounds(id),source_file_id uuid);
CREATE TABLE public.unrecognized_events(id uuid PRIMARY KEY,source_file_id uuid REFERENCES public.source_files(id));
CREATE TABLE public.round_player_participation(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),round_id uuid REFERENCES public.rounds(id),player_id uuid REFERENCES public.players(id),team public.player_team,team_at_end public.player_team,team_at_win public.player_team,participated boolean,victory boolean,victory_bonus boolean);
CREATE TABLE public.map_round_conquerors(id uuid PRIMARY KEY,round_id uuid REFERENCES public.rounds(id));
CREATE TABLE public.manual_bonuses(id uuid PRIMARY KEY,round_id uuid REFERENCES public.rounds(id));
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT ON public.user_roles TO authenticated;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own role read" ON public.user_roles FOR SELECT TO authenticated USING(user_id=auth.uid());