--
-- PostgreSQL database dump
--



-- Dumped from database version 17.9
-- Dumped by pg_dump version 17.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'SQL_ASCII';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA auth;


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'user',
    'moderator'
);


--
-- Name: session_closure_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.session_closure_status AS ENUM (
    'closed',
    'reopened'
);


--
-- Name: stats_result; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.stats_result AS ENUM (
    'win',
    'loss',
    'draw'
);


--
-- Name: stats_team; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.stats_team AS ENUM (
    'allies',
    'axis'
);


--
-- Name: stats_team_scope; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.stats_team_scope AS ENUM (
    'allies',
    'axis',
    'total'
);


--
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql
    AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;


--
-- Name: dea_assert_night_mutable(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_assert_night_mutable(p_session uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ DECLARE d date; BEGIN SELECT game_date INTO d FROM public.game_sessions WHERE id=p_session; IF d IS NULL THEN RAISE EXCEPTION 'Sessão inexistente'; END IF; PERFORM public.dea_lock_month(d); PERFORM 1 FROM public.game_sessions WHERE id=p_session FOR UPDATE; IF EXISTS(SELECT 1 FROM public.game_session_closures WHERE game_session_id=p_session AND status='closed') THEN RAISE EXCEPTION 'Noite fechada: reabra explicitamente antes de alterar seus dados'; END IF; END $$;


--
-- Name: dea_begin_night_operation(uuid, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ DECLARE op uuid; BEGIN IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; PERFORM public.dea_assert_night_mutable(p_session); IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=p_session AND status='running') THEN RAISE EXCEPTION 'Outra operação está em andamento'; END IF; UPDATE public.dea_night_operations SET status='superseded',updated_at=now() WHERE game_session_id=p_session AND status='failed' AND operation=p_operation; INSERT INTO public.dea_night_operations(game_session_id,actor_user_id,operation) VALUES(p_session,p_actor,p_operation) RETURNING id INTO op; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,new_status) VALUES(p_session,p_actor,p_operation,'running'); RETURN op; END $$;


--
-- Name: dea_finish_night_operation(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_finish_night_operation(p_operation uuid, p_succeeded boolean) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ DECLARE op public.dea_night_operations; BEGIN SELECT * INTO op FROM public.dea_night_operations WHERE id=p_operation FOR UPDATE; IF op.id IS NULL OR op.status<>'running' THEN RAISE EXCEPTION 'Operação inválida'; END IF; UPDATE public.dea_night_operations SET status=CASE WHEN p_succeeded THEN 'completed' ELSE 'failed' END,updated_at=now() WHERE id=p_operation; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,old_status,new_status) VALUES(op.game_session_id,op.actor_user_id,op.operation,'running',CASE WHEN p_succeeded THEN 'completed' ELSE 'failed' END); END $$;


--
-- Name: dea_guard_daily_closure(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_guard_daily_closure() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ DECLARE d date; actor uuid; BEGIN IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Histórico de fechamento não pode ser apagado'; END IF; SELECT game_date INTO d FROM public.game_sessions WHERE id=NEW.game_session_id; PERFORM public.dea_lock_month(d); PERFORM 1 FROM public.game_sessions WHERE id=NEW.game_session_id FOR UPDATE; IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.game_session_id IS DISTINCT FROM OLD.game_session_id) THEN RAISE EXCEPTION 'Identidade do fechamento é imutável'; END IF; IF NEW.status='closed' THEN IF TG_OP='UPDATE' AND OLD.status='closed' THEN RAISE EXCEPTION 'Noite já fechada'; END IF; actor:=NEW.closed_by; IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=NEW.game_session_id AND status IN ('running','failed')) THEN RAISE EXCEPTION 'Operação pendente impede fechamento'; END IF; IF EXISTS(SELECT 1 FROM public.game_sessions WHERE id=NEW.game_session_id AND source_revision<>snapshot_source_revision) THEN RAISE EXCEPTION 'Consolidação desatualizada'; END IF; IF NOT EXISTS(SELECT 1 FROM public.game_session_player_stats WHERE game_session_id=NEW.game_session_id AND team='total') OR (SELECT count(*) FROM public.game_session_team_stats WHERE game_session_id=NEW.game_session_id)<>2 THEN RAISE EXCEPTION 'Consolidação incompleta'; END IF; IF EXISTS(SELECT 1 FROM public.game_session_player_stats WHERE game_session_id=NEW.game_session_id AND (stats_version<>NEW.stats_version OR (team='total' AND ranking_points IS NULL))) THEN RAISE EXCEPTION 'Ranking ou versão incompatível'; END IF; IF NOT EXISTS(SELECT 1 FROM public.game_session_recaps WHERE game_session_id=NEW.game_session_id AND stats_version=NEW.stats_version) THEN RAISE EXCEPTION 'Resenha incompatível ou ausente'; END IF; NEW.closed_at:=now(); ELSE IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Esta noite não está fechada'; END IF; IF OLD.status<>'closed' THEN RAISE EXCEPTION 'Esta noite não está fechada'; END IF; IF nullif(btrim(NEW.reopen_reason),'') IS NULL THEN RAISE EXCEPTION 'Justificativa obrigatória'; END IF; actor:=NEW.reopened_by; NEW.reopened_at:=now(); END IF; IF actor IS NULL OR NOT public.has_role(actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,old_status,new_status,reason) VALUES(NEW.game_session_id,actor,'closure_transition',CASE WHEN TG_OP='UPDATE' THEN OLD.status::text ELSE NULL END,NEW.status::text,CASE WHEN NEW.status='reopened' THEN NEW.reopen_reason ELSE NULL END); RETURN NEW; END $$;


--
-- Name: dea_guard_night_write(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_guard_night_write() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ DECLARE s uuid; old_s uuid; new_s uuid; BEGIN IF TG_OP<>'INSERT' THEN old_s:=public.dea_row_session(TG_TABLE_NAME,to_jsonb(OLD)); END IF; IF TG_OP<>'DELETE' THEN new_s:=public.dea_row_session(TG_TABLE_NAME,to_jsonb(NEW)); END IF; IF TG_TABLE_NAME='game_sessions' AND TG_OP='INSERT' THEN PERFORM public.dea_lock_month(NEW.game_date); RETURN NEW; END IF; FOR s IN SELECT DISTINCT x FROM unnest(ARRAY[old_s,new_s]) x WHERE x IS NOT NULL ORDER BY x LOOP PERFORM public.dea_assert_night_mutable(s); IF TG_TABLE_NAME NOT IN ('game_sessions','game_session_recaps','round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats','game_session_player_stats','game_session_team_stats') THEN UPDATE public.game_sessions SET source_revision=source_revision+1 WHERE id=s; END IF; END LOOP; IF TG_TABLE_NAME='game_sessions' AND TG_OP='UPDATE' THEN IF NEW.game_date IS DISTINCT FROM OLD.game_date THEN RAISE EXCEPTION 'Alteração de data histórica não permitida neste fluxo'; END IF; END IF; IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END $$;


--
-- Name: dea_lock_month(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_lock_month(p_date date) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ BEGIN PERFORM pg_advisory_xact_lock(hashtextextended('dea-month:'||to_char(p_date,'YYYY-MM'),0)); END $$;


--
-- Name: dea_replace_daily_snapshots(uuid[], jsonb, jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $_$ DECLARE s uuid; t text; k text; cols text; bad boolean; BEGIN IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; IF cardinality(p_sessions)=0 THEN RAISE EXCEPTION 'Escopo vazio'; END IF; FOR s IN SELECT x FROM unnest(p_sessions) x ORDER BY x LOOP PERFORM public.dea_assert_night_mutable(s); IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=s AND status IN ('running','failed')) THEN RAISE EXCEPTION 'Origem em operação ou com falha pendente'; END IF; IF (p_revisions->>s::text)::bigint IS DISTINCT FROM (SELECT source_revision FROM public.game_sessions WHERE id=s) THEN RAISE EXCEPTION 'Origem alterada durante o cálculo; gere novamente'; END IF; END LOOP; FOR t,k IN SELECT * FROM (VALUES('round_player_stats','roundPlayer'),('round_team_stats','roundTeam'),('map_session_player_stats','mapPlayer'),('map_session_team_stats','mapTeam'),('game_session_player_stats','gamePlayer'),('game_session_team_stats','gameTeam')) v LOOP IF jsonb_typeof(p_payload->k) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Conjunto ausente: %',k; END IF; SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->k) r WHERE (r->>'game_session_id') IS NULL OR NOT ((r->>'game_session_id')::uuid=ANY(p_sessions)) OR r->>'stats_version' IS DISTINCT FROM 'DEA-STATS-1.0') INTO bad; IF bad THEN RAISE EXCEPTION 'Escopo ou versão inválida em %',k; END IF; EXECUTE format('DELETE FROM public.%I WHERE game_session_id=ANY($1)',t) USING p_sessions; SELECT string_agg(quote_ident(attname),',' ORDER BY attnum) INTO cols FROM pg_attribute WHERE attrelid=('public.'||t)::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN ('id','calculated_at'); EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_recordset(NULL::public.%I,$1)',t,cols,cols,t) USING p_payload->k; END LOOP; FOR s IN SELECT x FROM unnest(p_sessions) x LOOP IF NOT EXISTS(SELECT 1 FROM public.game_session_player_stats WHERE game_session_id=s AND team='total') THEN RAISE EXCEPTION 'Sem jogadores consolidados'; END IF; IF EXISTS(SELECT 1 FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id WHERE m.game_session_id=s AND ((SELECT count(*) FROM public.round_team_stats st WHERE st.round_id=r.id)<>2 OR NOT EXISTS(SELECT 1 FROM public.round_player_stats st WHERE st.round_id=r.id))) THEN RAISE EXCEPTION 'Snapshots de partidas incompletos'; END IF; IF EXISTS(SELECT 1 FROM public.map_sessions m WHERE m.game_session_id=s AND EXISTS(SELECT 1 FROM public.rounds r WHERE r.map_session_id=m.id) AND ((SELECT count(*) FROM public.map_session_team_stats st WHERE st.map_session_id=m.id)<>2 OR NOT EXISTS(SELECT 1 FROM public.map_session_player_stats st WHERE st.map_session_id=m.id AND team='total'))) THEN RAISE EXCEPTION 'Snapshots de mapas incompletos'; END IF; IF (SELECT count(*) FROM public.game_session_team_stats WHERE game_session_id=s)<>2 THEN RAISE EXCEPTION 'Equipes da noite incompletas'; END IF; UPDATE public.game_sessions SET snapshot_source_revision=source_revision WHERE id=s; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,source_revision) SELECT s,p_actor,'snapshots_replaced',source_revision FROM public.game_sessions WHERE id=s; END LOOP; END $_$;


--
-- Name: dea_row_session(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dea_row_session(p_table text, p_row jsonb) RETURNS uuid
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$ DECLARE s uuid; BEGIN IF p_table='game_sessions' THEN RETURN (p_row->>'id')::uuid; END IF; IF p_row->>'game_session_id' IS NOT NULL THEN RETURN (p_row->>'game_session_id')::uuid; END IF; IF p_row->>'map_session_id' IS NOT NULL THEN SELECT game_session_id INTO s FROM public.map_sessions WHERE id=(p_row->>'map_session_id')::uuid; END IF; IF s IS NULL AND p_row->>'round_id' IS NOT NULL THEN SELECT m.game_session_id INTO s FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id WHERE r.id=(p_row->>'round_id')::uuid; END IF; IF s IS NULL AND p_row->>'source_file_id' IS NOT NULL THEN SELECT game_session_id INTO s FROM public.source_files WHERE id=(p_row->>'source_file_id')::uuid; END IF; RETURN s; END $$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;


--
-- Name: improvement_history_append_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.improvement_history_append_only() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ BEGIN RAISE EXCEPTION 'Append only'; END $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: dea_night_operations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dea_night_operations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid NOT NULL,
    actor_user_id uuid NOT NULL,
    operation text NOT NULL,
    status text DEFAULT 'running'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: dea_operation_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dea_operation_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid NOT NULL,
    actor_user_id uuid NOT NULL,
    operation text NOT NULL,
    old_status text,
    new_status text,
    reason text,
    source_revision bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: game_session_closures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_session_closures (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid,
    status public.session_closure_status,
    closed_by uuid,
    closed_at timestamp with time zone,
    reopened_by uuid,
    reopened_at timestamp with time zone,
    stats_version text,
    reopen_reason text
);


--
-- Name: game_session_player_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_session_player_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid NOT NULL,
    player_id uuid NOT NULL,
    team public.stats_team_scope NOT NULL,
    rounds_played integer DEFAULT 0 NOT NULL,
    rounds_won integer DEFAULT 0 NOT NULL,
    rounds_lost integer DEFAULT 0 NOT NULL,
    rounds_draw integer DEFAULT 0 NOT NULL,
    maps_played integer DEFAULT 0 NOT NULL,
    victory integer DEFAULT 0 NOT NULL,
    victory_bonus integer DEFAULT 0 NOT NULL,
    kills integer DEFAULT 0 NOT NULL,
    deaths integer DEFAULT 0 NOT NULL,
    team_kills integer DEFAULT 0 NOT NULL,
    tick_score integer DEFAULT 0 NOT NULL,
    captures integer DEFAULT 0 NOT NULL,
    capblocks integer DEFAULT 0 NOT NULL,
    conquests integer DEFAULT 0 NOT NULL,
    kd numeric(12,4) DEFAULT 0 NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    ranking_position integer,
    ranking_points integer,
    calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    stats_version text NOT NULL
);


--
-- Name: game_session_recaps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_session_recaps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid,
    stats_version text
);


--
-- Name: game_session_team_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_session_team_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid NOT NULL,
    team public.stats_team NOT NULL,
    rounds integer DEFAULT 0 NOT NULL,
    rounds_won integer DEFAULT 0 NOT NULL,
    rounds_lost integer DEFAULT 0 NOT NULL,
    rounds_draw integer DEFAULT 0 NOT NULL,
    kills integer DEFAULT 0 NOT NULL,
    deaths integer DEFAULT 0 NOT NULL,
    team_kills integer DEFAULT 0 NOT NULL,
    captures integer DEFAULT 0 NOT NULL,
    capblocks integer DEFAULT 0 NOT NULL,
    conquests integer DEFAULT 0 NOT NULL,
    tick_score integer DEFAULT 0 NOT NULL,
    calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    stats_version text NOT NULL
);


--
-- Name: game_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_date date,
    source_revision bigint DEFAULT 0 NOT NULL,
    snapshot_source_revision bigint DEFAULT 0 NOT NULL
);


--
-- Name: manual_bonuses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.manual_bonuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    round_id uuid
);


--
-- Name: map_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.map_images (
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: map_round_conquerors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.map_round_conquerors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    round_id uuid
);


--
-- Name: map_session_player_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.map_session_player_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    map_session_id uuid NOT NULL,
    game_session_id uuid NOT NULL,
    player_id uuid NOT NULL,
    team public.stats_team_scope NOT NULL,
    rounds_played integer DEFAULT 0 NOT NULL,
    rounds_won integer DEFAULT 0 NOT NULL,
    rounds_lost integer DEFAULT 0 NOT NULL,
    rounds_draw integer DEFAULT 0 NOT NULL,
    victory integer DEFAULT 0 NOT NULL,
    victory_bonus integer DEFAULT 0 NOT NULL,
    kills integer DEFAULT 0 NOT NULL,
    deaths integer DEFAULT 0 NOT NULL,
    team_kills integer DEFAULT 0 NOT NULL,
    tick_score integer DEFAULT 0 NOT NULL,
    captures integer DEFAULT 0 NOT NULL,
    capblocks integer DEFAULT 0 NOT NULL,
    conquests integer DEFAULT 0 NOT NULL,
    kd numeric(12,4) DEFAULT 0 NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    stats_version text NOT NULL
);


--
-- Name: map_session_team_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.map_session_team_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    map_session_id uuid NOT NULL,
    game_session_id uuid NOT NULL,
    team public.stats_team NOT NULL,
    rounds integer DEFAULT 0 NOT NULL,
    rounds_won integer DEFAULT 0 NOT NULL,
    rounds_lost integer DEFAULT 0 NOT NULL,
    rounds_draw integer DEFAULT 0 NOT NULL,
    kills integer DEFAULT 0 NOT NULL,
    deaths integer DEFAULT 0 NOT NULL,
    team_kills integer DEFAULT 0 NOT NULL,
    captures integer DEFAULT 0 NOT NULL,
    capblocks integer DEFAULT 0 NOT NULL,
    conquests integer DEFAULT 0 NOT NULL,
    tick_score integer DEFAULT 0 NOT NULL,
    calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    stats_version text NOT NULL
);


--
-- Name: map_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.map_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid
);


--
-- Name: maps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.maps (
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: military_avatars; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.military_avatars (
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: player_avatars; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.player_avatars (
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: players; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.players (
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: round_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.round_events (
    id bigint NOT NULL,
    round_id uuid,
    source_file_id uuid
);


--
-- Name: round_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.round_events ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.round_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: round_player_participation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.round_player_participation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    round_id uuid,
    player_id uuid,
    team text,
    team_at_end text,
    team_at_win text,
    participated boolean
);


--
-- Name: round_player_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.round_player_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    round_id uuid NOT NULL,
    map_session_id uuid NOT NULL,
    game_session_id uuid NOT NULL,
    player_id uuid NOT NULL,
    team_at_start public.stats_team,
    team_at_end public.stats_team,
    result public.stats_result NOT NULL,
    kills integer DEFAULT 0 NOT NULL,
    deaths integer DEFAULT 0 NOT NULL,
    team_kills integer DEFAULT 0 NOT NULL,
    kd numeric(12,4) DEFAULT 0 NOT NULL,
    captures integer DEFAULT 0 NOT NULL,
    capblocks integer DEFAULT 0 NOT NULL,
    conquests integer DEFAULT 0 NOT NULL,
    victory integer DEFAULT 0 NOT NULL,
    victory_bonus integer DEFAULT 0 NOT NULL,
    tick_score integer DEFAULT 0 NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    stats_version text NOT NULL
);


--
-- Name: round_team_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.round_team_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    round_id uuid NOT NULL,
    map_session_id uuid NOT NULL,
    game_session_id uuid NOT NULL,
    team public.stats_team NOT NULL,
    result public.stats_result NOT NULL,
    players integer DEFAULT 0 NOT NULL,
    tick_score integer DEFAULT 0 NOT NULL,
    calculated_at timestamp with time zone DEFAULT now() NOT NULL,
    stats_version text NOT NULL
);


--
-- Name: rounds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rounds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    map_session_id uuid,
    winner_team text
);


--
-- Name: source_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.source_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    game_session_id uuid,
    map_session_id uuid
);


--
-- Name: unrecognized_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.unrecognized_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_file_id uuid
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    user_id uuid,
    role public.app_role
);


--
-- Name: weapons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.weapons (
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: dea_night_operations dea_night_operations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dea_night_operations
    ADD CONSTRAINT dea_night_operations_pkey PRIMARY KEY (id);


--
-- Name: dea_operation_history dea_operation_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dea_operation_history
    ADD CONSTRAINT dea_operation_history_pkey PRIMARY KEY (id);


--
-- Name: game_session_closures game_session_closures_game_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_closures
    ADD CONSTRAINT game_session_closures_game_session_id_key UNIQUE (game_session_id);


--
-- Name: game_session_closures game_session_closures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_closures
    ADD CONSTRAINT game_session_closures_pkey PRIMARY KEY (id);


--
-- Name: game_session_player_stats game_session_player_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_player_stats
    ADD CONSTRAINT game_session_player_stats_pkey PRIMARY KEY (id);


--
-- Name: game_session_player_stats game_session_player_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_player_stats
    ADD CONSTRAINT game_session_player_stats_unique UNIQUE (game_session_id, player_id, team);


--
-- Name: game_session_recaps game_session_recaps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_recaps
    ADD CONSTRAINT game_session_recaps_pkey PRIMARY KEY (id);


--
-- Name: game_session_team_stats game_session_team_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_team_stats
    ADD CONSTRAINT game_session_team_stats_pkey PRIMARY KEY (id);


--
-- Name: game_session_team_stats game_session_team_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_team_stats
    ADD CONSTRAINT game_session_team_stats_unique UNIQUE (game_session_id, team);


--
-- Name: game_sessions game_sessions_game_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_sessions
    ADD CONSTRAINT game_sessions_game_date_key UNIQUE (game_date);


--
-- Name: game_sessions game_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_sessions
    ADD CONSTRAINT game_sessions_pkey PRIMARY KEY (id);


--
-- Name: manual_bonuses manual_bonuses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manual_bonuses
    ADD CONSTRAINT manual_bonuses_pkey PRIMARY KEY (id);


--
-- Name: map_images map_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_images
    ADD CONSTRAINT map_images_pkey PRIMARY KEY (id);


--
-- Name: map_round_conquerors map_round_conquerors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_round_conquerors
    ADD CONSTRAINT map_round_conquerors_pkey PRIMARY KEY (id);


--
-- Name: map_session_player_stats map_session_player_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_player_stats
    ADD CONSTRAINT map_session_player_stats_pkey PRIMARY KEY (id);


--
-- Name: map_session_player_stats map_session_player_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_player_stats
    ADD CONSTRAINT map_session_player_stats_unique UNIQUE (map_session_id, player_id, team);


--
-- Name: map_session_team_stats map_session_team_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_team_stats
    ADD CONSTRAINT map_session_team_stats_pkey PRIMARY KEY (id);


--
-- Name: map_session_team_stats map_session_team_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_team_stats
    ADD CONSTRAINT map_session_team_stats_unique UNIQUE (map_session_id, team);


--
-- Name: map_sessions map_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_sessions
    ADD CONSTRAINT map_sessions_pkey PRIMARY KEY (id);


--
-- Name: maps maps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.maps
    ADD CONSTRAINT maps_pkey PRIMARY KEY (id);


--
-- Name: military_avatars military_avatars_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.military_avatars
    ADD CONSTRAINT military_avatars_pkey PRIMARY KEY (id);


--
-- Name: player_avatars player_avatars_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.player_avatars
    ADD CONSTRAINT player_avatars_pkey PRIMARY KEY (id);


--
-- Name: players players_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.players
    ADD CONSTRAINT players_pkey PRIMARY KEY (id);


--
-- Name: round_events round_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_events
    ADD CONSTRAINT round_events_pkey PRIMARY KEY (id);


--
-- Name: round_player_participation round_player_participation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_participation
    ADD CONSTRAINT round_player_participation_pkey PRIMARY KEY (id);


--
-- Name: round_player_stats round_player_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_stats
    ADD CONSTRAINT round_player_stats_pkey PRIMARY KEY (id);


--
-- Name: round_player_stats round_player_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_stats
    ADD CONSTRAINT round_player_stats_unique UNIQUE (round_id, player_id);


--
-- Name: round_team_stats round_team_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_team_stats
    ADD CONSTRAINT round_team_stats_pkey PRIMARY KEY (id);


--
-- Name: round_team_stats round_team_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_team_stats
    ADD CONSTRAINT round_team_stats_unique UNIQUE (round_id, team);


--
-- Name: rounds rounds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rounds
    ADD CONSTRAINT rounds_pkey PRIMARY KEY (id);


--
-- Name: source_files source_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.source_files
    ADD CONSTRAINT source_files_pkey PRIMARY KEY (id);


--
-- Name: unrecognized_events unrecognized_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unrecognized_events
    ADD CONSTRAINT unrecognized_events_pkey PRIMARY KEY (id);


--
-- Name: weapons weapons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weapons
    ADD CONSTRAINT weapons_pkey PRIMARY KEY (id);


--
-- Name: dea_one_running_operation; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX dea_one_running_operation ON public.dea_night_operations USING btree (game_session_id) WHERE (status = 'running'::text);


--
-- Name: idx_gsps_player; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gsps_player ON public.game_session_player_stats USING btree (player_id);


--
-- Name: idx_gsps_score; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gsps_score ON public.game_session_player_stats USING btree (game_session_id, score DESC);


--
-- Name: idx_msps_game_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_msps_game_session ON public.map_session_player_stats USING btree (game_session_id);


--
-- Name: idx_msps_player; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_msps_player ON public.map_session_player_stats USING btree (player_id);


--
-- Name: idx_msps_score; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_msps_score ON public.map_session_player_stats USING btree (map_session_id, score DESC);


--
-- Name: idx_msts_game_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_msts_game_session ON public.map_session_team_stats USING btree (game_session_id);


--
-- Name: idx_rps_game_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rps_game_session ON public.round_player_stats USING btree (game_session_id);


--
-- Name: idx_rps_map_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rps_map_session ON public.round_player_stats USING btree (map_session_id);


--
-- Name: idx_rps_player; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rps_player ON public.round_player_stats USING btree (player_id);


--
-- Name: idx_rts_game_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rts_game_session ON public.round_team_stats USING btree (game_session_id);


--
-- Name: idx_rts_map_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rts_map_session ON public.round_team_stats USING btree (map_session_id);


--
-- Name: game_session_player_stats dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_player_stats FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: game_session_recaps dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_recaps FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: game_session_team_stats dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_team_stats FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: game_sessions dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_sessions FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: manual_bonuses dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.manual_bonuses FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: map_round_conquerors dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_round_conquerors FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: map_session_player_stats dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_session_player_stats FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: map_session_team_stats dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_session_team_stats FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: map_sessions dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_sessions FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: round_events dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_events FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: round_player_participation dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_player_participation FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: round_player_stats dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_player_stats FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: round_team_stats dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_team_stats FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: rounds dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.rounds FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: source_files dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.source_files FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: unrecognized_events dea_guard_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.unrecognized_events FOR EACH ROW EXECUTE FUNCTION public.dea_guard_night_write();


--
-- Name: dea_operation_history dea_history_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_history_append_only BEFORE DELETE OR UPDATE ON public.dea_operation_history FOR EACH ROW EXECUTE FUNCTION public.improvement_history_append_only();


--
-- Name: game_session_closures dea_validate_closure; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER dea_validate_closure BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_closures FOR EACH ROW EXECUTE FUNCTION public.dea_guard_daily_closure();


--
-- Name: dea_night_operations dea_night_operations_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dea_night_operations
    ADD CONSTRAINT dea_night_operations_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id);


--
-- Name: game_session_closures game_session_closures_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_closures
    ADD CONSTRAINT game_session_closures_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id);


--
-- Name: game_session_player_stats game_session_player_stats_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_player_stats
    ADD CONSTRAINT game_session_player_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id) ON DELETE CASCADE;


--
-- Name: game_session_player_stats game_session_player_stats_player_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_player_stats
    ADD CONSTRAINT game_session_player_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;


--
-- Name: game_session_team_stats game_session_team_stats_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_session_team_stats
    ADD CONSTRAINT game_session_team_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id) ON DELETE CASCADE;


--
-- Name: map_session_player_stats map_session_player_stats_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_player_stats
    ADD CONSTRAINT map_session_player_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id) ON DELETE CASCADE;


--
-- Name: map_session_player_stats map_session_player_stats_map_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_player_stats
    ADD CONSTRAINT map_session_player_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES public.map_sessions(id) ON DELETE CASCADE;


--
-- Name: map_session_player_stats map_session_player_stats_player_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_player_stats
    ADD CONSTRAINT map_session_player_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;


--
-- Name: map_session_team_stats map_session_team_stats_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_team_stats
    ADD CONSTRAINT map_session_team_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id) ON DELETE CASCADE;


--
-- Name: map_session_team_stats map_session_team_stats_map_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_session_team_stats
    ADD CONSTRAINT map_session_team_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES public.map_sessions(id) ON DELETE CASCADE;


--
-- Name: map_sessions map_sessions_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.map_sessions
    ADD CONSTRAINT map_sessions_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id);


--
-- Name: round_player_stats round_player_stats_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_stats
    ADD CONSTRAINT round_player_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id) ON DELETE CASCADE;


--
-- Name: round_player_stats round_player_stats_map_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_stats
    ADD CONSTRAINT round_player_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES public.map_sessions(id) ON DELETE CASCADE;


--
-- Name: round_player_stats round_player_stats_player_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_stats
    ADD CONSTRAINT round_player_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;


--
-- Name: round_player_stats round_player_stats_round_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_player_stats
    ADD CONSTRAINT round_player_stats_round_id_fkey FOREIGN KEY (round_id) REFERENCES public.rounds(id) ON DELETE CASCADE;


--
-- Name: round_team_stats round_team_stats_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_team_stats
    ADD CONSTRAINT round_team_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id) ON DELETE CASCADE;


--
-- Name: round_team_stats round_team_stats_map_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_team_stats
    ADD CONSTRAINT round_team_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES public.map_sessions(id) ON DELETE CASCADE;


--
-- Name: round_team_stats round_team_stats_round_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.round_team_stats
    ADD CONSTRAINT round_team_stats_round_id_fkey FOREIGN KEY (round_id) REFERENCES public.rounds(id) ON DELETE CASCADE;


--
-- Name: rounds rounds_map_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rounds
    ADD CONSTRAINT rounds_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES public.map_sessions(id);


--
-- Name: source_files source_files_game_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.source_files
    ADD CONSTRAINT source_files_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES public.game_sessions(id);


--
-- Name: game_sessions Admins create sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins create sessions" ON public.game_sessions FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: game_sessions Admins delete sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins delete sessions" ON public.game_sessions FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: game_sessions Admins edit sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins edit sessions" ON public.game_sessions FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: dea_night_operations Admins read night operations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read night operations" ON public.dea_night_operations FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: dea_operation_history Admins read operation history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read operation history" ON public.dea_operation_history FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: game_sessions Authenticated read sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated read sessions" ON public.game_sessions FOR SELECT TO authenticated USING (true);


--
-- Name: game_session_player_stats Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.game_session_player_stats FOR SELECT TO anon, authenticated USING (true);


--
-- Name: game_session_team_stats Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.game_session_team_stats FOR SELECT TO anon, authenticated USING (true);


--
-- Name: game_sessions Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.game_sessions FOR SELECT TO anon USING (true);


--
-- Name: map_session_player_stats Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.map_session_player_stats FOR SELECT TO anon, authenticated USING (true);


--
-- Name: map_session_team_stats Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.map_session_team_stats FOR SELECT TO anon, authenticated USING (true);


--
-- Name: round_player_stats Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.round_player_stats FOR SELECT TO anon, authenticated USING (true);


--
-- Name: round_team_stats Public Read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public Read" ON public.round_team_stats FOR SELECT TO anon, authenticated USING (true);


--
-- Name: dea_night_operations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dea_night_operations ENABLE ROW LEVEL SECURITY;

--
-- Name: dea_operation_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dea_operation_history ENABLE ROW LEVEL SECURITY;

--
-- Name: game_session_player_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.game_session_player_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: game_session_team_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.game_session_team_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: game_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: map_session_player_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.map_session_player_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: map_session_team_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.map_session_team_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: round_player_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.round_player_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: round_team_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.round_team_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: FUNCTION dea_assert_night_mutable(p_session uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.dea_assert_night_mutable(p_session uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.dea_assert_night_mutable(p_session uuid) TO service_role;


--
-- Name: FUNCTION dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text) TO service_role;


--
-- Name: FUNCTION dea_finish_night_operation(p_operation uuid, p_succeeded boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.dea_finish_night_operation(p_operation uuid, p_succeeded boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.dea_finish_night_operation(p_operation uuid, p_succeeded boolean) TO service_role;


--
-- Name: FUNCTION dea_guard_daily_closure(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.dea_guard_daily_closure() FROM PUBLIC;


--
-- Name: FUNCTION dea_guard_night_write(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.dea_guard_night_write() FROM PUBLIC;


--
-- Name: FUNCTION dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid) TO service_role;

ALTER TABLE public.map_sessions ADD COLUMN map_id uuid REFERENCES public.maps(id); -- fixture: exists in production
GRANT USAGE ON SCHEMA public TO service_role; GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role; -- fixture: production service_role default
