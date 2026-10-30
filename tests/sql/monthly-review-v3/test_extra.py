from pathlib import Path
exec(open(str(Path(__file__).with_name('test_revision.py'))).read().split("sql(f\"INSERT INTO user_roles")[0])
a,s,m,r1,r2,p1,p2,p3=[uid(n) for n in range(1,9)]
month='2026-08-01'
for t,n in [('round_player_stats',5),('round_team_stats',4),('map_session_player_stats',7),('map_session_team_stats',2),('game_session_player_stats',7),('game_session_team_stats',2)]:check('positive '+t+' concrete coverage '+str(n),f'SELECT count(*) FROM {t}',n)
# Inspectable anti-forgery boundary: no role membership, no login, no definer write helpers exposed.
check('executor cannot login and has no role members',"SELECT NOT rolcanlogin AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE roleid=pg_roles.oid) FROM pg_roles WHERE rolname='dea_monthly_executor'",'t')
check('service role cannot assume executor',"SET SESSION AUTHORIZATION service_role; SET ROLE dea_monthly_executor",fail='permission denied')
check('arbitrary custom flag cannot bypass control',"SET ROLE service_role; SET LOCAL dea.monthly_flow='published'; UPDATE monthly_closures SET current_version=42",fail='Transição mensal apenas')
# Each missing snapshot must be rejected by the actual publication function.
# Intentionally corrupt only this isolated fixture inside rolled-back transactions.
sql(f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{a}','coverage verification')")
header=dict(period_label='AGOSTO 2026',total_nights=1,total_maps=1,total_rounds=2,total_players=3,total_kills=0,total_team_kills=0,total_captures=0,total_capblocks=0,total_conquests=0)
rows={'monthly_snapshot_sessions':[dict(game_session_id=s,game_date='2026-08-10',source_revision=int(sql(f"select source_revision from game_sessions where id='{s}'")),position=1)]}
for t in ['round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats','game_session_player_stats','game_session_team_stats']:
 check('publisher rejects missing '+t,f"BEGIN; ALTER TABLE {t} DISABLE TRIGGER USER; DELETE FROM {t} WHERE id=(SELECT id FROM {t} LIMIT 1); ALTER TABLE {t} ENABLE TRIGGER USER; SELECT dea_publish_month('{month}','{a}',dea_month_fingerprint('{month}'),'{json.dumps(header)}'::jsonb,'{json.dumps(rows)}'::jsonb); COMMIT",fail='Cobertura diária incompleta')
check('rejected six publications preserve two versions',"SELECT count(*) FROM monthly_snapshots",2)
# Opposite race ordering: an open-night fact INSERT owns the shared month lock first.
ss=uid(200)
sql(f"INSERT INTO game_sessions(id,game_date) VALUES('{ss}','2026-09-10'); INSERT INTO daily_humiliation_manifests(game_session_id,source_revision,stats_version,generated_by) VALUES('{ss}',0,'DEA-STATS-1.0','{a}')")
fp=sql("SELECT dea_month_fingerprint('2026-09-01')")
writer=subprocess.Popen(BASE+['-c',f"BEGIN; INSERT INTO daily_humiliation_pairs VALUES('{ss}','{p1}','{p2}',3); SELECT pg_sleep(1.5); COMMIT"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
time.sleep(.4);t0=time.monotonic()
result=subprocess.run(BASE+['-c',f"SET ROLE service_role; SELECT dea_publish_month('2026-09-01','{a}','{fp}','{{}}','{{}}')"],text=True,capture_output=True)
elapsed=time.monotonic()-t0;out,err=writer.communicate();assert writer.returncode==0,err
assert result.returncode!=0 and 'Prévia desatualizada' in result.stderr and elapsed>.7,(elapsed,result.stderr)
passed.append('fact INSERT first: publication waits then stale fingerprint rejects');print('PASS',passed[-1],round(elapsed,2),'seconds')
check('opposite race publishes no September snapshot',"SELECT count(*) FROM monthly_snapshots WHERE period_month='2026-09-01'",0)
old=json.loads(Path('/tmp/dea-monthly-v3/results.json').read_text());Path('/tmp/dea-monthly-v3/results.json').write_text(json.dumps(old+passed,indent=2));print('TOTAL combined',len(old+passed))
