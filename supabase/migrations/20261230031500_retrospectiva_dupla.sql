-- Retrospectiva: a dupla do ano passa a contar vitórias como a página Duplas (dea_duplas).
-- Muda só o CTE mates de dea_retrospectiva_jogador; o resto é igual a 20261229150000_retrospectiva.sql.
-- Idempotente.

-- O ano de um jogador: meses, melhor noite, armas, duelos, parceiros e mapa.
CREATE OR REPLACE FUNCTION public.dea_retrospectiva_jogador(p_player uuid, p_year integer)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
nights AS MATERIALIZED (
  SELECT g.*, gs.game_date,
         (SELECT COUNT(*) FROM game_session_player_stats x WHERE x.game_session_id = g.game_session_id AND x.team = 'total') AS players
  FROM game_session_player_stats g JOIN game_sessions gs ON gs.id = g.game_session_id
  WHERE g.team = 'total' AND g.player_id = p_player
    AND gs.game_date >= make_date(p_year, 1, 1) AND gs.game_date < make_date(p_year + 1, 1, 1)
),
me AS MATERIALIZED (
  SELECT s.round_id, s.map_session_id, COALESCE(s.team_at_end, s.team_at_start)::text AS team, s.result::text AS result, s.kills
  FROM round_player_stats s
  WHERE s.player_id = p_player AND s.game_session_id IN (SELECT game_session_id FROM nights)
),
ev AS MATERIALIZED (
  SELECT e.round_id, e.event_type, e.player_id, e.target_player_id, e.event_time, e.source_line_number,
         COALESCE(NULLIF(e.metadata->>'weapon', ''), 'desconhecida') AS weapon, me.team
  FROM me JOIN round_events e ON e.round_id = me.round_id
  WHERE e.event_type IN ('Kill', 'Domination', 'Suicide') AND (e.player_id = p_player OR e.target_player_id = p_player)
),
-- Kill em companheiro de time não conta (mesma regra da ficha do jogador).
kills AS MATERIALIZED (
  SELECT ev.* FROM ev
  WHERE ev.event_type = 'Kill' AND ev.player_id IS DISTINCT FROM ev.target_player_id
    AND NOT EXISTS (
      SELECT 1 FROM round_player_stats o
      WHERE o.round_id = ev.round_id AND o.player_id = CASE WHEN ev.player_id = p_player THEN ev.target_player_id ELSE ev.player_id END
        AND COALESCE(o.team_at_end, o.team_at_start)::text = ev.team)
),
life AS (
  SELECT round_id, (event_type = 'Kill' AND player_id = p_player AND target_player_id IS DISTINCT FROM p_player) AS is_kill,
         SUM(CASE WHEN event_type = 'Suicide' OR target_player_id = p_player THEN 1 ELSE 0 END)
           OVER (PARTITION BY round_id ORDER BY event_time, source_line_number) AS life_no
  FROM ev WHERE event_type IN ('Kill', 'Suicide')
),
duels AS (
  SELECT CASE WHEN player_id = p_player THEN target_player_id ELSE player_id END AS pid,
         COUNT(*) FILTER (WHERE player_id = p_player) AS killed,
         COUNT(*) FILTER (WHERE target_player_id = p_player) AS died
  FROM kills GROUP BY 1
),
-- Vitória da dupla só conta quando registrada para os dois (mesma regra de dea_duplas).
mates AS (
  SELECT o.player_id AS pid, COUNT(*) AS rounds, COUNT(*) FILTER (WHERE me.result = 'win' AND o.result = 'win') AS won
  FROM me JOIN round_player_stats o ON o.round_id = me.round_id AND o.player_id <> p_player
    AND COALESCE(o.team_at_end, o.team_at_start)::text = me.team
  GROUP BY 1
)
SELECT jsonb_build_object(
  'player_id', p_player,
  'year', p_year,
  'months', COALESCE((SELECT jsonb_agg(jsonb_build_object('month', m, 'nights', c, 'kills', k) ORDER BY m)
      FROM (SELECT EXTRACT(MONTH FROM game_date)::int AS m, COUNT(*) AS c, SUM(kills) AS k FROM nights GROUP BY 1) x), '[]'::jsonb),
  'best_night', (SELECT jsonb_build_object('date', game_date, 'kills', kills, 'maps', maps_played, 'position', ranking_position, 'players', players)
      FROM nights WHERE kills > 0 ORDER BY kills DESC, game_date DESC LIMIT 1),
  'best_round', COALESCE((SELECT MAX(kills) FROM me), 0),
  'kill_streak', COALESCE((SELECT MAX(c) FROM (SELECT COUNT(*) FILTER (WHERE is_kill) AS c FROM life GROUP BY round_id, life_no) x), 0),
  'dominations', (SELECT COUNT(*) FROM ev WHERE event_type = 'Domination' AND player_id = p_player),
  'classes', COALESCE((SELECT jsonb_agg(jsonb_build_object('class', class, 'kills', c) ORDER BY c DESC, class)
      FROM (SELECT w.combat_class AS class, COUNT(*) AS c FROM kills k JOIN weapons w ON lower(w.dod_name) = lower(k.weapon)
            WHERE k.player_id = p_player AND w.combat_class IS NOT NULL GROUP BY 1) x), '[]'::jsonb),
  'weapons', COALESCE((SELECT jsonb_agg(jsonb_build_object('weapon', weapon, 'name', name, 'class', class, 'kills', c) ORDER BY c DESC, weapon)
      FROM (SELECT k.weapon, MAX(w.dea_name) AS name, MAX(w.combat_class) AS class, COUNT(*) AS c
            FROM kills k LEFT JOIN weapons w ON lower(w.dod_name) = lower(k.weapon)
            WHERE k.player_id = p_player GROUP BY k.weapon) x), '[]'::jsonb),
  'duels', COALESCE((SELECT jsonb_agg(jsonb_build_object('player_id', d.pid, 'killed', d.killed, 'died', d.died) ORDER BY d.died DESC, d.pid)
      FROM duels d JOIN players pl ON pl.id = d.pid WHERE COALESCE(pl.is_active, true)), '[]'::jsonb),
  'mates', COALESCE((SELECT jsonb_agg(jsonb_build_object('player_id', m.pid, 'rounds', m.rounds, 'won', m.won) ORDER BY m.rounds DESC, m.pid)
      FROM mates m JOIN players pl ON pl.id = m.pid WHERE COALESCE(pl.is_active, true)), '[]'::jsonb),
  'top_map', (SELECT to_jsonb(x) FROM (
      SELECT m.code, m.name, m.dea_name, COUNT(DISTINCT me.map_session_id) AS played
      FROM me JOIN map_sessions ms ON ms.id = me.map_session_id JOIN maps m ON m.id = ms.map_id
      GROUP BY 1, 2, 3 ORDER BY played DESC, m.code LIMIT 1) x)
)
$$;

REVOKE ALL ON FUNCTION public.dea_retrospectiva_jogador(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_retrospectiva_jogador(uuid, integer) TO anon, authenticated;
