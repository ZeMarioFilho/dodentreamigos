"""v5 targeted checks + adapted v4 checks (isolated PostgreSQL only, never production)."""
import subprocess,json,copy,os
BASE=['psql','-h',os.environ.get('PGSOCK','/tmp/v4'),'-p',os.environ.get('PGPORT_V4','55440'),'-U','lovable','-d',os.environ.get('PGDB','dea_v5'),'-v','ON_ERROR_STOP=1','-Atq']
passed=[]
def sql(q,fail=None):
 p=subprocess.run(BASE+['-c',q],text=True,capture_output=True)
 if fail: assert p.returncode!=0 and fail in p.stderr,(q[:200],p.stdout,p.stderr)
 else: assert p.returncode==0,(q[:200],p.stderr)
 return p.stdout.strip()
def check(name,q,expected=None,fail=None):
 out=sql(q,fail)
 if expected is not None: assert out.splitlines()[-1]==str(expected),(name,out,expected)
 passed.append(name);print('PASS',name)
def uid(n): return f'00000000-0000-0000-0000-{n:012d}'
def lit(v): return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
A,NA=uid(1),uid(2); P1,P2,P3=uid(11),uid(12),uid(13); M1,M2=uid(21),uid(22)
SA,SB=uid(31),uid(32); MSA,MSB=uid(41),uid(42); R1,R2,R3=uid(51),uid(52),uid(53)
month='2026-09-01'
sql(f"INSERT INTO user_roles VALUES('{A}','admin'),('{NA}','user'); INSERT INTO players(id) VALUES('{P1}'),('{P2}'),('{P3}'); INSERT INTO maps(id) VALUES('{M1}'),('{M2}');"
    f"INSERT INTO game_sessions(id,game_date) VALUES('{SA}','2026-09-05'),('{SB}','2026-09-12');"
    f"INSERT INTO map_sessions(id,game_session_id,map_id) VALUES('{MSA}','{SA}','{M1}'),('{MSB}','{SB}','{M2}');"
    f"INSERT INTO rounds(id,map_session_id,winner_team) VALUES('{R1}','{MSA}','allies'),('{R2}','{MSA}','axis'),('{R3}','{MSB}','allies');")
def insert_record(table,values):
 cols=json.loads(sql("SELECT json_agg(json_build_object('name',column_name,'type',data_type,'nullable',is_nullable,'default',column_default)) FROM information_schema.columns WHERE table_schema='public' AND table_name='"+table+"'"))
 row=dict(values)
 for c in cols:
  n=c['name']
  if n not in row and c['nullable']=='NO' and c['default'] is None:
   row[n]=0 if c['type'] in ('integer','numeric','bigint') else 'DEA-STATS-1.0' if n=='stats_version' else 'draw' if n=='result' else 'test'
 if 'stats_version' in [c['name'] for c in cols] and 'stats_version' not in row: row['stats_version']='DEA-STATS-1.0'
 names=','.join(row); vals=','.join('NULL' if v is None else "'"+str(v)+"'" for v in row.values())
 sql(f'INSERT INTO {table}({names}) VALUES({vals})')
# night -> (map session, map, rounds, {player:(team,stats)})
NIGHTS={SA:(MSA,M1,[R1,R2],{P1:('allies',dict(kills=10,deaths=4,team_kills=1,captures=3,capblocks=1,conquests=1,victory=1,victory_bonus=0,rounds_played=2,maps_played=1,score=30,ranking_points=5)),
                         P2:('axis',dict(kills=6,deaths=9,team_kills=0,captures=1,capblocks=2,conquests=0,victory=1,victory_bonus=1,rounds_played=2,maps_played=1,score=20,ranking_points=4))}),
        SB:(MSB,M2,[R3],{P1:('allies',dict(kills=7,deaths=2,team_kills=0,captures=2,capblocks=0,conquests=2,victory=1,victory_bonus=0,rounds_played=1,maps_played=1,score=25,ranking_points=5)),
                         P3:('axis',dict(kills=2,deaths=7,team_kills=2,captures=0,capblocks=1,conquests=1,victory=0,victory_bonus=0,rounds_played=1,maps_played=1,score=8,ranking_points=4))})}
for s,(ms,mp,rounds,pl) in NIGHTS.items():
 for r in rounds:
  for p,(team,_) in pl.items():
   sql(f"INSERT INTO round_player_participation(round_id,player_id,team,team_at_end,participated) VALUES('{r}','{p}','{team}','{team}',true)")
   insert_record('round_player_stats',dict(round_id=r,map_session_id=ms,game_session_id=s,player_id=p,team_at_end=team))
  for t in ['allies','axis']: insert_record('round_team_stats',dict(round_id=r,map_session_id=ms,game_session_id=s,team=t))
 for p,(team,st) in pl.items():
  mstats={k:v for k,v in st.items() if k not in ('maps_played','ranking_points')}
  for t in ['total',team]:
   insert_record('map_session_player_stats',dict(map_session_id=ms,game_session_id=s,player_id=p,team=t,**mstats))
   insert_record('game_session_player_stats',dict(game_session_id=s,player_id=p,team=t,**st,**({'ranking_position':1} if t=='total' else {})))
 for t in ['allies','axis']:
  ts={k:sum(st[k] for _,(tm,st) in pl.items() if tm==t) for k in ['kills','deaths','team_kills','captures','capblocks','conquests']}
  ts.update(rounds=len(rounds),rounds_won=sum(1 for _ in rounds)//2,rounds_lost=0,rounds_draw=0)
  insert_record('map_session_team_stats',dict(map_session_id=ms,game_session_id=s,team=t,**ts))
  insert_record('game_session_team_stats',dict(game_session_id=s,team=t,**ts))
 sql(f"UPDATE game_sessions SET snapshot_source_revision=source_revision WHERE id='{s}'; INSERT INTO daily_humiliation_manifests(game_session_id,source_revision,stats_version,generated_by) SELECT id,source_revision,'DEA-STATS-1.0','{A}' FROM game_sessions WHERE id='{s}'")
sql(f"INSERT INTO daily_humiliation_pairs VALUES('{SA}','{P1}','{P2}',2),('{SB}','{P3}','{P1}',1)")
for s in NIGHTS: sql(f"INSERT INTO game_session_recaps(game_session_id,stats_version) VALUES('{s}','DEA-STATS-1.0')"); sql(f"INSERT INTO game_session_closures(game_session_id,status,closed_by,stats_version) VALUES('{s}','closed','{A}','DEA-STATS-1.0')")
check('fixture: daily coverage complete',f"SELECT count(*) FROM dea_daily_snapshot_coverage(ARRAY['{SA}'::uuid,'{SB}'::uuid])",0)
# ---- Server-side payload (what the trusted assembler produces from closed nights) ----
def rev(s): return int(sql(f"SELECT source_revision FROM game_sessions WHERE id='{s}'"))
num=json.loads(sql("SELECT json_agg(column_name) FROM information_schema.columns WHERE table_name='monthly_snapshot_players' AND data_type='numeric'"))
agg={}
for s,(_,_,_,pl) in NIGHTS.items():
 for p,(_,st) in pl.items():
  a=agg.setdefault(p,{c:0 for c in num}); a['nights']+=1
  for k,v in st.items(): a[k]+=v
names={P1:'Alfa',P2:'Bravo',P3:'Charlie'}
players=[dict(**v,player_id=p,position=i,nickname=names[p],name=names[p]) for i,(p,v) in enumerate(sorted(agg.items()),1)]
teams=[]
for i,t in enumerate(['allies','axis'],1):
 r=json.loads(sql(f"SELECT json_build_object('rounds',sum(rounds),'rounds_won',sum(rounds_won),'rounds_lost',sum(rounds_lost),'rounds_draw',sum(rounds_draw),'kills',sum(kills),'deaths',sum(deaths),'team_kills',sum(team_kills),'captures',sum(captures),'capblocks',sum(capblocks),'conquests',sum(conquests)) FROM game_session_team_stats WHERE team='{t}'"))
 teams.append(dict(team=t,position=i,**r))
mapfields=['rounds_played','victory','victory_bonus','captures','capblocks','kills','deaths','team_kills']
rows={'monthly_snapshot_sessions':[dict(game_session_id=SA,game_date='2026-09-05',source_revision=rev(SA),position=1),dict(game_session_id=SB,game_date='2026-09-12',source_revision=rev(SB),position=2)],
 'monthly_snapshot_players':players,'monthly_snapshot_teams':teams,
 'monthly_snapshot_maps':[dict(map_id=M1,position=1,name='Mapa 1',code='m1',sessions=1,rounds=2,allies_wins=1,axis_wins=1,draws=0),dict(map_id=M2,position=2,name='Mapa 2',code='m2',sessions=1,rounds=1,allies_wins=1,axis_wins=0,draws=0)],
 'monthly_snapshot_map_sessions':[dict(map_id=M1,map_session_id=MSA,position=1),dict(map_id=M2,map_session_id=MSB,position=2)],
 'monthly_snapshot_map_players':[dict(map_id=mp,player_id=p,position=i,name=names[p],kd=0,**{f:st[f] for f in mapfields}) for s,(_,mp,_,pl) in NIGHTS.items() for i,(p,(_,st)) in enumerate(pl.items(),1)],
 'monthly_snapshot_evolution':[dict(position=i,label=l,player_id=p,player_name=names[p],points=v) for i,l,pts in [(1,'05/09',{P1:5,P2:4,P3:0}),(2,'12/09',{P1:10,P2:4,P3:4})] for p,v in pts.items()],
 'monthly_snapshot_trend':[dict(position=1,period_key='2026-09-05',label='05',sessions=1,rounds=2,kills=16,captures=4),dict(position=2,period_key='2026-09-12',label='12',sessions=1,rounds=1,kills=9,captures=2)],
 'monthly_snapshot_humiliations':[dict(victim_player_id=P2,attacker_player_id=P1,victim_name='Bravo',attacker_name='Alfa',quantity=2),dict(victim_player_id=P1,attacker_player_id=P3,victim_name='Alfa',attacker_name='Charlie',quantity=1)],
 'monthly_snapshot_conquerors':[dict(position=1,player_id=P1,nickname='Alfa',quantity=3),dict(position=2,player_id=P3,nickname='Charlie',quantity=1)]}
tot=lambda k:sum(p[k] for p in players)
header=dict(period_label='SETEMBRO 2026',total_nights=2,total_maps=2,total_rounds=3,total_players=3,total_kills=tot('kills'),total_team_kills=tot('team_kills'),total_captures=tot('captures'),total_capblocks=tot('capblocks'),total_conquests=tot('conquests'))
def H(h,r): return f"dea_month_payload_hash({lit(h)},{lit(r)})"
def approve(h=header,r=rows,actor=A,seen=None,fp=None,m=None):
 act='NULL' if actor is None else f"'{actor}'"
 fpx=f"'{fp}'" if fp else f"dea_month_fingerprint('{m or month}')"
 return f"dea_approve_month_preview('{m or month}',{act},{fpx},{seen or H(h,r)},{lit(h)},{lit(r)})"
def publish(h=header,r=rows,actor=A,role='service_role',approval=None,ah=None,ar=None):
 """Server flow in one transaction: approve the server-built preview, then publish the rebuilt payload."""
 act='NULL' if actor is None else f"'{actor}'"
 ap=approval or f"(SELECT {approve(ah or h,ar or r,actor)})"
 return f"SET ROLE {role}; SELECT dea_publish_month('{month}',{act},{ap},{lit(h)},{lit(r)})"
def none_published(): check('  ...and nothing was written',"SELECT (SELECT count(*) FROM monthly_snapshots)+(SELECT count(*) FROM monthly_closure_history)+(SELECT count(*) FROM monthly_closures WHERE status='closed')+(SELECT count(*) FROM monthly_preview_approvals WHERE consumed_at IS NOT NULL)",0)
