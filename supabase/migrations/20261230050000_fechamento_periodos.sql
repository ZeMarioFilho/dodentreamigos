-- Fechamento de mês e de ano, com a resenha do período.
-- Uma linha em dea_period_closures = período fechado, com a resenha publicada no Mês ou no Ano.
-- dea_period_closed é a regra única de "encerrado": fechado aqui ou já passado no calendário (Brasília).
-- dea_retrospectiva_grupo e dea_conquistas passam a usar essa regra; o resto delas é igual a
-- 20261229150000_retrospectiva.sql e 20261220030000_conquistas.sql.
-- Não altera noites, snapshots nem pontuação. Para reabrir um período, apague a linha dele.
-- Idempotente.
CREATE TABLE IF NOT EXISTS public.dea_period_closures (
  period_key text PRIMARY KEY CHECK (period_key ~ '^\d{4}(-(0[1-9]|1[0-2]))?$'),
  recap text NOT NULL CHECK (btrim(recap) <> ''),
  closed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dea_period_closures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dea_period_closures FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.dea_period_closures TO anon, authenticated;
GRANT ALL ON public.dea_period_closures TO service_role;
DROP POLICY IF EXISTS "Public can read closed periods" ON public.dea_period_closures;
CREATE POLICY "Public can read closed periods" ON public.dea_period_closures FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.dea_period_closed(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM dea_period_closures c WHERE c.period_key = p_key)
      OR p_key < left(to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM'), length(p_key))
$$;
REVOKE ALL ON FUNCTION public.dea_period_closed(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_period_closed(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dea_retrospectiva_grupo(p_year integer)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
n AS MATERIALIZED (
  SELECT g.*, gs.game_date
  FROM game_session_player_stats g JOIN game_sessions gs ON gs.id = g.game_session_id
  WHERE g.team = 'total' AND gs.game_date >= make_date(p_year, 1, 1) AND gs.game_date < make_date(p_year + 1, 1, 1)
),
played AS (
  SELECT ms.id, ms.map_id FROM map_sessions ms
  WHERE EXISTS (SELECT 1 FROM n WHERE n.game_session_id = ms.game_session_id)
),
tot AS (
  SELECT n.player_id, COUNT(*) AS nights, SUM(n.maps_played) AS maps, SUM(n.rounds_played) AS rounds, SUM(n.rounds_won) AS rounds_won,
         SUM(n.kills) AS kills, SUM(n.deaths) AS deaths, SUM(n.captures) AS captures, SUM(n.capblocks) AS capblocks,
         SUM(n.ranking_points) AS points, SUM(n.victory + n.victory_bonus) AS vict,
         COUNT(*) FILTER (WHERE n.ranking_position = 1) AS nights_won,
         COUNT(*) FILTER (WHERE n.ranking_position <= 3) AS podiums,
         CASE WHEN SUM(n.deaths) = 0 THEN SUM(n.kills)::numeric ELSE SUM(n.kills)::numeric / SUM(n.deaths) END AS kd
  FROM n JOIN players pl ON pl.id = n.player_id
  WHERE COALESCE(pl.is_active, true)
  GROUP BY n.player_id
),
-- Posição oficial do ano: mesmos critérios de compareOfficialRanking (period.rules.ts).
board AS (
  SELECT t.player_id, t.nights, t.maps, t.rounds, t.rounds_won, t.kills, t.deaths, t.captures, t.capblocks, t.points,
         t.nights_won, t.podiums,
         RANK() OVER (ORDER BY t.points DESC, t.vict DESC, t.captures + t.capblocks DESC, t.kills DESC, t.kd DESC) AS position
  FROM tot t
),
-- Campeão do mês: mesma regra e mesmo fechamento da insígnia (dea_conquistas).
month_board AS (
  SELECT EXTRACT(MONTH FROM n.game_date)::int AS month, n.player_id, SUM(n.ranking_points) AS points,
         RANK() OVER (PARTITION BY EXTRACT(MONTH FROM n.game_date)::int
           ORDER BY SUM(n.ranking_points) DESC, SUM(n.victory + n.victory_bonus) DESC, SUM(n.captures + n.capblocks) DESC, SUM(n.kills) DESC,
             CASE WHEN SUM(n.deaths) = 0 THEN SUM(n.kills)::numeric ELSE SUM(n.kills)::numeric / SUM(n.deaths) END DESC) AS position,
         public.dea_period_closed(to_char(make_date(p_year, EXTRACT(MONTH FROM n.game_date)::int, 1), 'YYYY-MM')) AS closed
  FROM n GROUP BY 1, 2
),
classes AS (
  SELECT w.combat_class AS class, COUNT(*) AS kills
  FROM round_events e
  JOIN rounds r ON r.id = e.round_id
  JOIN played p ON p.id = r.map_session_id
  JOIN weapons w ON lower(w.dod_name) = lower(e.metadata->>'weapon')
  WHERE e.event_type = 'Kill' AND e.player_id IS DISTINCT FROM e.target_player_id AND w.combat_class IS NOT NULL
    AND EXISTS (SELECT 1 FROM round_player_stats s WHERE s.round_id = e.round_id)
  GROUP BY 1
)
SELECT jsonb_build_object(
  'year', p_year,
  'closed', public.dea_period_closed(p_year::text),
  'last_night', (SELECT MAX(game_date) FROM n),
  'nights', (SELECT COUNT(DISTINCT game_session_id) FROM n),
  'maps', (SELECT COUNT(*) FROM played),
  'kills', (SELECT COALESCE(SUM(kills), 0) FROM n),
  'captures', (SELECT COALESCE(SUM(captures), 0) FROM n),
  'months', COALESCE((SELECT jsonb_agg(jsonb_build_object('month', m, 'nights', c, 'kills', k) ORDER BY m)
      FROM (SELECT EXTRACT(MONTH FROM game_date)::int AS m, COUNT(DISTINCT game_session_id) AS c, SUM(kills) AS k FROM n GROUP BY 1) x), '[]'::jsonb),
  'top_maps', COALESCE((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.played DESC, x.code)
      FROM (SELECT m.code, m.name, m.dea_name, COUNT(*) AS played FROM played p JOIN maps m ON m.id = p.map_id
            GROUP BY 1, 2, 3 ORDER BY played DESC, m.code LIMIT 5) x), '[]'::jsonb),
  'classes', COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.kills DESC, c.class) FROM classes c), '[]'::jsonb),
  -- Só mês encerrado dá título; o mês em andamento vem à parte, com os três primeiros.
  'champions', COALESCE((SELECT jsonb_agg(jsonb_build_object('month', b.month, 'player_id', b.player_id, 'points', b.points) ORDER BY b.month, b.player_id)
      FROM month_board b WHERE b.closed AND b.position = 1), '[]'::jsonb),
  'open_month', COALESCE((SELECT jsonb_agg(jsonb_build_object('month', b.month, 'player_id', b.player_id, 'points', b.points, 'position', b.position) ORDER BY b.position, b.player_id)
      FROM month_board b WHERE NOT b.closed AND b.position <= 3), '[]'::jsonb),
  -- Recorde de kills numa noite; empate traz todas as noites empatadas.
  'best_nights', COALESCE((SELECT jsonb_agg(jsonb_build_object('player_id', player_id, 'date', game_date, 'kills', kills) ORDER BY game_date)
      FROM n WHERE kills = (SELECT MAX(kills) FROM n) AND kills > 0), '[]'::jsonb),
  'players', COALESCE((SELECT jsonb_agg(to_jsonb(b) ORDER BY b.position, b.player_id) FROM board b), '[]'::jsonb)
)
$$;

CREATE OR REPLACE FUNCTION public.dea_conquistas()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
nights AS (
  SELECT g.player_id, g.game_session_id, gs.game_date, g.ranking_position, g.ranking_points,
         g.rounds_played, g.rounds_won, g.victory, g.victory_bonus, g.kills, g.deaths, g.kd,
         g.captures, g.capblocks
  FROM game_session_player_stats g JOIN game_sessions gs ON gs.id = g.game_session_id
  WHERE g.team = 'total'
),
maps AS (
  SELECT m.player_id, m.map_session_id, m.game_session_id, m.rounds_played, m.victory, m.victory_bonus,
         m.captures, m.capblocks, m.kills, m.deaths, m.kd
  FROM map_session_player_stats m
  WHERE m.team = 'total' AND m.rounds_played > 0
),
ev AS (
  SELECT re.id, re.round_id, re.event_type, re.event_time, re.player_id, re.target_player_id,
         ms.id AS map_session_id, ms.game_session_id, re.metadata->>'weapon' AS weapon
  FROM round_events re
  JOIN rounds r ON r.id = re.round_id
  JOIN map_sessions ms ON ms.id = r.map_session_id
  WHERE re.event_type IN ('Kill', 'Domination', 'Suicide')
),
kills AS (
  SELECT ev.*, w.combat_class, w.category
  FROM ev LEFT JOIN weapons w ON lower(w.dod_name) = lower(ev.weapon)
  WHERE ev.event_type = 'Kill' AND ev.player_id IS NOT NULL
),
doms AS (SELECT * FROM ev WHERE event_type = 'Domination'),

-- Armas -------------------------------------------------------------------------------------
weapon_tot AS (
  SELECT player_id,
         COUNT(*) FILTER (WHERE combat_class = 'Rifleman') AS rifleman,
         COUNT(*) FILTER (WHERE combat_class = 'Assault') AS assault,
         COUNT(*) FILTER (WHERE combat_class = 'Support') AS support,
         COUNT(*) FILTER (WHERE combat_class = 'Sniper') AS sniper,
         COUNT(*) FILTER (WHERE combat_class = 'Machine Gunner') AS mg,
         COUNT(*) FILTER (WHERE combat_class = 'Rocket') AS rocket,
         COUNT(*) FILTER (WHERE category IN ('Faca', 'Pá', 'Soco')) AS melee,
         COUNT(*) FILTER (WHERE category = 'Granada') AS grenades
  FROM kills GROUP BY player_id
),
-- Granada dupla: 2+ kills de granada do mesmo jogador no mesmo segundo do mesmo round.
grenade_multi AS (
  SELECT player_id, COUNT(*) AS n FROM (
    SELECT player_id, round_id, event_time FROM kills WHERE category = 'Granada'
    GROUP BY 1, 2, 3 HAVING COUNT(*) >= 2
  ) x GROUP BY player_id
),
-- Versátil: noites com kills nas 6 classes.
versatile AS (
  SELECT player_id, COUNT(*) AS n FROM (
    SELECT player_id, game_session_id FROM kills WHERE combat_class IS NOT NULL
    GROUP BY 1, 2 HAVING COUNT(DISTINCT combat_class) = 6
  ) x GROUP BY player_id
),
-- Especialista: kills numa vida só. A vida termina quando o jogador morre (é alvo de um Kill),
-- se suicida ou o round acaba; numa vida o jogador não troca de classe.
life_ev AS (
  SELECT round_id, event_time, id, player_id AS who, 1 AS is_kill FROM ev WHERE event_type = 'Kill' AND player_id IS NOT NULL
  UNION ALL
  SELECT round_id, event_time, id, target_player_id, 0 FROM ev WHERE event_type = 'Kill' AND target_player_id IS NOT NULL
  UNION ALL
  SELECT round_id, event_time, id, player_id, 0 FROM ev WHERE event_type = 'Suicide' AND player_id IS NOT NULL
),
lives AS (
  SELECT who, round_id, life, COUNT(*) AS n FROM (
    SELECT who, round_id, is_kill,
           SUM(1 - is_kill) OVER (PARTITION BY who, round_id ORDER BY event_time, is_kill DESC, id ROWS UNBOUNDED PRECEDING) AS life
    FROM life_ev
  ) l WHERE is_kill = 1 GROUP BY who, round_id, life
),
best_life AS (SELECT who AS player_id, MAX(n) AS n FROM lives GROUP BY who),

-- Carreira e feitos numa noite ---------------------------------------------------------------
career AS (
  SELECT player_id,
         SUM(kills) AS kills, SUM(captures) AS captures, SUM(capblocks) AS capblocks,
         COUNT(*) AS nights, SUM(rounds_played) AS rounds, SUM(rounds_won) AS rounds_won,
         SUM(ranking_points) AS points,
         COUNT(*) FILTER (WHERE ranking_position = 1) AS nights_first,
         COUNT(*) FILTER (WHERE ranking_position <= 3) AS podiums,
         MAX(kills) AS best_kills_night, MAX(captures) AS best_captures_night,
         MAX(kd) FILTER (WHERE kills >= 50) AS best_kd_night,
         MIN(game_date) AS first_night
  FROM nights GROUP BY player_id
),
best_kd_map AS (SELECT player_id, MAX(kd) FILTER (WHERE kills >= 10) AS v FROM maps GROUP BY player_id),

-- Dominação ----------------------------------------------------------------------------------
dom_tot AS (SELECT player_id, COUNT(*) AS n FROM doms WHERE player_id IS NOT NULL GROUP BY player_id),
dom_night AS (
  SELECT player_id, MAX(n) AS n FROM (SELECT player_id, game_session_id, COUNT(*) AS n FROM doms WHERE player_id IS NOT NULL GROUP BY 1, 2) x GROUP BY player_id
),
dom_map AS (
  SELECT player_id, MAX(n) AS n FROM (SELECT player_id, map_session_id, COUNT(*) AS n FROM doms WHERE player_id IS NOT NULL GROUP BY 1, 2) x GROUP BY player_id
),
dominated_night AS (SELECT DISTINCT target_player_id AS player_id, game_session_id FROM doms WHERE target_player_id IS NOT NULL),
dominated_map AS (SELECT DISTINCT target_player_id AS player_id, map_session_id FROM doms WHERE target_player_id IS NOT NULL),
untouched_nights AS (
  SELECT n.player_id, COUNT(*) AS n FROM nights n
  WHERE n.rounds_played >= 20
    AND NOT EXISTS (SELECT 1 FROM dominated_night d WHERE d.player_id = n.player_id AND d.game_session_id = n.game_session_id)
  GROUP BY n.player_id
),
untouched_maps AS (
  SELECT m.player_id, COUNT(*) AS n FROM maps m
  WHERE m.rounds_played >= 3
    AND NOT EXISTS (SELECT 1 FROM dominated_map d WHERE d.player_id = m.player_id AND d.map_session_id = m.map_session_id)
  GROUP BY m.player_id
),

-- Dono do mapa: 1º num mapa pelos critérios da noite (vitórias + bônus, bandeiras + bloqueios,
-- kills, K/D). Empate nos quatro conta para todos.
map_first AS (
  SELECT player_id, COUNT(*) FILTER (WHERE rk = 1) AS n FROM (
    SELECT player_id, RANK() OVER (PARTITION BY map_session_id
             ORDER BY victory + victory_bonus DESC, captures + capblocks DESC, kills DESC, kd DESC) AS rk
    FROM maps
  ) x GROUP BY player_id
),

-- Insígnias ----------------------------------------------------------------------------------
-- Só meses e anos já encerrados: pelo calendário (horário de Brasília) ou fechados antes (dea_period_closed).
closed_months AS MATERIALIZED (
  SELECT mes FROM (SELECT DISTINCT date_trunc('month', game_date)::date AS mes FROM game_sessions) x
  WHERE public.dea_period_closed(to_char(mes, 'YYYY-MM'))
),
closed_years AS MATERIALIZED (
  SELECT ano FROM (SELECT DISTINCT EXTRACT(YEAR FROM game_date)::int AS ano FROM game_sessions) x
  WHERE public.dea_period_closed(ano::text)
),
month_tot AS (
  SELECT date_trunc('month', game_date)::date AS mes, player_id,
         SUM(ranking_points) AS pts, SUM(victory + victory_bonus) AS vict, SUM(captures + capblocks) AS flags,
         SUM(kills) AS kills, CASE WHEN SUM(deaths) = 0 THEN SUM(kills)::numeric ELSE SUM(kills)::numeric / SUM(deaths) END AS kd
  FROM nights WHERE date_trunc('month', game_date)::date IN (SELECT mes FROM closed_months) GROUP BY 1, 2
),
month_rank AS (
  SELECT player_id, RANK() OVER (PARTITION BY mes ORDER BY pts DESC, vict DESC, flags DESC, kills DESC, kd DESC) AS rk FROM month_tot
),
month_titles AS (
  SELECT player_id, COUNT(*) FILTER (WHERE rk = 1) AS champion, COUNT(*) FILTER (WHERE rk <= 3) AS podium FROM month_rank GROUP BY player_id
),
year_tot AS (
  SELECT EXTRACT(YEAR FROM game_date)::int AS ano, player_id,
         SUM(ranking_points) AS pts, SUM(victory + victory_bonus) AS vict, SUM(captures + capblocks) AS flags,
         SUM(kills) AS kills, CASE WHEN SUM(deaths) = 0 THEN SUM(kills)::numeric ELSE SUM(kills)::numeric / SUM(deaths) END AS kd
  FROM nights WHERE EXTRACT(YEAR FROM game_date)::int IN (SELECT ano FROM closed_years) GROUP BY 1, 2
),
year_medals AS (
  SELECT player_id, jsonb_agg(jsonb_build_object('year', ano, 'position', rk) ORDER BY ano) AS medals FROM (
    SELECT ano, player_id, RANK() OVER (PARTITION BY ano ORDER BY pts DESC, vict DESC, flags DESC, kills DESC, kd DESC) AS rk FROM year_tot
  ) x WHERE rk <= 3 GROUP BY player_id
),
month_nights AS (
  SELECT date_trunc('month', gs.game_date)::date AS mes, COUNT(*) AS total
  FROM game_sessions gs WHERE date_trunc('month', gs.game_date)::date IN (SELECT mes FROM closed_months) GROUP BY 1
),
full_months AS (
  SELECT x.player_id, COUNT(*) AS n FROM (
    SELECT date_trunc('month', game_date)::date AS mes, player_id, COUNT(*) AS played FROM nights GROUP BY 1, 2
  ) x JOIN month_nights mn ON mn.mes = x.mes AND x.played = mn.total
  GROUP BY x.player_id
),
night_seq AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY game_date, id) AS i FROM game_sessions
  WHERE id IN (SELECT game_session_id FROM nights)
),
streak AS (
  SELECT player_id, MAX(len) AS n FROM (
    SELECT player_id, COUNT(*) AS len FROM (
      SELECT n.player_id, s.i - ROW_NUMBER() OVER (PARTITION BY n.player_id ORDER BY s.i) AS grp
      FROM nights n JOIN night_seq s ON s.id = n.game_session_id
    ) a GROUP BY player_id, grp
  ) b GROUP BY player_id
)

SELECT COALESCE(jsonb_agg(jsonb_build_object(
  'player_id', p.id,
  'start_year', p.dea_start_year,
  'first_night', c.first_night,
  'metrics', jsonb_build_object(
    'class_rifleman', COALESCE(wt.rifleman, 0),
    'class_assault', COALESCE(wt.assault, 0),
    'class_support', COALESCE(wt.support, 0),
    'class_sniper', COALESCE(wt.sniper, 0),
    'class_mg', COALESCE(wt.mg, 0),
    'class_rocket', COALESCE(wt.rocket, 0),
    'melee', COALESCE(wt.melee, 0),
    'grenades', COALESCE(wt.grenades, 0),
    'grenade_double', COALESCE(gm.n, 0),
    'versatile', COALESCE(vs.n, 0),
    'specialist', COALESCE(bl.n, 0),
    'kills', COALESCE(c.kills, 0),
    'captures', COALESCE(c.captures, 0),
    'capblocks', COALESCE(c.capblocks, 0),
    'nights', COALESCE(c.nights, 0),
    'rounds', COALESCE(c.rounds, 0),
    'rounds_won', COALESCE(c.rounds_won, 0),
    'points', COALESCE(c.points, 0),
    'dominations', COALESCE(dt.n, 0),
    'nights_first', COALESCE(c.nights_first, 0),
    'night_kills', COALESCE(c.best_kills_night, 0),
    'night_captures', COALESCE(c.best_captures_night, 0),
    'night_kd', COALESCE(round(c.best_kd_night::numeric, 2), 0),
    'map_kd', COALESCE(round(km.v::numeric, 2), 0),
    'podiums', COALESCE(c.podiums, 0),
    'night_dominations', COALESCE(dn.n, 0),
    'map_dominations', COALESCE(dm.n, 0),
    'untouchable', COALESCE(un.n, 0),
    'untouched_maps', COALESCE(um.n, 0),
    'map_owner', COALESCE(mf.n, 0),
    'month_champion', COALESCE(mt.champion, 0),
    'month_podium', COALESCE(mt.podium, 0),
    'full_months', COALESCE(fm.n, 0),
    'night_streak', COALESCE(st.n, 0)
  ),
  'year_medals', COALESCE(ym.medals, '[]'::jsonb)
) ORDER BY p.dea_name), '[]'::jsonb)
FROM players p
LEFT JOIN career c ON c.player_id = p.id
LEFT JOIN weapon_tot wt ON wt.player_id = p.id
LEFT JOIN grenade_multi gm ON gm.player_id = p.id
LEFT JOIN versatile vs ON vs.player_id = p.id
LEFT JOIN best_life bl ON bl.player_id = p.id
LEFT JOIN best_kd_map km ON km.player_id = p.id
LEFT JOIN dom_tot dt ON dt.player_id = p.id
LEFT JOIN dom_night dn ON dn.player_id = p.id
LEFT JOIN dom_map dm ON dm.player_id = p.id
LEFT JOIN untouched_nights un ON un.player_id = p.id
LEFT JOIN untouched_maps um ON um.player_id = p.id
LEFT JOIN map_first mf ON mf.player_id = p.id
LEFT JOIN month_titles mt ON mt.player_id = p.id
LEFT JOIN year_medals ym ON ym.player_id = p.id
LEFT JOIN full_months fm ON fm.player_id = p.id
LEFT JOIN streak st ON st.player_id = p.id
WHERE COALESCE(p.is_active, true) AND c.player_id IS NOT NULL;
$$;
