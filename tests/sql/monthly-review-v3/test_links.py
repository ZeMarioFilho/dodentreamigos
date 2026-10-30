from pathlib import Path
exec(open(str(Path(__file__).with_name('test_revision.py'))).read().split("sql(f\"INSERT INTO user_roles")[0])
s,m,r1=[uid(n) for n in [2,3,4]];ss=uid(200)
# August remains reopened but protected published facts; reclose monthly using temporary fixture only
# Closed month row for October is NOT inserted: use existing snapshot and legitimate republish in Aug not needed.
# Make closed state solely for this fixture; this must not be mistaken for production flow verification.
sql("ALTER TABLE monthly_closures DISABLE TRIGGER USER; UPDATE monthly_closures SET status='closed'; ALTER TABLE monthly_closures ENABLE TRIGGER USER;")
check('event cannot move from closed month to open night',f"UPDATE round_events SET round_id=NULL,source_file_id=NULL",fail='Mês fechado')
check('conflicting open file + closed round resolves both references',f"INSERT INTO round_events(round_id,source_file_id) VALUES('{r1}',NULL)",fail='Mês fechado')
check('inconsistent direct session + closed map cannot bypass guard',f"INSERT INTO source_files(game_session_id,map_session_id) VALUES('{ss}','{m}')",fail='Mês fechado')
check('snapshot moved to open session still checks old month',f"UPDATE game_session_player_stats SET game_session_id='{ss}'",fail='Mês fechado')
old=json.loads(Path('/tmp/dea-monthly-v3/results.json').read_text());Path('/tmp/dea-monthly-v3/results.json').write_text(json.dumps(old+passed,indent=2));print('TOTAL combined',len(old+passed))
