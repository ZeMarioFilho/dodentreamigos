-- Public reads are limited to history represented by existing daily snapshots.
-- No historical records, snapshot calculations or write policies are changed.
DROP POLICY "Authenticated read sessions" ON public.game_sessions;
ALTER POLICY "Public Read" ON public.game_sessions TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.game_session_player_stats s
  WHERE s.game_session_id = game_sessions.id AND s.team = 'total'
));
CREATE POLICY "Admins read sessions" ON public.game_sessions FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

ALTER POLICY "Public Read" ON public.map_sessions TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.game_session_player_stats s
  WHERE s.game_session_id = map_sessions.game_session_id AND s.team = 'total'
));

ALTER POLICY "Public Read" ON public.rounds TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.round_player_stats s WHERE s.round_id = rounds.id
));

ALTER POLICY "Public Read" ON public.round_player_participation TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.round_player_stats s
  WHERE s.round_id = round_player_participation.round_id
    AND s.player_id = round_player_participation.player_id
));

-- Public humiliation rankings need only melee kills, not chat or technical logs.
-- The object-shape guard also prevents future metadata fields from leaking.
ALTER POLICY "Public Read" ON public.round_events TO anon, authenticated
USING (
  event_type = 'Kill'
  AND jsonb_typeof(metadata) = 'object'
  AND metadata - 'weapon' = '{}'::jsonb
  AND metadata->>'weapon' IN ('punch','spade','shovel','amerknife','knife','gerknife')
  AND EXISTS (SELECT 1 FROM public.round_player_stats s WHERE s.round_id = round_events.round_id)
);

-- Normalize SELECT only, including pre-existing column grants.
-- Administrator server functions keep service_role access; write grants stay intact.
DO $$
DECLARE t text; cols text;
BEGIN
  FOREACH t IN ARRAY ARRAY['game_sessions','map_sessions','rounds','round_events','round_player_participation'] LOOP
    EXECUTE format('REVOKE SELECT ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
    SELECT string_agg(quote_ident(attname), ',' ORDER BY attnum) INTO cols
    FROM pg_attribute WHERE attrelid=('public.'||t)::regclass AND attnum>0 AND NOT attisdropped;
    EXECUTE format('REVOKE SELECT (%s) ON TABLE public.%I FROM PUBLIC, anon, authenticated', cols, t);
  END LOOP;
END $$;
GRANT SELECT (id, game_date, started_at, ended_at) ON public.game_sessions TO anon, authenticated;
GRANT SELECT (id, game_session_id, map_id, sequence_number) ON public.map_sessions TO anon, authenticated;
GRANT SELECT (id, map_session_id, round_number, started_at, ended_at, status, winner_team) ON public.rounds TO anon, authenticated;
GRANT SELECT (id, round_id, player_id, target_player_id, event_type, metadata) ON public.round_events TO anon, authenticated;
GRANT SELECT (id, round_id, player_id, team_at_win) ON public.round_player_participation TO anon, authenticated;

DO $$
DECLARE t text; r text;
BEGIN
  FOREACH t IN ARRAY ARRAY['game_sessions','map_sessions','rounds','round_events','round_player_participation'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=('public.'||t)::regclass AND relrowsecurity) THEN
      RAISE EXCEPTION 'Row protection missing for %',t;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND cmd IN ('ALL','SELECT') AND qual IN ('true','(true)')) THEN
      RAISE EXCEPTION 'Unrestricted read policy remains for %',t;
    END IF;
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_table_privilege(r,'public.'||t,'SELECT') THEN
        RAISE EXCEPTION 'Unrestricted column access remains for % on %',r,t;
      END IF;
      IF NOT has_column_privilege(r,'public.'||t,'id','SELECT') THEN
        RAISE EXCEPTION 'Public identifier unavailable for % on %',r,t;
      END IF;
    END LOOP;
    IF NOT has_table_privilege('service_role','public.'||t,'SELECT') THEN
      RAISE EXCEPTION 'Administrator server read unavailable on %',t;
    END IF;
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_column_privilege(r,'public.game_sessions','notes','SELECT')
      OR has_column_privilege(r,'public.round_events','raw_line','SELECT')
      OR has_column_privilege(r,'public.round_events','source_file_id','SELECT') THEN
      RAISE EXCEPTION 'Internal metadata remains readable by %',r;
    END IF;
  END LOOP;
END $$;