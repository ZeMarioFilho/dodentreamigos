-- Estatísticas de duplas (página pública /estatisticas/duplas).
-- Dupla = dois jogadores ativos no mesmo time, no mesmo round. Função somente leitura que devolve
-- AGREGADOS por dupla (sem linhas brutas, chat ou log), a partir dos rounds consolidados
-- (round_player_stats) e, nas armas, dos eventos de Kill desses rounds.
-- Round vencido = os dois venceram o round. A ordem e a amostra mínima dos rankings são regra do
-- site (src/lib/dea/duplas.rules.ts); aqui só ficam de fora recortes com menos de 10 rounds juntos.
-- Formato compacto: cada dupla tem um número (id) e os recortes vêm como listas
-- [id, rounds, vencidos, kills, mortes].
-- Idempotente.
CREATE OR REPLACE FUNCTION public.dea_duplas()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
s AS MATERIALIZED (
  SELECT r.round_id, r.map_session_id, r.game_session_id, r.player_id,
         COALESCE(r.team_at_end, r.team_at_start)::text AS team, r.result::text AS result,
         r.kills, r.deaths, r.captures, r.capblocks
  FROM round_player_stats r JOIN players pl ON pl.id = r.player_id
  WHERE COALESCE(pl.is_active, true)
),
p AS MATERIALIZED (
  SELECT a.round_id, a.map_session_id, a.game_session_id, a.player_id AS x, b.player_id AS y, a.team,
         (a.result = 'win' AND b.result = 'win')::int AS won,
         (a.result = 'loss' AND b.result = 'loss')::int AS lost,
         a.kills + b.kills AS kills, a.deaths + b.deaths AS deaths,
         a.captures + b.captures AS captures, a.capblocks + b.capblocks AS capblocks,
         gs.game_date, ms.map_id
  FROM s a
  JOIN s b ON b.round_id = a.round_id AND b.team = a.team AND b.player_id > a.player_id
  JOIN game_sessions gs ON gs.id = a.game_session_id
  JOIN map_sessions ms ON ms.id = a.map_session_id
),
tot AS MATERIALIZED (
  SELECT x, y, ROW_NUMBER() OVER (ORDER BY COUNT(*) DESC, x, y) AS id,
         COUNT(*) AS rounds, SUM(won) AS won, SUM(lost) AS lost, SUM(kills) AS kills, SUM(deaths) AS deaths,
         SUM(captures) AS captures, SUM(capblocks) AS capblocks, COUNT(DISTINCT game_session_id) AS nights,
         COUNT(*) FILTER (WHERE team = 'allies') AS allies_rounds, COALESCE(SUM(won) FILTER (WHERE team = 'allies'), 0) AS allies_won,
         COUNT(*) FILTER (WHERE team = 'axis') AS axis_rounds, COALESCE(SUM(won) FILTER (WHERE team = 'axis'), 0) AS axis_won
  FROM p GROUP BY x, y
  HAVING COUNT(*) >= 10
),
q AS MATERIALIZED (
  SELECT tot.id, p.* FROM p JOIN tot ON tot.x = p.x AND tot.y = p.y
),
players_tot AS (
  SELECT player_id, COUNT(*) AS rounds, COUNT(*) FILTER (WHERE result = 'win') AS won FROM s GROUP BY player_id
),
by_month AS (
  SELECT to_char(game_date, 'YYYY-MM') AS month, id, COUNT(*) AS n, SUM(won) AS w, SUM(kills) AS k, SUM(deaths) AS d
  FROM q GROUP BY 1, 2
),
by_year AS (
  SELECT left(month, 4) AS year, id, SUM(n) AS n, SUM(w) AS w, SUM(k) AS k, SUM(d) AS d FROM by_month GROUP BY 1, 2
),
by_map AS (
  SELECT map_id, id, COUNT(*) AS n, SUM(won) AS w, SUM(kills) AS k, SUM(deaths) AS d FROM q GROUP BY 1, 2
),
map_rounds AS (
  SELECT ms.map_id, COUNT(DISTINCT s.round_id) AS rounds
  FROM s JOIN map_sessions ms ON ms.id = s.map_session_id GROUP BY 1
),
-- Kills por jogador, round e arma (sem suicídio).
wk AS MATERIALIZED (
  SELECT e.round_id, e.player_id, COALESCE(NULLIF(e.metadata->>'weapon', ''), 'desconhecida') AS weapon, COUNT(*) AS n
  FROM round_events e
  WHERE e.event_type = 'Kill' AND e.player_id IS NOT NULL AND e.player_id IS DISTINCT FROM e.target_player_id
  GROUP BY 1, 2, 3
),
-- Mesma arma: rounds em que os dois mataram com a mesma arma. Aqui "k" são só as kills com ela.
by_weapon AS (
  SELECT a.weapon, q.id, COUNT(*) AS n, SUM(q.won) AS w, SUM(a.n + b.n) AS k
  FROM wk a
  JOIN wk b ON b.round_id = a.round_id AND b.weapon = a.weapon AND b.player_id > a.player_id
  JOIN q ON q.round_id = a.round_id AND q.x = a.player_id AND q.y = b.player_id
  GROUP BY 1, 2
),
-- Sequência de rounds vencidos juntos (conta só os rounds em que estavam no mesmo time).
seq AS (
  SELECT q.id, q.won, q.game_date,
         ROW_NUMBER() OVER (PARTITION BY q.id ORDER BY r.started_at, r.id)
           - ROW_NUMBER() OVER (PARTITION BY q.id, q.won ORDER BY r.started_at, r.id) AS g
  FROM q JOIN rounds r ON r.id = q.round_id
),
streaks AS (
  SELECT id, COUNT(*) AS n, MIN(game_date) AS d1, MAX(game_date) AS d2 FROM seq WHERE won = 1 GROUP BY id, g
),
by_night AS (
  SELECT id, game_session_id, game_date, COUNT(*) AS n, SUM(won) AS w, SUM(kills) AS k FROM q GROUP BY 1, 2, 3
),
-- Dobradinha: a dupla terminou a noite em 1º e 2º no ranking.
podium AS (
  SELECT LEAST(a.player_id, b.player_id) AS x, GREATEST(a.player_id, b.player_id) AS y, COUNT(DISTINCT a.game_session_id) AS n
  FROM game_session_player_stats a
  JOIN game_session_player_stats b ON b.game_session_id = a.game_session_id AND b.team = 'total' AND b.ranking_position = 2
  WHERE a.team = 'total' AND a.ranking_position = 1
  GROUP BY 1, 2
)
SELECT jsonb_build_object(
  'pairs', COALESCE((SELECT jsonb_agg(to_jsonb(t) || jsonb_build_object('one_two', COALESCE(o.n, 0)) ORDER BY t.id)
      FROM tot t LEFT JOIN podium o ON o.x = t.x AND o.y = t.y), '[]'::jsonb),
  'players', COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM players_tot t), '[]'::jsonb),
  'years', COALESCE((SELECT jsonb_agg(jsonb_build_object('year', year, 'rows', rows) ORDER BY year DESC)
      FROM (SELECT year, jsonb_agg(jsonb_build_array(id, n, w, k, d) ORDER BY id) AS rows FROM by_year WHERE n >= 10 GROUP BY year) g), '[]'::jsonb),
  'months', COALESCE((SELECT jsonb_agg(jsonb_build_object('month', month, 'rows', rows) ORDER BY month DESC)
      FROM (SELECT month, jsonb_agg(jsonb_build_array(id, n, w, k, d) ORDER BY id) AS rows FROM by_month WHERE n >= 10 GROUP BY month) g), '[]'::jsonb),
  'maps', COALESCE((SELECT jsonb_agg(jsonb_build_object('map_id', m.id, 'code', m.code, 'name', m.name, 'dea_name', m.dea_name,
                                                       'dod_image_url', m.dod_image_url, 'rounds', r.rounds, 'rows', g.rows) ORDER BY r.rounds DESC, m.code)
      FROM (SELECT map_id, jsonb_agg(jsonb_build_array(id, n, w, k, d) ORDER BY id) AS rows FROM by_map WHERE n >= 10 GROUP BY map_id) g
      JOIN maps m ON m.id = g.map_id JOIN map_rounds r ON r.map_id = g.map_id), '[]'::jsonb),
  'weapons', COALESCE((SELECT jsonb_agg(jsonb_build_object('weapon', weapon, 'rows', rows) ORDER BY total DESC, weapon)
      FROM (SELECT weapon, SUM(n) AS total, jsonb_agg(jsonb_build_array(id, n, w, k, 0) ORDER BY id) AS rows FROM by_weapon WHERE n >= 10 GROUP BY weapon) g), '[]'::jsonb),
  'records', jsonb_build_object(
      'streak', (SELECT to_jsonb(t) FROM (SELECT id, n, d1, d2 FROM streaks ORDER BY n DESC, d2 DESC, id LIMIT 1) t),
      'night_wins', (SELECT to_jsonb(t) FROM (SELECT id, game_session_id, game_date, n, w FROM by_night ORDER BY w DESC, n, game_date DESC, id LIMIT 1) t),
      'night_kills', (SELECT to_jsonb(t) FROM (SELECT id, game_session_id, game_date, n, k FROM by_night ORDER BY k DESC, n, game_date DESC, id LIMIT 1) t),
      'round_kills', (SELECT to_jsonb(t) FROM (SELECT q.id, q.kills AS k, q.deaths AS d, q.game_session_id, q.game_date, m.code, m.name, m.dea_name
                      FROM q JOIN maps m ON m.id = q.map_id ORDER BY q.kills DESC, q.deaths, q.game_date DESC, q.id LIMIT 1) t)),
  'total_rounds', (SELECT COUNT(DISTINCT round_id) FROM s),
  'first_night', (SELECT MIN(game_date) FROM p),
  'last_night', (SELECT MAX(game_date) FROM p)
)
$$;

REVOKE ALL ON FUNCTION public.dea_duplas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_duplas() TO anon, authenticated;
