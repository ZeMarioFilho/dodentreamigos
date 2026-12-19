-- Ficha do jogador (página pública /estatisticas/jogadores/$id).
-- Funções somente leitura que devolvem AGREGADOS (sem linhas brutas, chat ou log).
-- Consideram apenas noites/rounds consolidados (game_session_player_stats e round_player_stats),
-- a mesma fronteira das leituras públicas. Armas, dominações, vítimas e sequências vêm dos logs
-- (ago/2026 em diante; antes disso só há registro das mortes corpo a corpo).
-- Idempotente.
CREATE OR REPLACE FUNCTION public.dea_jogador(p_player uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
me AS (
  SELECT s.round_id, s.map_session_id, s.game_session_id,
         COALESCE(s.team_at_end, s.team_at_start)::text AS team, s.result::text AS result,
         s.kills, s.deaths, s.captures
  FROM round_player_stats s WHERE s.player_id = p_player
),
-- Parceiros: rounds no mesmo time; rivais: rounds em times opostos.
mates AS (
  SELECT o.player_id AS pid,
         COUNT(*) FILTER (WHERE o_team = me.team) AS together,
         COUNT(*) FILTER (WHERE o_team = me.team AND me.result = 'win') AS together_won,
         COUNT(*) FILTER (WHERE o_team = me.team AND me.result = 'loss') AS together_lost,
         COALESCE(SUM(me.kills) FILTER (WHERE o_team = me.team), 0) AS together_kills,
         COALESCE(SUM(me.deaths) FILTER (WHERE o_team = me.team), 0) AS together_deaths,
         COUNT(*) FILTER (WHERE o_team <> me.team) AS opposed,
         COUNT(*) FILTER (WHERE o_team <> me.team AND me.result = 'win') AS opposed_won,
         COUNT(*) FILTER (WHERE o_team <> me.team AND me.result = 'loss') AS opposed_lost
  FROM me
  JOIN LATERAL (SELECT s.player_id, COALESCE(s.team_at_end, s.team_at_start)::text AS o_team
                FROM round_player_stats s WHERE s.round_id = me.round_id AND s.player_id <> p_player) o ON true
  WHERE me.team IS NOT NULL AND o.o_team IS NOT NULL
  GROUP BY o.player_id
),
nights AS (
  SELECT g.game_session_id, gs.game_date, g.ranking_position, g.ranking_points,
         g.rounds_played, g.rounds_won, g.rounds_lost, g.rounds_draw, g.maps_played, g.victory, g.victory_bonus,
         g.kills, g.deaths, g.team_kills, g.captures, g.capblocks, g.conquests,
         (SELECT COUNT(*) FROM game_session_player_stats x WHERE x.game_session_id = g.game_session_id AND x.team = 'total') AS players
  FROM game_session_player_stats g JOIN game_sessions gs ON gs.id = g.game_session_id
  WHERE g.team = 'total' AND g.player_id = p_player
),
all_tot AS (
  SELECT g.player_id, SUM(g.ranking_points) AS points, SUM(g.kills) AS kills, SUM(g.deaths) AS deaths,
         SUM(g.victory + g.victory_bonus) AS vict, SUM(g.captures) AS captures, SUM(g.capblocks) AS capblocks,
         COUNT(*) FILTER (WHERE g.ranking_position = 1) AS nights_won, COUNT(*) AS nights,
         SUM(g.rounds_won)::numeric / NULLIF(SUM(g.rounds_played), 0) AS win_rate,
         SUM(g.kills)::numeric / NULLIF(SUM(g.deaths), 0) AS kd
  FROM game_session_player_stats g JOIN players pl ON pl.id = g.player_id
  WHERE g.team = 'total' AND COALESCE(pl.is_active, true)
  GROUP BY g.player_id
),
ranks AS (
  SELECT player_id,
         RANK() OVER (ORDER BY points DESC) AS points, RANK() OVER (ORDER BY kills DESC) AS kills,
         RANK() OVER (ORDER BY vict DESC) AS vict, RANK() OVER (ORDER BY captures DESC) AS captures,
         RANK() OVER (ORDER BY capblocks DESC) AS capblocks, RANK() OVER (ORDER BY nights_won DESC) AS nights_won,
         RANK() OVER (ORDER BY nights DESC) AS nights, RANK() OVER (ORDER BY win_rate DESC NULLS LAST) AS win_rate,
         RANK() OVER (ORDER BY kd DESC NULLS LAST) AS kd, COUNT(*) OVER () AS total_players
  FROM all_tot
),
sides AS (
  SELECT g.team::text AS side, COUNT(*) AS nights, SUM(g.rounds_played) AS rounds, SUM(g.rounds_won) AS rounds_won,
         SUM(g.rounds_lost) AS rounds_lost, SUM(g.kills) AS kills, SUM(g.deaths) AS deaths,
         SUM(g.captures) AS captures, SUM(g.capblocks) AS capblocks
  FROM game_session_player_stats g WHERE g.player_id = p_player AND g.team IN ('allies', 'axis')
  GROUP BY g.team
),
map_rows AS (
  SELECT ms.map_id, m.code, m.name, m.dea_name, m.dod_image_url,
         COUNT(*) AS played, SUM(x.rounds_played) AS rounds, SUM(x.rounds_won) AS rounds_won, SUM(x.rounds_lost) AS rounds_lost,
         SUM(x.kills) AS kills, SUM(x.deaths) AS deaths, SUM(x.captures) AS captures, SUM(x.capblocks) AS capblocks,
         SUM(x.conquests) AS conquests, SUM(x.victory + x.victory_bonus) AS vict
  FROM map_session_player_stats x JOIN map_sessions ms ON ms.id = x.map_session_id JOIN maps m ON m.id = ms.map_id
  WHERE x.player_id = p_player AND x.team = 'total'
  GROUP BY ms.map_id, m.code, m.name, m.dea_name, m.dod_image_url
),
-- Eventos (logs, ago/2026 em diante) em rounds consolidados.
ev AS (
  SELECT e.round_id, e.event_type, e.player_id, e.target_player_id, e.event_time, e.source_line_number,
         COALESCE(NULLIF(e.metadata->>'weapon', ''), 'desconhecida') AS weapon
  FROM round_events e
  WHERE e.event_type IN ('Kill', 'Domination', 'Revenge', 'Suicide')
    AND (e.player_id = p_player OR e.target_player_id = p_player)
    AND EXISTS (SELECT 1 FROM round_player_stats s WHERE s.round_id = e.round_id)
),
-- Kill em companheiro de time não conta como kill de arma.
kills AS (
  SELECT ev.*, (tk.team IS NOT NULL AND tv.team IS NOT NULL AND tk.team = tv.team) AS is_tk
  FROM ev
  LEFT JOIN LATERAL (SELECT COALESCE(s.team_at_end, s.team_at_start) AS team FROM round_player_stats s WHERE s.round_id = ev.round_id AND s.player_id = ev.player_id) tk ON true
  LEFT JOIN LATERAL (SELECT COALESCE(s.team_at_end, s.team_at_start) AS team FROM round_player_stats s WHERE s.round_id = ev.round_id AND s.player_id = ev.target_player_id) tv ON true
  WHERE ev.event_type = 'Kill' AND ev.player_id IS DISTINCT FROM ev.target_player_id
),
-- Sequência de kills numa vida: kills seguidas até morrer ou o round acabar.
life AS (
  SELECT round_id, (event_type = 'Kill' AND player_id = p_player AND target_player_id IS DISTINCT FROM p_player) AS is_kill,
         SUM(CASE WHEN event_type = 'Suicide' OR target_player_id = p_player THEN 1 ELSE 0 END) OVER (PARTITION BY round_id ORDER BY event_time, source_line_number) AS life_no
  FROM ev WHERE event_type IN ('Kill', 'Suicide')
),
streak AS (
  SELECT COALESCE(MAX(n), 0) AS best FROM (SELECT round_id, life_no, COUNT(*) FILTER (WHERE is_kill) AS n FROM life GROUP BY round_id, life_no) s
),
best_round AS (
  SELECT me.kills, me.deaths, gs.game_date, m.code, m.name, m.dea_name
  FROM me JOIN map_sessions ms ON ms.id = me.map_session_id JOIN maps m ON m.id = ms.map_id
  JOIN game_sessions gs ON gs.id = me.game_session_id
  ORDER BY me.kills DESC, me.deaths, gs.game_date DESC LIMIT 1
),
months AS (
  SELECT to_char(game_date, 'YYYY-MM') AS month, COUNT(*) AS nights, SUM(ranking_points) AS points,
         SUM(kills) AS kills, SUM(deaths) AS deaths, SUM(rounds_played) AS rounds, SUM(rounds_won) AS rounds_won,
         SUM(victory + victory_bonus) AS vict, SUM(captures) AS captures,
         ROUND(AVG(ranking_position)::numeric, 2) AS avg_position, COUNT(*) FILTER (WHERE ranking_position = 1) AS nights_won
  FROM nights GROUP BY 1
),
-- Sequência de noites seguidas no pódio / vencendo, na ordem das noites em que jogou.
nseq AS (
  SELECT ranking_position,
         ROW_NUMBER() OVER (ORDER BY game_date) - ROW_NUMBER() OVER (PARTITION BY ranking_position <= 3 ORDER BY game_date) AS g3
  FROM nights
)
SELECT jsonb_build_object(
  'player_id', p_player,
  'totals', (SELECT jsonb_build_object(
      'nights', COUNT(*), 'maps', COALESCE(SUM(maps_played), 0), 'rounds', COALESCE(SUM(rounds_played), 0),
      'rounds_won', COALESCE(SUM(rounds_won), 0), 'rounds_lost', COALESCE(SUM(rounds_lost), 0), 'rounds_draw', COALESCE(SUM(rounds_draw), 0),
      'victory', COALESCE(SUM(victory), 0), 'victory_bonus', COALESCE(SUM(victory_bonus), 0),
      'kills', COALESCE(SUM(kills), 0), 'deaths', COALESCE(SUM(deaths), 0), 'team_kills', COALESCE(SUM(team_kills), 0),
      'captures', COALESCE(SUM(captures), 0), 'capblocks', COALESCE(SUM(capblocks), 0), 'conquests', COALESCE(SUM(conquests), 0),
      'points', COALESCE(SUM(ranking_points), 0),
      'nights_won', COUNT(*) FILTER (WHERE ranking_position = 1),
      'podiums', COUNT(*) FILTER (WHERE ranking_position <= 3),
      'avg_position', ROUND(AVG(ranking_position)::numeric, 2),
      'first_night', MIN(game_date), 'last_night', MAX(game_date)) FROM nights),
  'ranks', (SELECT to_jsonb(r) - 'player_id' FROM ranks r WHERE r.player_id = p_player),
  'positions', COALESCE((SELECT jsonb_agg(jsonb_build_object('pos', ranking_position, 'n', n) ORDER BY ranking_position)
      FROM (SELECT ranking_position, COUNT(*) AS n FROM nights WHERE ranking_position IS NOT NULL GROUP BY 1) x), '[]'::jsonb),
  'records', jsonb_build_object(
      'best_kills_night', (SELECT jsonb_build_object('v', kills, 'date', game_date) FROM nights ORDER BY kills DESC, game_date DESC LIMIT 1),
      'best_points_night', (SELECT jsonb_build_object('v', ranking_points, 'date', game_date) FROM nights ORDER BY ranking_points DESC, game_date DESC LIMIT 1),
      'best_captures_night', (SELECT jsonb_build_object('v', captures, 'date', game_date) FROM nights ORDER BY captures DESC, game_date DESC LIMIT 1),
      'best_kd_night', (SELECT jsonb_build_object('v', ROUND(kills::numeric / NULLIF(deaths, 0), 2), 'kills', kills, 'deaths', deaths, 'date', game_date)
                        FROM nights WHERE kills >= 10 AND deaths > 0 ORDER BY kills::numeric / deaths DESC, game_date DESC LIMIT 1),
      'best_round', (SELECT to_jsonb(b) FROM best_round b),
      'kill_streak', (SELECT best FROM streak),
      'podium_streak', COALESCE((SELECT MAX(n) FROM (SELECT g3, COUNT(*) AS n FROM nseq WHERE ranking_position <= 3 GROUP BY g3) x), 0)),
  'events', (SELECT jsonb_build_object(
      'kills_logged', COUNT(*) FILTER (WHERE event_type = 'Kill' AND player_id = p_player AND target_player_id IS DISTINCT FROM p_player),
      'deaths_logged', COUNT(*) FILTER (WHERE event_type = 'Kill' AND target_player_id = p_player AND player_id IS DISTINCT FROM p_player),
      'dominations', COUNT(*) FILTER (WHERE event_type = 'Domination' AND player_id = p_player),
      'dominated', COUNT(*) FILTER (WHERE event_type = 'Domination' AND target_player_id = p_player),
      'revenges', COUNT(*) FILTER (WHERE event_type = 'Revenge' AND player_id = p_player),
      'suicides', COUNT(*) FILTER (WHERE event_type = 'Suicide' AND COALESCE(target_player_id, player_id) = p_player)) FROM ev),
  'weapons', COALESCE((SELECT jsonb_agg(jsonb_build_object('weapon', weapon, 'kills', k, 'deaths', d) ORDER BY k DESC, d DESC, weapon)
      FROM (SELECT weapon,
                   COUNT(*) FILTER (WHERE player_id = p_player AND NOT is_tk) AS k,
                   COUNT(*) FILTER (WHERE target_player_id = p_player AND NOT is_tk) AS d
            FROM kills GROUP BY weapon) w), '[]'::jsonb),
  'victims', COALESCE((SELECT jsonb_agg(jsonb_build_object('player_id', target_player_id, 'n', n) ORDER BY n DESC)
      FROM (SELECT target_player_id, COUNT(*) AS n FROM kills WHERE player_id = p_player AND NOT is_tk AND target_player_id IS NOT NULL
            GROUP BY 1 ORDER BY n DESC LIMIT 5) v), '[]'::jsonb),
  'nemeses', COALESCE((SELECT jsonb_agg(jsonb_build_object('player_id', player_id, 'n', n) ORDER BY n DESC)
      FROM (SELECT player_id, COUNT(*) AS n FROM kills WHERE target_player_id = p_player AND NOT is_tk AND player_id IS NOT NULL
            GROUP BY 1 ORDER BY n DESC LIMIT 5) v), '[]'::jsonb),
  'dominated_most', COALESCE((SELECT jsonb_agg(jsonb_build_object('player_id', target_player_id, 'n', n) ORDER BY n DESC)
      FROM (SELECT target_player_id, COUNT(*) AS n FROM ev WHERE event_type = 'Domination' AND player_id = p_player AND target_player_id IS NOT NULL
            GROUP BY 1 ORDER BY n DESC LIMIT 5) v), '[]'::jsonb),
  'mates', COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.together DESC) FROM mates m), '[]'::jsonb),
  'sides', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM sides s), '[]'::jsonb),
  'maps', COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.rounds DESC) FROM map_rows m), '[]'::jsonb),
  'months', COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.month) FROM months m), '[]'::jsonb),
  'nights', COALESCE((SELECT jsonb_agg(jsonb_build_object('game_session_id', game_session_id, 'game_date', game_date, 'pos', ranking_position,
      'players', players, 'points', ranking_points, 'kills', kills, 'deaths', deaths, 'rounds', rounds_played, 'rounds_won', rounds_won,
      'vict', victory + victory_bonus, 'captures', captures, 'maps', maps_played) ORDER BY game_date DESC) FROM nights), '[]'::jsonb),
  'log_since', (SELECT MIN(gs.game_date) FROM round_events e JOIN rounds r ON r.id = e.round_id
                JOIN map_sessions ms ON ms.id = r.map_session_id JOIN game_sessions gs ON gs.id = ms.game_session_id
                WHERE e.event_type = 'Domination')
)
$$;

REVOKE ALL ON FUNCTION public.dea_jogador(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_jogador(uuid) TO anon, authenticated;

-- Resumo de todos os jogadores para os cards da lista (/estatisticas/jogadores).
CREATE OR REPLACE FUNCTION public.dea_jogadores_resumo()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
SELECT COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM (
  SELECT g.player_id, COUNT(*) AS nights, SUM(g.kills) AS kills, SUM(g.deaths) AS deaths,
         SUM(g.victory + g.victory_bonus) AS vict, SUM(g.ranking_points) AS points,
         SUM(g.rounds_played) AS rounds, SUM(g.rounds_won) AS rounds_won,
         COUNT(*) FILTER (WHERE g.ranking_position = 1) AS nights_won,
         COUNT(*) FILTER (WHERE g.ranking_position <= 3) AS podiums,
         MAX(gs.game_date) AS last_night
  FROM game_session_player_stats g JOIN game_sessions gs ON gs.id = g.game_session_id
  WHERE g.team = 'total'
  GROUP BY g.player_id
) t;
$$;

REVOKE ALL ON FUNCTION public.dea_jogadores_resumo() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_jogadores_resumo() TO anon, authenticated;
