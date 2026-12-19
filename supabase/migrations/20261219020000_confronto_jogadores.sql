-- Confronto Jogador x Jogador (página pública /estatisticas/confronto).
-- Função somente leitura que devolve AGREGADOS (sem linhas brutas, chat ou log) dos dois jogadores
-- e do duelo entre eles. Considera apenas rounds consolidados (com linha em round_player_stats),
-- a mesma fronteira das leituras públicas. Kills/dominações/vinganças entre os dois vêm dos logs
-- (ago/2026 em diante; antes disso só há registro das mortes corpo a corpo).
-- Idempotente.
CREATE OR REPLACE FUNCTION public.dea_confronto(p_a uuid, p_b uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
ids AS (SELECT unnest(ARRAY[p_a, p_b]) AS pid),
rps AS (
  SELECT s.round_id, s.map_session_id, s.game_session_id, s.player_id,
         COALESCE(s.team_at_end, s.team_at_start)::text AS team, s.result::text AS result,
         s.kills, s.deaths, s.captures, s.capblocks
  FROM round_player_stats s
  WHERE s.player_id IN (p_a, p_b)
),
pair AS (
  SELECT a.round_id, a.map_session_id, a.game_session_id,
         a.team AS a_team, b.team AS b_team, a.result AS a_res, b.result AS b_res,
         (a.team IS NOT NULL AND b.team IS NOT NULL AND a.team <> b.team) AS opposed,
         (a.team IS NOT NULL AND a.team = b.team) AS together
  FROM rps a JOIN rps b ON b.round_id = a.round_id AND b.player_id = p_b
  WHERE a.player_id = p_a
),
-- Eventos entre os dois (só existem em rounds em que ambos jogaram).
duel AS (
  SELECT e.round_id, e.event_type, e.player_id AS killer, e.event_time, e.source_line_number,
         COALESCE(NULLIF(e.metadata->>'weapon', ''), 'desconhecida') AS weapon,
         p.opposed, p.together, p.map_session_id, p.game_session_id
  FROM round_events e JOIN pair p ON p.round_id = e.round_id
  WHERE e.event_type IN ('Kill', 'Domination', 'Revenge')
    AND ((e.player_id = p_a AND e.target_player_id = p_b) OR (e.player_id = p_b AND e.target_player_id = p_a))
),
-- Kills entre os dois em times opostos, em ordem, para a maior sequência sem resposta.
kseq AS (
  SELECT d.killer,
         ROW_NUMBER() OVER (ORDER BY gs.game_date, ms.sequence_number, r.round_number, d.event_time, d.source_line_number)
         - ROW_NUMBER() OVER (PARTITION BY d.killer ORDER BY gs.game_date, ms.sequence_number, r.round_number, d.event_time, d.source_line_number) AS grp
  FROM duel d
  JOIN rounds r ON r.id = d.round_id
  JOIN map_sessions ms ON ms.id = d.map_session_id
  JOIN game_sessions gs ON gs.id = d.game_session_id
  WHERE d.event_type = 'Kill' AND d.opposed
),
streak AS (
  SELECT killer, MAX(n) AS best FROM (SELECT killer, grp, COUNT(*) AS n FROM kseq GROUP BY killer, grp) x GROUP BY killer
),
-- Totais individuais por noite (snapshot oficial da noite).
nights AS (
  SELECT g.player_id, g.game_session_id, gs.game_date, g.ranking_position, g.ranking_points,
         g.rounds_played, g.rounds_won, g.rounds_lost, g.rounds_draw, g.maps_played, g.victory, g.victory_bonus,
         g.kills, g.deaths, g.team_kills, g.captures, g.capblocks, g.conquests
  FROM game_session_player_stats g JOIN game_sessions gs ON gs.id = g.game_session_id
  WHERE g.team = 'total' AND g.player_id IN (p_a, p_b)
),
-- Eventos individuais de cada um contra qualquer adversário (rounds consolidados).
pev AS (
  SELECT e.event_type, e.player_id, e.target_player_id,
         COALESCE(NULLIF(e.metadata->>'weapon', ''), 'desconhecida') AS weapon
  FROM round_events e
  WHERE e.event_type IN ('Kill', 'Domination', 'Revenge', 'Suicide')
    AND (e.player_id IN (p_a, p_b) OR e.target_player_id IN (p_a, p_b))
    AND EXISTS (SELECT 1 FROM round_player_stats s WHERE s.round_id = e.round_id)
),
player_json AS (
  SELECT i.pid, jsonb_build_object(
    'player_id', i.pid,
    'totals', (
      SELECT jsonb_build_object(
        'nights', COUNT(*), 'maps', COALESCE(SUM(maps_played), 0), 'rounds', COALESCE(SUM(rounds_played), 0),
        'rounds_won', COALESCE(SUM(rounds_won), 0), 'rounds_lost', COALESCE(SUM(rounds_lost), 0), 'rounds_draw', COALESCE(SUM(rounds_draw), 0),
        'victory', COALESCE(SUM(victory), 0), 'victory_bonus', COALESCE(SUM(victory_bonus), 0),
        'kills', COALESCE(SUM(kills), 0), 'deaths', COALESCE(SUM(deaths), 0), 'team_kills', COALESCE(SUM(team_kills), 0),
        'captures', COALESCE(SUM(captures), 0), 'capblocks', COALESCE(SUM(capblocks), 0), 'conquests', COALESCE(SUM(conquests), 0),
        'points', COALESCE(SUM(ranking_points), 0),
        'nights_won', COUNT(*) FILTER (WHERE ranking_position = 1),
        'podiums', COUNT(*) FILTER (WHERE ranking_position <= 3),
        'avg_position', ROUND(AVG(ranking_position)::numeric, 2),
        'best_kills_night', COALESCE(MAX(kills), 0),
        'best_points_night', COALESCE(MAX(ranking_points), 0),
        'first_night', MIN(game_date), 'last_night', MAX(game_date)
      ) FROM nights n WHERE n.player_id = i.pid
    ),
    'events', (
      SELECT jsonb_build_object(
        'dominations', COUNT(*) FILTER (WHERE event_type = 'Domination' AND player_id = i.pid),
        'dominated', COUNT(*) FILTER (WHERE event_type = 'Domination' AND target_player_id = i.pid),
        'revenges', COUNT(*) FILTER (WHERE event_type = 'Revenge' AND player_id = i.pid),
        'suicides', COUNT(*) FILTER (WHERE event_type = 'Suicide' AND COALESCE(target_player_id, player_id) = i.pid)
      ) FROM pev
    ),
    'weapons', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('weapon', weapon, 'kills', n) ORDER BY n DESC, weapon)
      FROM (SELECT weapon, COUNT(*) AS n FROM pev WHERE event_type = 'Kill' AND player_id = i.pid AND target_player_id IS DISTINCT FROM i.pid GROUP BY weapon) w
    ), '[]'::jsonb),
    'victims', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('player_id', target_player_id, 'n', n) ORDER BY n DESC)
      FROM (SELECT target_player_id, COUNT(*) AS n FROM pev WHERE event_type = 'Kill' AND player_id = i.pid AND target_player_id IS NOT NULL AND target_player_id <> i.pid
            GROUP BY target_player_id ORDER BY n DESC LIMIT 3) v
    ), '[]'::jsonb),
    'nemeses', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('player_id', player_id, 'n', n) ORDER BY n DESC)
      FROM (SELECT player_id, COUNT(*) AS n FROM pev WHERE event_type = 'Kill' AND target_player_id = i.pid AND player_id IS NOT NULL AND player_id <> i.pid
            GROUP BY player_id ORDER BY n DESC LIMIT 3) v
    ), '[]'::jsonb)
  ) AS j
  FROM ids i
),
pair_night AS (
  SELECT game_session_id,
         COUNT(*) FILTER (WHERE opposed) AS opposed,
         COUNT(*) FILTER (WHERE together) AS together,
         COUNT(*) FILTER (WHERE opposed AND a_res = 'win') AS a_wins,
         COUNT(*) FILTER (WHERE opposed AND b_res = 'win') AS b_wins
  FROM pair GROUP BY game_session_id
),
duel_night AS (
  SELECT game_session_id,
         COUNT(*) FILTER (WHERE event_type = 'Kill' AND opposed AND killer = p_a) AS a_kills_b,
         COUNT(*) FILTER (WHERE event_type = 'Kill' AND opposed AND killer = p_b) AS b_kills_a,
         COUNT(*) FILTER (WHERE event_type = 'Domination' AND killer = p_a) AS a_dom,
         COUNT(*) FILTER (WHERE event_type = 'Domination' AND killer = p_b) AS b_dom
  FROM duel GROUP BY game_session_id
),
night_rows AS (
  SELECT na.game_session_id, na.game_date,
         na.ranking_position AS a_pos, nb.ranking_position AS b_pos,
         na.ranking_points AS a_points, nb.ranking_points AS b_points,
         na.kills AS a_kills, nb.kills AS b_kills, na.deaths AS a_deaths, nb.deaths AS b_deaths,
         na.victory + na.victory_bonus AS a_vict, nb.victory + nb.victory_bonus AS b_vict,
         COALESCE(pn.opposed, 0) AS opposed, COALESCE(pn.together, 0) AS together,
         COALESCE(pn.a_wins, 0) AS a_wins, COALESCE(pn.b_wins, 0) AS b_wins,
         COALESCE(dn.a_kills_b, 0) AS a_kills_b, COALESCE(dn.b_kills_a, 0) AS b_kills_a,
         COALESCE(dn.a_dom, 0) AS a_dom, COALESCE(dn.b_dom, 0) AS b_dom
  FROM nights na
  JOIN nights nb ON nb.game_session_id = na.game_session_id AND nb.player_id = p_b
  LEFT JOIN pair_night pn ON pn.game_session_id = na.game_session_id
  LEFT JOIN duel_night dn ON dn.game_session_id = na.game_session_id
  WHERE na.player_id = p_a
),
duel_map AS (
  SELECT ms.map_id,
         COUNT(*) FILTER (WHERE d.event_type = 'Kill' AND d.opposed AND d.killer = p_a) AS a_kills_b,
         COUNT(*) FILTER (WHERE d.event_type = 'Kill' AND d.opposed AND d.killer = p_b) AS b_kills_a
  FROM duel d JOIN map_sessions ms ON ms.id = d.map_session_id
  GROUP BY ms.map_id
),
map_rows AS (
  SELECT x.*, COALESCE(dm.a_kills_b, 0) AS a_kills_b, COALESCE(dm.b_kills_a, 0) AS b_kills_a
  FROM (
    SELECT ms.map_id, m.code, m.name, m.dea_name, m.dod_image_url,
           COUNT(*) FILTER (WHERE p.opposed) AS opposed,
           COUNT(*) FILTER (WHERE p.together) AS together,
           COUNT(*) FILTER (WHERE p.opposed AND p.a_res = 'win') AS a_wins,
           COUNT(*) FILTER (WHERE p.opposed AND p.b_res = 'win') AS b_wins,
           COUNT(*) FILTER (WHERE p.together AND p.a_res = 'win') AS together_wins
    FROM pair p JOIN map_sessions ms ON ms.id = p.map_session_id JOIN maps m ON m.id = ms.map_id
    GROUP BY ms.map_id, m.code, m.name, m.dea_name, m.dod_image_url
  ) x LEFT JOIN duel_map dm ON dm.map_id = x.map_id
)
SELECT jsonb_build_object(
  'a', (SELECT j FROM player_json WHERE pid = p_a),
  'b', (SELECT j FROM player_json WHERE pid = p_b),
  'duel', jsonb_build_object(
    'rounds_together', (SELECT COUNT(*) FROM pair WHERE together),
    'rounds_together_won', (SELECT COUNT(*) FROM pair WHERE together AND a_res = 'win'),
    'rounds_together_lost', (SELECT COUNT(*) FROM pair WHERE together AND a_res = 'loss'),
    'rounds_opposed', (SELECT COUNT(*) FROM pair WHERE opposed),
    'a_round_wins', (SELECT COUNT(*) FROM pair WHERE opposed AND a_res = 'win'),
    'b_round_wins', (SELECT COUNT(*) FROM pair WHERE opposed AND b_res = 'win'),
    'round_draws', (SELECT COUNT(*) FROM pair WHERE opposed AND NOT (a_res = 'win' OR b_res = 'win')),
    'a_kills_b', (SELECT COUNT(*) FROM duel WHERE event_type = 'Kill' AND opposed AND killer = p_a),
    'b_kills_a', (SELECT COUNT(*) FROM duel WHERE event_type = 'Kill' AND opposed AND killer = p_b),
    'a_tk_b', (SELECT COUNT(*) FROM duel WHERE event_type = 'Kill' AND NOT opposed AND killer = p_a),
    'b_tk_a', (SELECT COUNT(*) FROM duel WHERE event_type = 'Kill' AND NOT opposed AND killer = p_b),
    'a_dom_b', (SELECT COUNT(*) FROM duel WHERE event_type = 'Domination' AND killer = p_a),
    'b_dom_a', (SELECT COUNT(*) FROM duel WHERE event_type = 'Domination' AND killer = p_b),
    'a_rev_b', (SELECT COUNT(*) FROM duel WHERE event_type = 'Revenge' AND killer = p_a),
    'b_rev_a', (SELECT COUNT(*) FROM duel WHERE event_type = 'Revenge' AND killer = p_b),
    'a_streak', COALESCE((SELECT best FROM streak WHERE killer = p_a), 0),
    'b_streak', COALESCE((SELECT best FROM streak WHERE killer = p_b), 0),
    'a_weapons', COALESCE((SELECT jsonb_agg(jsonb_build_object('weapon', weapon, 'kills', n) ORDER BY n DESC, weapon)
        FROM (SELECT weapon, COUNT(*) AS n FROM duel WHERE event_type = 'Kill' AND opposed AND killer = p_a GROUP BY weapon) w), '[]'::jsonb),
    'b_weapons', COALESCE((SELECT jsonb_agg(jsonb_build_object('weapon', weapon, 'kills', n) ORDER BY n DESC, weapon)
        FROM (SELECT weapon, COUNT(*) AS n FROM duel WHERE event_type = 'Kill' AND opposed AND killer = p_b GROUP BY weapon) w), '[]'::jsonb),
    'log_since', (SELECT MIN(gs.game_date) FROM round_events e JOIN rounds r ON r.id = e.round_id
                  JOIN map_sessions ms ON ms.id = r.map_session_id JOIN game_sessions gs ON gs.id = ms.game_session_id
                  WHERE e.event_type = 'Domination')
  ),
  'nights', COALESCE((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.game_date DESC) FROM night_rows n), '[]'::jsonb),
  'maps', COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.opposed + m.together DESC, m.code) FROM map_rows m), '[]'::jsonb)
);
$$;

REVOKE ALL ON FUNCTION public.dea_confronto(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_confronto(uuid, uuid) TO anon, authenticated;
