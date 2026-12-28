"""Execute only extracted SELECTs over artificial in-memory relations; no DDL/RPC."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, '/tmp/dea-sql-review-libs')
import duckdb
import pandas as pd
from pglast import parse_sql, parse_plpgsql

sql = Path('supabase/migrations/20261228030000_situacao_saida_de_jogador.sql').read_text()
parse_sql(sql)
for statement in re.findall(r'CREATE (?:OR REPLACE )?FUNCTION\b.*?END \$\$;', sql, re.S):
    parse_plpgsql(statement)

fixture = json.load(sys.stdin)
db = duckdb.connect(':memory:')
text_fields = {'id', 'round_id', 'player_id', 'map_session_id', 'game_session_id',
               'team', 'team_at_end', 'team_at_win', 'left_at', 'winner_team', 'result', 'stats_version'}
for name, rows in fixture['tables'].items():
    frame = pd.DataFrame(rows)
    for column in frame.columns:
        if column in text_fields:
            frame[column] = frame[column].astype('string')
    db.register(name, frame)

def adapt(query):
    query = query.replace('public.stats_team_scope', 'VARCHAR').replace('public.', '')
    # PostgreSQL keeps the source column name on casts; DuckDB does not.
    query = query.replace('tick_score::bigint\n', 'tick_score::bigint AS tick_score\n')
    return re.sub(r'\bs\b', "'g'", query)

checks = []
for query in re.findall(r'IF EXISTS \(\s*(WITH .*?)\s*\) THEN RAISE EXCEPTION', sql, re.S):
    if 'WITH expected AS (\n      SELECT round_id,team_at_end' in query or 'WITH contributions AS' in query or 'WITH scoped AS' in query:
        differences = db.execute(adapt(query)).fetchall()
        if differences:
            raise AssertionError(f'Validation differences: {differences}')
        checks.append('identity' if 'SELECT round_id,team_at_end' in query else 'mapTeam' if 'contributions' in query else 'playerScope')

diagnostic_ctes = sql.split('  WITH rd AS (', 1)[1].split('  SELECT jsonb_agg', 1)[0]
diagnostics = db.execute(adapt('WITH rd AS (' + diagnostic_ctes + ' SELECT scope,"scopeId",status FROM all_d')).fetchall()
assert len(checks) == 4, checks
print(json.dumps({'checks': checks, 'diagnostics': sorted(diagnostics)}))