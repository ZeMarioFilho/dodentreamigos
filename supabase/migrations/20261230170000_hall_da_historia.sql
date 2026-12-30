-- Hall da História (página pública /hall-da-historia).
-- Função somente leitura que devolve AGREGADOS: pódio dos anos e campeões dos meses encerrados,
-- e o dono de cada recorde (empate traz todos). Nunca devolve linhas brutas, chat ou log.
-- Títulos: mesma ordem oficial e mesmo encerramento de dea_conquistas (dea_period_closed).
-- "vida" (kills sem morrer) e "seguidas" (noites seguidas): mesmas regras de dea_conquistas.
-- Não altera noites, snapshots nem pontuação. Idempotente.
CREATE OR REPLACE FUNCTION public.dea_hall_da_historia()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
n AS MATERIALIZED (
  SELECT g.game_session_id AS sid, g.player_id, gs.game_date AS d, g.kills, g.deaths, g.kd, g.captures, g.capblocks,
         g.team_kills, g.ranking_points, g.victory + g.victory_bonus AS vict
  FROM game_session_player_stats g
  JOIN game_sessions gs ON gs.id = g.game_session_id
  JOIN players p ON p.id = g.player_id
  WHERE g.team = 'total' AND COALESCE(p.is_active, true)
),
-- Títulos ------------------------------------------------------------------------------------
period_tot AS (
  SELECT k.key, n.player_id, SUM(n.ranking_points) AS pts, SUM(n.vict) AS vict, SUM(n.captures + n.capblocks) AS flags,
         SUM(n.kills) AS kills, CASE WHEN SUM(n.deaths) = 0 THEN SUM(n.kills)::numeric ELSE SUM(n.kills)::numeric / SUM(n.deaths) END AS kd
  FROM n CROSS JOIN LATERAL (VALUES (to_char(n.d, 'YYYY')), (to_char(n.d, 'YYYY-MM'))) k(key)
  GROUP BY 1, 2
),
closed AS MATERIALIZED (
  SELECT key FROM (SELECT DISTINCT key FROM period_tot) x WHERE public.dea_period_closed(key)
),
period_rank AS (
  SELECT t.key, t.player_id, t.pts, RANK() OVER (PARTITION BY t.key ORDER BY pts DESC, vict DESC, flags DESC, kills DESC, kd DESC) AS position
  FROM period_tot t JOIN closed USING (key)
),
-- Kills sem morrer ---------------------------------------------------------------------------
ev AS MATERIALIZED (
  SELECT e.id, e.round_id, e.event_type, e.event_time, e.player_id, e.target_player_id, e.metadata->>'weapon' AS weapon, ms.game_session_id AS sid
  FROM round_events e JOIN rounds r ON r.id = e.round_id JOIN map_sessions ms ON ms.id = r.map_session_id
  WHERE e.event_type IN ('Kill', 'Suicide', 'Domination')
),
life_ev AS (
  SELECT round_id, sid, event_time, id, player_id AS who, 1 AS is_kill FROM ev WHERE event_type = 'Kill' AND player_id IS NOT NULL
  UNION ALL
  SELECT round_id, sid, event_time, id, target_player_id, 0 FROM ev WHERE event_type = 'Kill' AND target_player_id IS NOT NULL
  UNION ALL
  SELECT round_id, sid, event_time, id, player_id, 0 FROM ev WHERE event_type = 'Suicide' AND player_id IS NOT NULL
),
lives AS (
  SELECT who, sid, COUNT(*) AS v FROM (
    SELECT who, round_id, sid, is_kill,
           SUM(1 - is_kill) OVER (PARTITION BY who, round_id ORDER BY event_time, is_kill DESC, id ROWS UNBOUNDED PRECEDING) AS life
    FROM life_ev
  ) l WHERE is_kill = 1 GROUP BY who, round_id, sid, life
),
-- Noites seguidas ----------------------------------------------------------------------------
night_seq AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY game_date, id) AS i FROM game_sessions WHERE id IN (SELECT sid FROM n)
),
streak AS (
  SELECT player_id, COUNT(*) AS v, MIN(d) AS d1, MAX(d) AS d2 FROM (
    SELECT n.player_id, n.d, s.i - ROW_NUMBER() OVER (PARTITION BY n.player_id ORDER BY s.i) AS grp
    FROM n JOIN night_seq s ON s.id = n.sid
  ) a GROUP BY player_id, grp
),
-- Candidatos a recorde: id, valor, dono (nulo = grupo), noite (ou início/fim) e mapa -----------
cand AS (
            SELECT 'noite_kills' AS id, kills::numeric AS v, player_id, d, NULL::date AS d2, NULL::uuid AS map_id FROM n
  UNION ALL SELECT 'noite_bandeiras', captures, player_id, d, NULL, NULL FROM n
  UNION ALL SELECT 'noite_bloqueios', capblocks, player_id, d, NULL, NULL FROM n
  UNION ALL SELECT 'noite_kd', round(kd::numeric, 2), player_id, d, NULL, NULL FROM n WHERE kills >= 50
  UNION ALL SELECT 'noite_mortes', deaths, player_id, d, NULL, NULL FROM n
  UNION ALL SELECT 'noite_team_kills', team_kills, player_id, d, NULL, NULL FROM n
  UNION ALL (SELECT 'noite_dominacoes', COUNT(*), e.player_id, n.d, NULL, NULL
             FROM ev e JOIN n ON n.sid = e.sid AND n.player_id = e.player_id WHERE e.event_type = 'Domination' GROUP BY e.player_id, n.sid, n.d)
  UNION ALL (SELECT 'noite_humilhado', COUNT(*), e.target_player_id, n.d, NULL, NULL
             FROM ev e JOIN n ON n.sid = e.sid AND n.player_id = e.target_player_id
             WHERE e.event_type = 'Kill' AND e.player_id IS NOT NULL AND e.player_id <> e.target_player_id
               AND e.weapon IN ('punch', 'spade', 'shovel', 'amerknife', 'knife', 'gerknife')
             GROUP BY e.target_player_id, n.sid, n.d)
  UNION ALL SELECT 'mapa_kills', m.kills, m.player_id, n.d, NULL, ms.map_id
            FROM map_session_player_stats m JOIN map_sessions ms ON ms.id = m.map_session_id
            JOIN n ON n.sid = m.game_session_id AND n.player_id = m.player_id WHERE m.team = 'total'
  UNION ALL SELECT 'partida_kills', s.kills, s.player_id, n.d, NULL, ms.map_id
            FROM round_player_stats s JOIN map_sessions ms ON ms.id = s.map_session_id
            JOIN n ON n.sid = s.game_session_id AND n.player_id = s.player_id
  UNION ALL SELECT 'vida', l.v, l.who, n.d, NULL, NULL FROM lives l JOIN n ON n.sid = l.sid AND n.player_id = l.who
  UNION ALL SELECT 'seguidas', v, player_id, d1, d2, NULL FROM streak
  UNION ALL SELECT 'mes_pontos', pts, player_id, to_date(key, 'YYYY-MM'), NULL, NULL FROM period_rank WHERE length(key) = 7
  UNION ALL (SELECT 'grupo_kills', SUM(kills), NULL, d, NULL, NULL FROM n GROUP BY sid, d)
  UNION ALL (SELECT 'grupo_bandeiras', SUM(captures), NULL, d, NULL, NULL FROM n GROUP BY sid, d)
),
best AS (
  SELECT DISTINCT c.* FROM (SELECT *, MAX(v) OVER (PARTITION BY id) AS top FROM cand) c WHERE c.v = c.top AND c.v > 0
)
SELECT jsonb_build_object(
  'first_night', (SELECT MIN(d) FROM n),
  'last_night', (SELECT MAX(d) FROM n),
  'years', COALESCE((SELECT jsonb_agg(jsonb_build_object('year', key::int, 'position', position, 'player_id', player_id, 'points', pts) ORDER BY key DESC, position, player_id)
      FROM period_rank WHERE length(key) = 4 AND position <= 3), '[]'::jsonb),
  'months', COALESCE((SELECT jsonb_agg(jsonb_build_object('month', key, 'player_id', player_id, 'points', pts) ORDER BY key, player_id)
      FROM period_rank WHERE length(key) = 7 AND position = 1), '[]'::jsonb),
  'records', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', b.id, 'value', b.v, 'player_id', b.player_id, 'date', b.d, 'until', b.d2,
        'map', CASE WHEN m.id IS NULL THEN NULL ELSE jsonb_build_object('code', m.code, 'name', m.name, 'dea_name', m.dea_name) END) ORDER BY b.id, b.d, b.player_id)
      FROM best b LEFT JOIN maps m ON m.id = b.map_id), '[]'::jsonb)
)
$$;

REVOKE ALL ON FUNCTION public.dea_hall_da_historia() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_hall_da_historia() TO anon, authenticated;
