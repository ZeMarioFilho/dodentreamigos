-- Situação das noites: jogador que foi para o espectador ou desconectou no meio da rodada
-- é uma saída registrada no log, não um dado faltando. A rodada deixa de ficar "partial" por isso.
-- "partial" continua valendo quando não há jogadores ou quando a equipe final não tem explicação.
-- Nenhuma estatística, permissão existente ou noite gravada é alterada aqui.
-- Instalar junto com a versão do site que usa leftRoundEarly (src/lib/dea/snapshots.ts): com só um
-- dos lados, recalcular uma noite dessas é recusado com "Diagnósticos divergentes" e nada é gravado.
BEGIN;

CREATE OR REPLACE FUNCTION public.dea_daily_diagnostics(s uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE diagnostic_rows jsonb;
BEGIN
  WITH rd AS (
    SELECT 'round'::text scope,r.id "scopeId",s game_session_id,m.id map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.round_team_stats t WHERE t.round_id=r.id) THEN 'inconclusive'
        WHEN NOT EXISTS(SELECT 1 FROM public.round_player_stats p WHERE p.round_id=r.id)
          OR EXISTS(SELECT 1 FROM public.round_player_stats p WHERE p.round_id=r.id AND (p.team_at_end IS NULL OR p.team_at_end::text NOT IN ('allies','axis'))
            AND NOT EXISTS(SELECT 1 FROM public.round_player_participation e WHERE e.round_id=p.round_id AND e.player_id=p.player_id
              AND (coalesce(e.team_at_win::text,e.team_at_end::text)='spectator'
                OR (coalesce(e.team_at_win::text,e.team_at_end::text)='unknown' AND e.left_at IS NOT NULL)))) THEN 'partial' ELSE 'complete' END status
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
  RETURN diagnostic_rows;
END $$;
REVOKE ALL ON FUNCTION public.dea_daily_diagnostics(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.dea_daily_diagnostics(uuid) TO service_role;

-- Igual à versão anterior, exceto por delegar o diagnóstico à função acima.
CREATE OR REPLACE FUNCTION public.dea_validate_daily_snapshots(s uuid, supplied jsonb) RETURNS jsonb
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
  diagnostic_rows:=public.dea_daily_diagnostics(s);
  IF EXISTS (
    WITH expected AS (SELECT d->>'scope' scope,d->>'scopeId' id,d->>'status' status,d->>'map_session_id' map FROM jsonb_array_elements(diagnostic_rows) d),
    actual AS (SELECT d->>'scope' scope,d->>'scopeId' id,d->>'status' status,d->>'map_session_id' map FROM jsonb_array_elements(supplied) d WHERE d->>'game_session_id'=s::text)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Diagnósticos divergentes da consolidação'; END IF;
  RETURN diagnostic_rows;
END $$;
REVOKE ALL ON FUNCTION public.dea_validate_daily_snapshots(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.dea_validate_daily_snapshots(uuid,jsonb) TO service_role;

COMMIT;
