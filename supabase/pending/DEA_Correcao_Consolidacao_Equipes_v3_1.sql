-- PENDING REVIEW v3: explicit least-privilege ACLs; only allies/axis are statistical teams. Do not apply without separate authorization.
-- Dependencies: snapshot schema 20260914 + daily integrity 20261030.
-- Does not modify monthly v6/v1 or daily closure requirements. Normalizes RPC ACL to its versioned service-role-only contract.
-- v3.1: identical to v3 plus a final read-only postcondition block (ownership, MAINTAIN, TRUNCATE/DELETE via memberships, function security/EXECUTE). Do not apply without separate authorization.
BEGIN;
CREATE TABLE public.daily_snapshot_diagnostics (
  game_session_id uuid PRIMARY KEY REFERENCES public.game_sessions(id),
  diagnostics jsonb NOT NULL CHECK (jsonb_typeof(diagnostics)='array'),
  source_revision bigint NOT NULL,
  stats_version text NOT NULL,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Clear table ACLs inherited from default privileges before allowlisted grants.
REVOKE ALL PRIVILEGES ON TABLE public.daily_snapshot_diagnostics FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.daily_snapshot_diagnostics TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.daily_snapshot_diagnostics TO service_role;
ALTER TABLE public.daily_snapshot_diagnostics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read daily diagnostics" ON public.daily_snapshot_diagnostics
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE FUNCTION public.dea_diagnostic_updated_at() RETURNS trigger LANGUAGE plpgsql
  SET search_path=public AS $$ BEGIN NEW.updated_at:=now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.dea_diagnostic_updated_at() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER dea_diagnostic_timestamp BEFORE UPDATE ON public.daily_snapshot_diagnostics
  FOR EACH ROW EXECUTE FUNCTION public.dea_diagnostic_updated_at();
CREATE FUNCTION public.dea_guard_diagnostic_write() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF TG_OP<>'INSERT' THEN PERFORM public.dea_assert_night_mutable(OLD.game_session_id); END IF;
  IF TG_OP<>'DELETE' THEN PERFORM public.dea_assert_night_mutable(NEW.game_session_id); END IF;
  IF TG_OP='UPDATE' AND NEW.game_session_id IS DISTINCT FROM OLD.game_session_id THEN RAISE EXCEPTION 'Identidade do diagnóstico imutável'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.dea_guard_diagnostic_write() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.dea_guard_diagnostic_write() TO service_role;
CREATE TRIGGER dea_guard_write BEFORE INSERT OR UPDATE OR DELETE ON public.daily_snapshot_diagnostics
  FOR EACH ROW EXECUTE FUNCTION public.dea_guard_diagnostic_write();

CREATE FUNCTION public.dea_validate_daily_snapshots(s uuid, supplied jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE t text; bad boolean; diagnostic_rows jsonb;
BEGIN
  -- Validate every relationship, including individually valid but cross-linked IDs.
  FOREACH t IN ARRAY ARRAY['round_player_stats','round_team_stats'] LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I st LEFT JOIN public.rounds r ON r.id=st.round_id LEFT JOIN public.map_sessions m ON m.id=r.map_session_id WHERE st.game_session_id=$1 AND (r.id IS NULL OR st.map_session_id IS DISTINCT FROM r.map_session_id OR st.game_session_id IS DISTINCT FROM m.game_session_id))',t) INTO bad USING s;
    IF bad THEN RAISE EXCEPTION 'Relacionamento de rodada inválido em %',t; END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY['map_session_player_stats','map_session_team_stats'] LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I st LEFT JOIN public.map_sessions m ON m.id=st.map_session_id WHERE st.game_session_id=$1 AND (m.id IS NULL OR st.game_session_id IS DISTINCT FROM m.game_session_id))',t) INTO bad USING s;
    IF bad THEN RAISE EXCEPTION 'Relacionamento de mapa inválido em %',t; END IF;
  END LOOP;
  -- Exact active participation coverage: empty rounds allowed; no invented players.
  IF EXISTS (
    WITH expected AS (
      SELECT p.round_id,p.player_id,
        CASE WHEN coalesce(p.team_at_win::text,p.team_at_end::text,p.team::text) IN ('allies','axis')
          THEN coalesce(p.team_at_win::text,p.team_at_end::text,p.team::text) END team
      FROM public.round_player_participation p JOIN public.rounds r ON r.id=p.round_id
      JOIN public.map_sessions m ON m.id=r.map_session_id
      WHERE m.game_session_id=s AND p.participated IS DISTINCT FROM false
    ), actual AS (SELECT round_id,player_id,team_at_end::text team FROM public.round_player_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual)
      UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Participação individual divergente da origem'; END IF;
  -- Statistical identity excludes spectator/unknown; individual rows remain in total scope.
  -- Team identity is the union of allies/axis final participation and reliable winner.
  IF EXISTS (
    WITH expected AS (
      SELECT round_id,team_at_end::text team FROM public.round_player_stats WHERE game_session_id=s AND team_at_end::text IN ('allies','axis')
      UNION SELECT r.id,r.winner_team::text FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id
        WHERE m.game_session_id=s AND r.winner_team::text IN ('allies','axis')
    ), actual AS (SELECT round_id,team::text team FROM public.round_team_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual)
      UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Equipe ausente ou artificial na rodada'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.round_team_stats st JOIN public.rounds r ON r.id=st.round_id
    WHERE st.game_session_id=s AND (
      st.players IS DISTINCT FROM (SELECT count(*) FROM public.round_player_stats p WHERE p.round_id=st.round_id AND p.team_at_end=st.team)
      OR st.result::text IS DISTINCT FROM CASE WHEN r.winner_team::text IN ('allies','axis') THEN CASE WHEN r.winner_team::text=st.team::text THEN 'win' ELSE 'loss' END ELSE 'draw' END
      OR st.tick_score IS DISTINCT FROM coalesce(CASE WHEN st.team::text='allies' THEN r.allies_tickpoints ELSE r.axis_tickpoints END,0)
      OR (st.players=0 AND (r.winner_team::text IS DISTINCT FROM st.team::text OR st.result::text<>'win'))
    )
  ) THEN RAISE EXCEPTION 'Quantidade, resultado ou tick score da equipe incoerente'; END IF;
  IF EXISTS (
    WITH contributions AS (
      SELECT map_session_id,game_session_id,team,1::bigint rounds,
        (result::text='win')::int::bigint rounds_won,(result::text='loss')::int::bigint rounds_lost,(result::text='draw')::int::bigint rounds_draw,
        0::bigint kills,0::bigint deaths,0::bigint team_kills,0::bigint captures,0::bigint capblocks,0::bigint conquests,tick_score::bigint
      FROM public.round_team_stats WHERE game_session_id=s
      UNION ALL SELECT map_session_id,game_session_id,team_at_end,0,0,0,0,kills,deaths,team_kills,captures,capblocks,conquests,0
      FROM public.round_player_stats WHERE game_session_id=s AND team_at_end::text IN ('allies','axis')
    ), expected AS (SELECT map_session_id,game_session_id,team,sum(rounds) rounds,sum(rounds_won) rounds_won,sum(rounds_lost) rounds_lost,sum(rounds_draw) rounds_draw,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(tick_score) tick_score FROM contributions GROUP BY map_session_id,game_session_id,team),
    actual AS (SELECT map_session_id,game_session_id,team,rounds,rounds_won,rounds_lost,rounds_draw,kills,deaths,team_kills,captures,capblocks,conquests,tick_score FROM public.map_session_team_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Equipes ou totais do mapa divergentes'; END IF;
  IF EXISTS (
    WITH expected AS (SELECT game_session_id,team,sum(rounds) rounds,sum(rounds_won) rounds_won,sum(rounds_lost) rounds_lost,sum(rounds_draw) rounds_draw,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(tick_score) tick_score FROM public.map_session_team_stats WHERE game_session_id=s GROUP BY game_session_id,team),
    actual AS (SELECT game_session_id,team,rounds,rounds_won,rounds_lost,rounds_draw,kills,deaths,team_kills,captures,capblocks,conquests,tick_score FROM public.game_session_team_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Equipes ou totais da sessão divergentes'; END IF;
  IF EXISTS (
    WITH scoped AS (SELECT p.*,v.team FROM public.round_player_stats p CROSS JOIN LATERAL
      (SELECT 'total'::public.stats_team_scope team UNION ALL SELECT CASE p.team_at_end::text WHEN 'allies' THEN 'allies'::public.stats_team_scope WHEN 'axis' THEN 'axis'::public.stats_team_scope END WHERE p.team_at_end::text IN ('allies','axis')) v WHERE p.game_session_id=s),
    expected AS (SELECT map_session_id,player_id,team,count(DISTINCT round_id) rounds_played,count(*) FILTER(WHERE result::text='win') rounds_won,count(*) FILTER(WHERE result::text='loss') rounds_lost,count(*) FILTER(WHERE result::text='draw') rounds_draw,sum(victory) victory,sum(victory_bonus) victory_bonus,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(tick_score) tick_score,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(score) score,round(CASE WHEN sum(deaths)=0 THEN sum(kills)::numeric ELSE sum(kills)::numeric/sum(deaths) END,4) kd FROM scoped GROUP BY map_session_id,player_id,team),
    actual AS (SELECT map_session_id,player_id,team,rounds_played,rounds_won,rounds_lost,rounds_draw,victory,victory_bonus,kills,deaths,team_kills,tick_score,captures,capblocks,conquests,score,kd FROM public.map_session_player_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Agregação individual divergente: map_session_player_stats'; END IF;
  IF EXISTS (
    WITH scoped AS (SELECT p.*,v.team FROM public.round_player_stats p CROSS JOIN LATERAL
      (SELECT 'total'::public.stats_team_scope team UNION ALL SELECT CASE p.team_at_end::text WHEN 'allies' THEN 'allies'::public.stats_team_scope WHEN 'axis' THEN 'axis'::public.stats_team_scope END WHERE p.team_at_end::text IN ('allies','axis')) v WHERE p.game_session_id=s),
    expected AS (SELECT game_session_id,player_id,team,count(DISTINCT round_id) rounds_played,count(*) FILTER(WHERE result::text='win') rounds_won,count(*) FILTER(WHERE result::text='loss') rounds_lost,count(*) FILTER(WHERE result::text='draw') rounds_draw,count(DISTINCT map_session_id) maps_played,sum(victory) victory,sum(victory_bonus) victory_bonus,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(tick_score) tick_score,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(score) score,round(CASE WHEN sum(deaths)=0 THEN sum(kills)::numeric ELSE sum(kills)::numeric/sum(deaths) END,4) kd FROM scoped GROUP BY game_session_id,player_id,team),
    actual AS (SELECT game_session_id,player_id,team,rounds_played,rounds_won,rounds_lost,rounds_draw,maps_played,victory,victory_bonus,kills,deaths,team_kills,tick_score,captures,capblocks,conquests,score,kd FROM public.game_session_player_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Agregação individual divergente: game_session_player_stats'; END IF;
  IF EXISTS (SELECT 1 FROM public.round_player_stats p JOIN public.rounds r ON r.id=p.round_id
    WHERE p.game_session_id=s AND p.result::text IS DISTINCT FROM
      CASE WHEN p.team_at_end IS NULL OR p.team_at_end::text NOT IN ('allies','axis') OR r.winner_team::text NOT IN ('allies','axis') OR r.winner_team IS NULL THEN 'draw'
        WHEN p.team_at_end::text=r.winner_team::text THEN 'win' ELSE 'loss' END)
  THEN RAISE EXCEPTION 'Resultado individual divergente da rodada'; END IF;
  -- Diagnostics are recomputed inside the transaction, never trusted as official browser input.
  WITH rd AS (
    SELECT 'round'::text scope,r.id "scopeId",s game_session_id,m.id map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.round_team_stats t WHERE t.round_id=r.id) THEN 'inconclusive'
        WHEN NOT EXISTS(SELECT 1 FROM public.round_player_stats p WHERE p.round_id=r.id)
          OR EXISTS(SELECT 1 FROM public.round_player_stats p WHERE p.round_id=r.id AND (p.team_at_end IS NULL OR p.team_at_end::text NOT IN ('allies','axis'))) THEN 'partial' ELSE 'complete' END status
    FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id WHERE m.game_session_id=s
  ), md AS (
    SELECT 'map'::text scope,m.id "scopeId",s game_session_id,m.id map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.map_session_team_stats t WHERE t.map_session_id=m.id) THEN 'inconclusive'
        WHEN EXISTS(SELECT 1 FROM rd WHERE rd.map_session_id=m.id AND rd.status<>'complete') THEN 'partial' ELSE 'complete' END status
    FROM public.map_sessions m WHERE m.game_session_id=s
  ), gd AS (
    SELECT 'game'::text scope,s "scopeId",s game_session_id,NULL::uuid map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.game_session_team_stats t WHERE t.game_session_id=s) THEN 'inconclusive'
        WHEN EXISTS(SELECT 1 FROM md WHERE status<>'complete') THEN 'partial' ELSE 'complete' END status
  ), all_d AS (SELECT * FROM rd UNION ALL SELECT * FROM md UNION ALL SELECT * FROM gd)
  SELECT jsonb_agg(to_jsonb(d)||jsonb_build_object('stats_version','DEA-STATS-1.0','reason',
    CASE WHEN status='complete' THEN 'Equipes identificadas e consolidadas.'
      WHEN status='inconclusive' THEN 'Nenhuma equipe identificável.'
      ELSE 'Participação ou partes do escopo não apuradas integralmente.' END) ORDER BY scope,"scopeId") INTO diagnostic_rows FROM all_d d;
  IF EXISTS (
    WITH expected AS (SELECT d->>'scope' scope,d->>'scopeId' id,d->>'status' status,d->>'map_session_id' map FROM jsonb_array_elements(diagnostic_rows) d),
    actual AS (SELECT d->>'scope' scope,d->>'scopeId' id,d->>'status' status,d->>'map_session_id' map FROM jsonb_array_elements(supplied) d WHERE d->>'game_session_id'=s::text)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Diagnósticos divergentes da consolidação'; END IF;
  RETURN diagnostic_rows;
END $$;
REVOKE ALL ON FUNCTION public.dea_validate_daily_snapshots(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
-- Internal invoker helper needs service-role execution; forbid standalone diagnostic persistence.
GRANT EXECUTE ON FUNCTION public.dea_validate_daily_snapshots(uuid,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[],p_payload jsonb,p_revisions jsonb,p_actor uuid) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$ DECLARE s uuid; t text; k text; cols text; bad boolean; diagnostic_rows jsonb; BEGIN IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; IF p_sessions IS NULL OR cardinality(p_sessions)=0 OR array_position(p_sessions,NULL) IS NOT NULL OR cardinality(p_sessions)<>(SELECT count(DISTINCT x) FROM unnest(p_sessions) x) THEN RAISE EXCEPTION 'Escopo vazio'; END IF; IF jsonb_typeof(p_payload->'diagnostics') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Diagnósticos ausentes'; END IF; IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'diagnostics') d WHERE d->>'game_session_id' IS NULL OR NOT ((d->>'game_session_id')::uuid=ANY(p_sessions)) OR d->>'stats_version' IS DISTINCT FROM 'DEA-STATS-1.0') THEN RAISE EXCEPTION 'Escopo ou versão inválida nos diagnósticos'; END IF; FOR s IN SELECT x FROM unnest(p_sessions) x ORDER BY x LOOP PERFORM public.dea_assert_night_mutable(s); IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=s AND status IN ('running','failed')) THEN RAISE EXCEPTION 'Origem em operação ou com falha pendente'; END IF; IF (p_revisions->>s::text)::bigint IS DISTINCT FROM (SELECT source_revision FROM public.game_sessions WHERE id=s) THEN RAISE EXCEPTION 'Origem alterada durante o cálculo; gere novamente'; END IF; END LOOP; FOR t,k IN SELECT * FROM (VALUES('round_player_stats','roundPlayer'),('round_team_stats','roundTeam'),('map_session_player_stats','mapPlayer'),('map_session_team_stats','mapTeam'),('game_session_player_stats','gamePlayer'),('game_session_team_stats','gameTeam')) v LOOP IF jsonb_typeof(p_payload->k) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Conjunto ausente: %',k; END IF; SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->k) r WHERE (r->>'game_session_id') IS NULL OR NOT ((r->>'game_session_id')::uuid=ANY(p_sessions)) OR r->>'stats_version' IS DISTINCT FROM 'DEA-STATS-1.0') INTO bad; IF bad THEN RAISE EXCEPTION 'Escopo ou versão inválida em %',k; END IF; EXECUTE format('DELETE FROM public.%I WHERE game_session_id=ANY($1)',t) USING p_sessions; SELECT string_agg(quote_ident(attname),',' ORDER BY attnum) INTO cols FROM pg_attribute WHERE attrelid=('public.'||t)::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN ('id','calculated_at'); EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_recordset(NULL::public.%I,$1)',t,cols,cols,t) USING p_payload->k; END LOOP; FOR s IN SELECT x FROM unnest(p_sessions) x LOOP
    diagnostic_rows:=public.dea_validate_daily_snapshots(s, p_payload->'diagnostics');
  INSERT INTO public.daily_snapshot_diagnostics(game_session_id,diagnostics,source_revision,stats_version)
    SELECT s,diagnostic_rows,source_revision,'DEA-STATS-1.0' FROM public.game_sessions WHERE id=s
    ON CONFLICT(game_session_id) DO UPDATE SET diagnostics=EXCLUDED.diagnostics,source_revision=EXCLUDED.source_revision,stats_version=EXCLUDED.stats_version,calculated_at=now();

    UPDATE public.game_sessions SET snapshot_source_revision=source_revision WHERE id=s;
    INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,source_revision)
      SELECT s,p_actor,'snapshots_replaced',source_revision FROM public.game_sessions WHERE id=s;
  END LOOP;
END $$;

-- CREATE OR REPLACE preserves prior ACLs: normalize the existing RPC explicitly.
REVOKE ALL PRIVILEGES ON FUNCTION public.dea_replace_daily_snapshots(uuid[],jsonb,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.dea_replace_daily_snapshots(uuid[],jsonb,jsonb,uuid) TO service_role;

-- Effective privilege checks include PUBLIC and inherited role grants.
-- Unexpected role membership/ownership must abort this transaction, never pass silently.
DO $$
DECLARE r text; privilege_name text; expected boolean; actual boolean; f text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
      expected := (r='authenticated' AND privilege_name='SELECT')
        OR (r='service_role' AND privilege_name IN ('SELECT','INSERT','UPDATE'));
      actual := has_table_privilege(r,'public.daily_snapshot_diagnostics',privilege_name);
      IF actual IS DISTINCT FROM expected THEN
        RAISE EXCEPTION 'ACL efetiva inesperada: daily_snapshot_diagnostics, %, %, esperado %, atual %',r,privilege_name,expected,actual;
      END IF;
    END LOOP;
    FOREACH f IN ARRAY ARRAY[
      'public.dea_diagnostic_updated_at()',
      'public.dea_guard_diagnostic_write()',
      'public.dea_validate_daily_snapshots(uuid,jsonb)',
      'public.dea_replace_daily_snapshots(uuid[],jsonb,jsonb,uuid)'
    ] LOOP
      expected := r='service_role' AND f<>'public.dea_diagnostic_updated_at()';
      actual := has_function_privilege(r,f,'EXECUTE');
      IF actual IS DISTINCT FROM expected THEN
        RAISE EXCEPTION 'ACL efetiva inesperada: função %, papel %, esperado %, atual %',f,r,expected,actual;
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- v3.1 postconditions: detect and abort only. This block never grants, revokes or changes ownership.
-- Memberships are checked with pg_has_role(...,'MEMBER') so SET-only (NOINHERIT) paths are included.
DO $$
DECLARE
  r text; p text; f text; x record; fn record; table_owner text;
  fs text[] := ARRAY[
    'public.dea_diagnostic_updated_at()',
    'public.dea_guard_diagnostic_write()',
    'public.dea_validate_daily_snapshots(uuid,jsonb)',
    'public.dea_replace_daily_snapshots(uuid[],jsonb,jsonb,uuid)'
  ];
BEGIN
  IF current_setting('server_version_num')::int < 170000 THEN
    RAISE EXCEPTION 'Pós-condição v3.1: PostgreSQL 17+ obrigatório para verificar MAINTAIN (atual %)', current_setting('server_version');
  END IF;
  -- A. Ownership of the new table.
  SELECT pg_get_userbyid(relowner) INTO table_owner FROM pg_class WHERE oid='public.daily_snapshot_diagnostics'::regclass;
  IF table_owner IS DISTINCT FROM 'postgres' THEN
    RAISE EXCEPTION 'Pós-condição v3.1: owner inesperado de daily_snapshot_diagnostics: %', table_owner;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.oid='public.daily_snapshot_diagnostics'::regclass AND a.grantee=0) THEN
    RAISE EXCEPTION 'Pós-condição v3.1: privilégio concedido a PUBLIC em daily_snapshot_diagnostics';
  END IF;
  -- D. Owner, SECURITY, search_path and PUBLIC EXECUTE of the four functions (NULL proacl means default PUBLIC EXECUTE).
  FOREACH f IN ARRAY fs LOOP
    SELECT pg_get_userbyid(proowner) AS owner, prosecdef, proconfig, proacl INTO fn FROM pg_proc WHERE oid=f::regprocedure;
    IF fn.owner IS DISTINCT FROM 'postgres' THEN
      RAISE EXCEPTION 'Pós-condição v3.1: owner inesperado da função %: %', f, fn.owner;
    END IF;
    IF fn.prosecdef THEN
      RAISE EXCEPTION 'Pós-condição v3.1: SECURITY DEFINER inesperado na função %', f;
    END IF;
    IF fn.proconfig IS DISTINCT FROM ARRAY['search_path=public'] THEN
      RAISE EXCEPTION 'Pós-condição v3.1: configuração inesperada na função %: %', f, fn.proconfig;
    END IF;
    IF fn.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(fn.proacl) a WHERE a.grantee=0) THEN
      RAISE EXCEPTION 'Pós-condição v3.1: EXECUTE para PUBLIC na função %', f;
    END IF;
  END LOOP;
  -- B/C/D. Every role reachable from the API roles (itself, inherited or SET-only memberships).
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF pg_has_role(r,'postgres','MEMBER') THEN
      RAISE EXCEPTION 'Pós-condição v3.1: papel % alcança o owner postgres', r;
    END IF;
    FOR x IN SELECT oid, rolname, rolsuper FROM pg_roles WHERE pg_has_role(r, oid, 'MEMBER') LOOP
      IF x.rolsuper THEN
        RAISE EXCEPTION 'Pós-condição v3.1: papel % alcança superusuário %', r, x.rolname;
      END IF;
      FOREACH p IN ARRAY ARRAY['MAINTAIN','TRUNCATE','DELETE'] LOOP
        IF has_table_privilege(x.oid,'public.daily_snapshot_diagnostics',p) THEN
          RAISE EXCEPTION 'Pós-condição v3.1: privilégio % inesperado em daily_snapshot_diagnostics: papel %, via %', p, r, x.rolname;
        END IF;
      END LOOP;
      FOREACH f IN ARRAY fs LOOP
        IF (r<>'service_role' OR f='public.dea_diagnostic_updated_at()') AND has_function_privilege(x.oid,f,'EXECUTE') THEN
          RAISE EXCEPTION 'Pós-condição v3.1: EXECUTE inesperado na função %: papel %, via %', f, r, x.rolname;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

COMMIT;
