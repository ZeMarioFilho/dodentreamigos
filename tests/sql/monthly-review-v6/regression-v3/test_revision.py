from pathlib import Path
import subprocess,json,threading,time,uuid
BASE=['psql','-h','/tmp/dea-etapa2/socket','-p','55439','-U','lovable','-d','dea_v6_reg','-v','ON_ERROR_STOP=1','-Atq']
passed=[]
def sql(q,fail=None):
 p=subprocess.run(BASE+['-c',q],text=True,capture_output=True)
 if fail:
  assert p.returncode!=0 and fail in p.stderr,(q[:150],p.stdout,p.stderr)
 else: assert p.returncode==0,(q[:150],p.stderr)
 return p.stdout.strip()
def check(name,q,expected=None,fail=None):
 out=sql(q,fail)
 if expected is not None: assert out.splitlines()[-1]==str(expected),(name,out,expected)
 passed.append(name);print('PASS',name)
def uid(n): return f'00000000-0000-0000-0000-{n:012d}'
a,s,m,r1,r2,p1,p2,p3=[uid(n) for n in range(1,9)]
month='2026-08-01'
source_tables=['game_sessions','game_session_closures','map_sessions','rounds','source_files','round_events','unrecognized_events','round_player_participation','map_round_conquerors','manual_bonuses','round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats','game_session_player_stats','game_session_team_stats','game_session_recaps','daily_humiliation_manifests','daily_humiliation_pairs']
# v5 adaptation: complete server-built payload reconciled with this fixture, published through approval.
def full_payload():
 rev=int(sql(f"select source_revision from game_sessions where id='{s}'"))
 cols=json.loads(sql("SELECT json_agg(column_name) FROM information_schema.columns WHERE table_schema='public' AND table_name='monthly_snapshot_players' AND data_type='numeric'"))
 nm={p1:'Test1',p2:'Test2',p3:'Test3'}
 z=lambda keys:{k:0 for k in keys}
 tc=['rounds','rounds_won','rounds_lost','rounds_draw','kills','deaths','team_kills','captures','capblocks','conquests']
 mc=['rounds_played','victory','victory_bonus','captures','capblocks','kills','deaths','team_kills','kd']
 r={'monthly_snapshot_sessions':[dict(game_session_id=s,game_date='2026-08-10',source_revision=rev,position=1)],
  'monthly_snapshot_players':[dict(**dict(z(cols),nights=1,ranking_points=5),player_id=p,position=i,nickname=nm[p],name=nm[p]) for i,p in enumerate([p1,p2,p3],1)],
  'monthly_snapshot_teams':[dict(team=t,position=i,**z(tc)) for i,t in enumerate(['allies','axis'],1)],
  'monthly_snapshot_maps':[dict(map_id=uid(9),position=1,name='Mapa',code='m',sessions=1,rounds=0,allies_wins=0,axis_wins=0,draws=0)],
  'monthly_snapshot_map_sessions':[dict(map_id=uid(9),map_session_id=m,position=1)],
  'monthly_snapshot_map_players':[dict(map_id=uid(9),player_id=p,position=i,name=nm[p],**z(mc)) for i,p in enumerate([p1,p2,p3],1)],
  'monthly_snapshot_evolution':[dict(position=1,label='10/08',player_id=p,player_name=nm[p],points=5) for p in [p1,p2,p3]],
  'monthly_snapshot_trend':[dict(position=1,period_key='2026-08-10',label='10',sessions=1,rounds=0,kills=0,captures=0)],
  'monthly_snapshot_humiliations':[dict(victim_player_id=p2,attacker_player_id=p1,victim_name='Test2',attacker_name='Test1',quantity=1)],
  'monthly_snapshot_conquerors':[]}
 h=dict(period_label='AGOSTO 2026',total_nights=1,total_maps=1,total_rounds=0,total_players=3,total_kills=0,total_team_kills=0,total_captures=0,total_capblocks=0,total_conquests=0)
 return h,r
def lj(v): return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
def v5_publish(mo,actor,fingerprint,h,r,raw_fp=None):
 fpx=raw_fp or f"'{fingerprint}'"
 return f"SELECT dea_publish_month('{mo}',{actor},(SELECT dea_approve_month_preview('{mo}',{actor},{fpx},dea_month_payload_hash({lj(h)},{lj(r)}),{lj(h)},{lj(r)})),{lj(h)},{lj(r)})"
sql(f"INSERT INTO user_roles VALUES('{a}','admin'); INSERT INTO players(id) VALUES('{p1}'),('{p2}'),('{p3}'); INSERT INTO maps(id) VALUES('{uid(9)}'); INSERT INTO game_sessions(id,game_date) VALUES('{s}','2026-08-10'); INSERT INTO map_sessions(id,game_session_id,map_id) VALUES('{m}','{s}','{uid(9)}'); INSERT INTO rounds(id,map_session_id,winner_team) VALUES('{r1}','{m}','allies'),('{r2}','{m}','axis');")
# Three players; p3 ends spectator even though initial team is allies; p1 switches armies.
for i,(r,p,team,end) in enumerate([(r1,p1,'allies','allies'),(r1,p2,'axis','axis'),(r1,p3,'allies','spectator'),(r2,p1,'allies','axis'),(r2,p2,'axis','allies')]):
 sql(f"INSERT INTO round_player_participation(id,round_id,player_id,team,team_at_end,participated) VALUES('{uid(20+i)}','{r}','{p}','{team}','{end}',true)")
f=uid(30)
sql(f"INSERT INTO source_files(id,game_session_id,map_session_id) VALUES('{f}','{s}','{m}'); INSERT INTO round_events(round_id,source_file_id) VALUES('{r1}','{f}'); INSERT INTO unrecognized_events(source_file_id) VALUES('{f}'); INSERT INTO manual_bonuses(round_id) VALUES('{r1}'); INSERT INTO map_round_conquerors(round_id) VALUES('{r1}');")
keys={ 'round_player_stats':['round_id','player_id'], 'round_team_stats':['round_id','team'], 'map_session_player_stats':['map_session_id','player_id','team'], 'map_session_team_stats':['map_session_id','team'], 'game_session_player_stats':['game_session_id','player_id','team'], 'game_session_team_stats':['game_session_id','team'] }
def insert_record(table,values):
 cols=json.loads(sql("SELECT json_agg(json_build_object('name',column_name,'type',data_type,'nullable',is_nullable,'default',column_default) ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name='"+table+"'"))
 row=dict(values)
 for c in cols:
  n=c['name']
  if n not in row and c['nullable']=='NO' and c['default'] is None:
   row[n]=0 if c['type'] in ('integer','numeric','bigint') else 'DEA-STATS-1.0' if n=='stats_version' else 'draw' if n=='result' else 'test'
 names=','.join(row); vals=','.join('NULL' if v is None else "'"+str(v).replace("'","''")+"'" for v in row.values())
 sql(f'INSERT INTO {table}({names}) VALUES({vals})')
round_players=[(r1,p1,'allies'),(r1,p2,'axis'),(r1,p3,None),(r2,p1,'axis'),(r2,p2,'allies')]
for r,p,t in round_players: insert_record('round_player_stats',dict(round_id=r,map_session_id=m,game_session_id=s,player_id=p,team_at_end=t))
for r in [r1,r2]:
 for t in ['allies','axis']:insert_record('round_team_stats',dict(round_id=r,map_session_id=m,game_session_id=s,team=t))
for p,teams in [(p1,['total','allies','axis']),(p2,['total','allies','axis']),(p3,['total'])]:
 for t in teams:
  insert_record('map_session_player_stats',dict(map_session_id=m,game_session_id=s,player_id=p,team=t))
  insert_record('game_session_player_stats',dict(game_session_id=s,player_id=p,team=t,ranking_position=1 if t=='total' else None,ranking_points=5 if t=='total' else None))
for t in ['allies','axis']:
 insert_record('map_session_team_stats',dict(map_session_id=m,game_session_id=s,team=t))
 insert_record('game_session_team_stats',dict(game_session_id=s,team=t))
check('all six exact key sets, spectators and side switches',f"SELECT count(*) FROM dea_daily_snapshot_coverage(ARRAY['{s}'::uuid])",0)
for t in keys:
 check(t+' detects one missing row despite remaining rows',f"BEGIN; DELETE FROM {t} WHERE id=(SELECT id FROM {t} LIMIT 1); SELECT count(*)>0 FROM dea_daily_snapshot_coverage(ARRAY['{s}'::uuid]) WHERE dataset='{t}' AND issue='missing'; ROLLBACK",'t')
# append source facts while open, then close night. No historical captures.
sql(f"UPDATE game_sessions SET snapshot_source_revision=source_revision WHERE id='{s}'; INSERT INTO daily_humiliation_manifests(game_session_id,source_revision,stats_version,generated_by) SELECT id,source_revision,'DEA-STATS-1.0','{a}' FROM game_sessions WHERE id='{s}'; INSERT INTO daily_humiliation_pairs VALUES('{s}','{p1}','{p2}',1); INSERT INTO game_session_recaps(game_session_id,stats_version) VALUES('{s}','DEA-STATS-1.0');")
for t in source_tables+['players','maps','map_images','player_avatars','military_avatars','weapons']:
 # All tables have a row for tested source changes; empty editorial tables get one.
 if t in ['map_images','player_avatars','military_avatars','weapons']:sql(f'INSERT INTO {t} DEFAULT VALUES')
 fp=sql(f"SELECT dea_month_fingerprint('{month}')")
 if t=='daily_humiliation_pairs': update='quantity=quantity+1'
 elif t=='daily_humiliation_manifests':update='created_at=created_at+interval \'1 second\''
 elif t=='game_session_closures':
  # closure fingerprint checked after legitimate closing below
  continue
 elif t=='game_sessions':update='source_revision=source_revision+1'
 else:update='id=id' # inject relevant column in temporary schema to demonstrate full-row hashing
 if update=='id=id':
  sql(f'ALTER TABLE {t} ADD COLUMN test_marker text'); update="test_marker='changed'"
 check('fingerprint includes '+t,f"BEGIN; UPDATE {t} SET {update}; SELECT dea_month_fingerprint('{month}')<>'{fp}'; ROLLBACK",'t')
sql(f"UPDATE game_sessions SET snapshot_source_revision=source_revision WHERE id='{s}'; UPDATE daily_humiliation_manifests SET source_revision=(SELECT source_revision FROM game_sessions WHERE id='{s}'); INSERT INTO game_session_closures(game_session_id,status,closed_by,stats_version) VALUES('{s}','closed','{a}','DEA-STATS-1.0');")
fp=sql(f"SELECT dea_month_fingerprint('{month}')")
check('fingerprint includes daily closure transition',f"BEGIN; UPDATE game_session_closures SET status='reopened',reopened_by='{a}',reopen_reason='isolated test'; SELECT dea_month_fingerprint('{month}')<>'{fp}'; ROLLBACK",'t')
for t in ['daily_humiliation_manifests','daily_humiliation_pairs']:
 for op,q in [('INSERT',f"INSERT INTO {t} OVERRIDING SYSTEM VALUE SELECT * FROM {t}"),('UPDATE',f"UPDATE {t} SET game_session_id=game_session_id"),('DELETE',f'DELETE FROM {t}')]:check('closed night facts '+t+' '+op,q,fail='Fatos de noite fechada')
header,rows=full_payload()
def publish(fingerprint,actor=a):return v5_publish(month,"'"+actor+"'",fingerprint,header,rows)
check('non-admin publisher rejected',publish(fp,uid(99)),fail='Administrador obrigatório')
check('null actor publisher rejected',publish(fp).replace("'"+a+"'",'NULL'),fail='Administrador obrigatório')
check('anon publisher has no execute',"SET ROLE anon; "+publish(fp),fail='permission denied')
check('authenticated publisher has no execute',"SET ROLE authenticated; "+publish(fp),fail='permission denied')
check('stale preview rejected',publish('outdated'),fail='Prévia desatualizada')
check('rejected publication rolls back completely',"SELECT count(*) FROM monthly_snapshots",0)
# bad payload should fail after inserting header, demonstrating atomic rollback
bad=rows['monthly_snapshot_players']; rows['monthly_snapshot_players']=bad[:1]
check('late payload failure rolls back publication',publish(fp),fail='Totais mensais divergentes')
rows['monthly_snapshot_players']=bad
check('late failure left no control, version or audit',"SELECT (SELECT count(*) FROM monthly_closures)+(SELECT count(*) FROM monthly_snapshots)+(SELECT count(*) FROM monthly_closure_history)",0)
check('direct service-role status insert rejected',f"SET ROLE service_role; INSERT INTO monthly_closures(period_month,status) VALUES('{month}','closed')",fail='Transição mensal apenas')
sid=sql('SET ROLE service_role; '+publish(fp)).splitlines()[-1]
check('legitimate publish v1',"SELECT status||':'||current_version FROM monthly_closures",'closed:1')
check('legitimate authors and refs',f"SELECT c.current_snapshot_id=h.id AND c.closed_by=h.approved_by AND h.approved_by='{a}' AND c.closed_at=h.approved_at FROM monthly_closures c JOIN monthly_snapshots h ON h.id=c.current_snapshot_id",'t')
# Every source write blocked even with the individual closure forced reopened by superuser in isolated fixture only.
sql("ALTER TABLE game_session_closures DISABLE TRIGGER USER; UPDATE game_session_closures SET status='reopened'; ALTER TABLE game_session_closures ENABLE TRIGGER USER;")
for t in source_tables[:-2]:
 for op,q in [('INSERT',f'INSERT INTO {t} OVERRIDING SYSTEM VALUE SELECT * FROM {t}'),('UPDATE',f'UPDATE {t} SET '+('game_date=game_date' if t=='game_sessions' else 'round_id=round_id' if t=='round_events' else 'id=id')),('DELETE',f'DELETE FROM {t}')]:
  check('closed month + reopened night '+t+' '+op,q,fail='Mês fechado')
for field,val in [('status',"'reopened'"),('current_version','50'),('current_snapshot_id','NULL'),('closed_by',"'"+uid(99)+"'"),('closed_at','now()'),('reopened_by',"'"+a+"'")]:
 check('direct service-role control '+field,'SET ROLE service_role; UPDATE monthly_closures SET '+field+'='+val,fail='Transição mensal apenas')
check('snapshot header append outside flow rejected',"SET ROLE service_role; INSERT INTO monthly_snapshots SELECT * FROM monthly_snapshots",fail='Escrita mensal apenas')
check('published rows immutable',"UPDATE monthly_snapshot_players SET name='changed'",fail='imutáveis')
check('monthly history immutable',"DELETE FROM monthly_closure_history",fail='imutáveis')
check('blank reopening reason',f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{a}',' ')",fail='Justificativa obrigatória')
check('non-admin reopening',f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{uid(99)}','test')",fail='Administrador obrigatório')
sql(f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{a}','isolated reopen')")
check('reopening preserves version and snapshot',f"SELECT status='reopened' AND current_version=1 AND current_snapshot_id='{sid}' AND reopened_by='{a}' FROM monthly_closures",'t')
for t in ['daily_humiliation_manifests','daily_humiliation_pairs']:
 for op,q in [('INSERT',f'INSERT INTO {t} OVERRIDING SYSTEM VALUE SELECT * FROM {t}'),('UPDATE',f'UPDATE {t} SET game_session_id=game_session_id'),('DELETE',f'DELETE FROM {t}')]:check('published facts after reopening '+t+' '+op,q,fail='utilizados por versão mensal')
check('repeated reopen rejected',f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{a}','test')",fail='Mês não está fechado')
# Concurrency: both contenders use the same advisory transaction lock. First transaction publishes,
# second tries INSERT and must block until commit then reject. Restore legitimate daily close first.
sql(f"UPDATE game_session_closures SET status='closed',closed_by='{a}',stats_version='DEA-STATS-1.0'")
fp=sql(f"SELECT dea_month_fingerprint('{month}')")
lock=sql(f"SELECT hashtextextended('dea-month:2026-08',0)")
publisher=subprocess.Popen(BASE+['-c',f"BEGIN; SELECT pg_advisory_xact_lock({lock}); "+publish(fp)+"; SELECT pg_sleep(1.5); COMMIT"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
time.sleep(.4)
t0=time.monotonic(); result=subprocess.run(BASE+['-c',f'INSERT INTO daily_humiliation_pairs SELECT * FROM daily_humiliation_pairs'],text=True,capture_output=True);elapsed=time.monotonic()-t0
out,err=publisher.communicate(); assert publisher.returncode==0,err
assert result.returncode!=0 and 'Mês fechado' in result.stderr and elapsed>.7,(elapsed,result.stderr)
passed.append('concurrent insert waits for publication then rejects');print('PASS',passed[-1],round(elapsed,2),'seconds')
check('republish v2 preserves old version',"SELECT (SELECT current_version FROM monthly_closures)||':'||(SELECT count(*) FROM monthly_snapshots)",'2:2')
check('anonymous status excludes private authors',"SET ROLE anon; SELECT closed_by FROM monthly_closures",fail='permission denied')
check('anonymous public status available',"SET ROLE anon; SELECT status FROM monthly_public_status",'closed')
Path('/tmp/v5/reg_results.json').write_text(json.dumps(passed,indent=2))
print('TOTAL',len(passed),'isolated checks passed')
