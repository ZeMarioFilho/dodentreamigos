"""v6 order checks + v5 targeted checks + adapted v4 checks (isolated PostgreSQL only, never production)."""
import subprocess,json,copy,os
BASE=['psql','-h',os.environ.get('PGSOCK','/tmp/v4'),'-p',os.environ.get('PGPORT_V4','55440'),'-U','lovable','-d',os.environ.get('PGDB','dea_v6'),'-v','ON_ERROR_STOP=1','-Atq']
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
import time
SC=uid(33); A2=uid(3)
sql(f"INSERT INTO user_roles VALUES('{A2}','admin')")
def tx_fail(name,body,fail):
 check(name,f"BEGIN; {body}; COMMIT",fail=fail)
# ---- 1. stats_version IS DISTINCT FROM (v4, adapted) ----
for t in ['round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats','game_session_player_stats','game_session_team_stats']:
 check(f'NULL stats_version rejected in {t}',f"BEGIN; ALTER TABLE {t} DISABLE TRIGGER USER; ALTER TABLE {t} ALTER COLUMN stats_version DROP NOT NULL; UPDATE {t} SET stats_version=NULL WHERE id=(SELECT id FROM {t} WHERE game_session_id='{SB}' LIMIT 1); ALTER TABLE {t} ENABLE TRIGGER USER; {publish()}; COMMIT",fail='Versão estatística incompatível')
check('NULL stats_version rejected in daily closure',f"BEGIN; ALTER TABLE game_session_closures DISABLE TRIGGER USER; UPDATE game_session_closures SET stats_version=NULL WHERE game_session_id='{SB}'; ALTER TABLE game_session_closures ENABLE TRIGGER USER; {publish()}; COMMIT",fail='Noite pendente')
check('NULL stats_version rejected in daily facts manifest',f"BEGIN; ALTER TABLE daily_humiliation_manifests DISABLE TRIGGER USER; ALTER TABLE daily_humiliation_manifests ALTER COLUMN stats_version DROP NOT NULL; UPDATE daily_humiliation_manifests SET stats_version=NULL WHERE game_session_id='{SB}'; ALTER TABLE daily_humiliation_manifests ENABLE TRIGGER USER; {publish()}; COMMIT",fail='Fatos diários ausentes')
none_published()
# ---- NEW 1. night revision IS DISTINCT FROM ----
for col in ['snapshot_source_revision','source_revision']:
 check(f'NEW: NULL {col} rejected',f"BEGIN; ALTER TABLE game_sessions DISABLE TRIGGER USER; ALTER TABLE game_sessions ALTER COLUMN {col} DROP NOT NULL; UPDATE game_sessions SET {col}=NULL WHERE id='{SB}'; ALTER TABLE game_sessions ENABLE TRIGGER USER; {publish()}; COMMIT",fail='Estatísticas desatualizadas')
 none_published()
# ---- 2. approved preview contract ----
approved=sql(f"SELECT dea_month_payload_hash({lit(header)},{lit(rows)})").splitlines()[-1]
check('hash is deterministic regardless of key order',f"SELECT dea_month_payload_hash({lit(dict(reversed(list(header.items()))))},{lit(rows)})='{approved}'",'t')
changed=copy.deepcopy(rows); changed['monthly_snapshot_players'][0]['kills']+=1
check('rebuilt payload differs from approved preview',publish(r=changed,ar=rows),fail='Resultado diverge da prévia aprovada')
check('approval with missing seen hash rejected',f"SET ROLE service_role; SELECT {approve(seen='NULL')}",fail='Prévia exibida difere')
check('NEW: arbitrary browser hash cannot approve',f"SET ROLE service_role; SELECT {approve(seen=chr(39)+'0'*64+chr(39))}",fail='Prévia exibida difere')
check('NEW: browser-supplied hash of other content cannot approve',f"SET ROLE service_role; SELECT {approve(seen=H(header,changed))}",fail='Prévia exibida difere')
check('NEW: publication has no hash or fingerprint parameter',"SELECT pg_get_function_identity_arguments('dea_publish_month'::regproc)",'p_month date, p_actor uuid, p_approval uuid, p_header jsonb, p_rows jsonb')
check('NEW: unknown approval id rejected',publish(approval=f"'{uid(98)}'"),fail='Aprovação de prévia inexistente')
check('NEW: approval of another month rejected',f"SET ROLE service_role; SELECT dea_publish_month('{month}','{A}',(SELECT {approve(m='2026-10-01')}),{lit(header)},{lit(rows)})",fail='Aprovação de prévia inexistente para este mês')
check('NEW: approval of another admin rejected',publish(approval=f"(SELECT {approve(actor=A2)})"),fail='Aprovação pertence a outro administrador')
def with_saved(pre,mid,post_fail,name):
 check(name,f"BEGIN; CREATE TEMP TABLE ap AS SELECT {pre} id; GRANT SELECT ON ap TO service_role; {mid}; SET ROLE service_role; SELECT dea_publish_month('{month}','{A}',(SELECT id FROM ap),{lit(header)},{lit(rows)}); COMMIT",fail=post_fail)
with_saved(approve(),"ALTER TABLE monthly_preview_approvals DISABLE TRIGGER USER; UPDATE monthly_preview_approvals SET approved_at=now()-interval '2 hours',expires_at=now()-interval '1 hour'; ALTER TABLE monthly_preview_approvals ENABLE TRIGGER USER",'Aprovação expirada','NEW: expired approval rejected')
with_saved(approve(),f"SELECT {approve()}",'Aprovação já utilizada ou substituída','NEW: superseded approval rejected')
with_saved(approve(),f"ALTER TABLE players ADD COLUMN probe text; UPDATE players SET probe='x'",'Prévia desatualizada','NEW: source change after approval rejected')
check('stale fingerprint at approval rejected',f"SET ROLE service_role; SELECT {approve(fp='outdated')}",fail='Prévia desatualizada')
check('NEW: service_role cannot write approvals directly',f"SET ROLE service_role; INSERT INTO monthly_preview_approvals(period_month,approved_by,source_fingerprint,payload_hash,expires_at) VALUES('{month}','{A}','x','{approved}',now()+interval '1 hour')",fail='permission denied')
check('NEW: even table owner cannot forge an approval',f"INSERT INTO monthly_preview_approvals(period_month,approved_by,source_fingerprint,payload_hash,expires_at) VALUES('{month}','{A}','x','{approved}',now()+interval '1 hour')",fail='Aprovação mensal apenas')
check('header extra field (e.g. approved_by) rejected',publish(h=dict(header,approved_by=A)),fail='Cabeçalho mensal com campos inválidos')
check('extra result set rejected',publish(r=dict(rows,monthly_snapshot_extra=[])),fail='Conjuntos mensais inválidos')
check('missing result set rejected',publish(r={k:v for k,v in rows.items() if k!='monthly_snapshot_trend'}),fail='Conjuntos mensais inválidos')
check('NEW: rejected attempts left no approval behind',"SELECT count(*) FROM monthly_preview_approvals",0)
none_published()

# ---- v6. Official night order: game_date ASC, game_session_id ASC, validated per session ----
def sess_rows(pos):
 base={x['game_session_id']:x for x in rows['monthly_snapshot_sessions']}
 return [dict(base[s],position=p) for s,p in pos.items()]
def tamper_sessions(label,fn,expect):
 h,r=copy.deepcopy(header),copy.deepcopy(rows); fn(h,r)
 check('v6 D/E: '+label,publish(h=h,r=r),fail=expect); none_published()
def swap(h,r):
 a,b=r['monthly_snapshot_sessions'][0],r['monthly_snapshot_sessions'][1]; a['position'],b['position']=b['position'],a['position']
tamper_sessions('two nights swap positions; IDs, dates, revisions, counts and totals unchanged -> publication rejected',swap,'noites: ordem')
check('v6 D: swapped payload keeps identical totals/IDs/dates/revisions (only positions differ)',
 "SELECT "+("'t'" if sorted((x['game_session_id'],x['game_date'],x['source_revision']) for x in rows['monthly_snapshot_sessions'])==sorted((x['game_session_id'],x['game_date'],x['source_revision']) for x in (lambda r:(swap(None,r),r)[1])(copy.deepcopy(rows))['monthly_snapshot_sessions']) else "'f'"),'t')
check('v6 D: no snapshot and month not closed after rejection',"SELECT (SELECT count(*) FROM monthly_snapshots)||':'||coalesce((SELECT status FROM monthly_closures WHERE period_month='"+month+"'),'none')",'0:none')
tamper_sessions('duplicated position',lambda h,r:r['monthly_snapshot_sessions'][1].update(position=1),'noites')
tamper_sessions('missing position (1,3)',lambda h,r:r['monthly_snapshot_sessions'][1].update(position=3),'noites: ordem')
tamper_sessions('position outside sequence (0)',lambda h,r:r['monthly_snapshot_sessions'][0].update(position=0),'noites: ordem')
tamper_sessions('session bound to another night date',lambda h,r:r['monthly_snapshot_sessions'][0].update(game_date='2026-09-12'),'noites')
# Direct relational checks of dea_monthly_payload_divergences with 3+ artificial nights (rolled back, nothing persists).
X1,X2,X3,X4=uid(901),uid(902),uid(903),uid(904)
def order_issue(sessions):
 ins=','.join(f"('{snap}','{s}','{d}',(SELECT source_revision FROM game_sessions WHERE id='{s}'),{p})" for s,d,p in sessions)
 arr=','.join(f"'{s}'::uuid" for s,_,_ in sessions)
 q=(f"BEGIN; ALTER TABLE game_sessions DROP CONSTRAINT game_sessions_game_date_key; INSERT INTO game_sessions(id,game_date) VALUES('{X1}','2026-11-03'),('{X2}','2026-11-10'),('{X3}','2026-11-17'),('{X4}','2026-11-10');"
    f"ALTER TABLE monthly_snapshots DISABLE TRIGGER USER; ALTER TABLE monthly_snapshot_sessions DISABLE TRIGGER USER;"
    f"INSERT INTO monthly_snapshots(id,period_month,version,stats_version,period_label,source_fingerprint,payload_hash,approval_id,generated_by,approved_by,total_nights,total_maps,total_rounds,total_players,total_kills,total_team_kills,total_captures,total_capblocks,total_conquests) VALUES('{snap}','2026-11-01',1,'DEA-STATS-1.0','t','t','t','{uid(999)}','{A}','{A}',{len(sessions)},0,0,0,0,0,0,0,0);"
    f"INSERT INTO monthly_snapshot_sessions(snapshot_id,game_session_id,game_date,source_revision,position) VALUES{ins};"
    f"SELECT (count(*) FILTER (WHERE c LIKE 'noites:%')>0)::int FROM dea_monthly_payload_divergences('{snap}',ARRAY[{arr}]) c; ROLLBACK")
 return sql(q).splitlines()[-1]
snap=uid(998)
def order_check(name,sessions,expect):
 out=order_issue(sessions); assert out==str(expect),(name,out); passed.append(name); print('PASS',name,'-> night divergences:',out)
order_check('v6 A: distinct dates in official order accepted',[(X1,'2026-11-03',1),(X2,'2026-11-10',2),(X3,'2026-11-17',3)],0)
lo,hi=sorted([X2,X4])
order_check('v6 B: same date tie-broken by game_session_id accepted',[(X1,'2026-11-03',1),(lo,'2026-11-10',2),(hi,'2026-11-10',3),(X3,'2026-11-17',4)],0)
order_check('v6 B: same date with inverted id tie-break rejected',[(X1,'2026-11-03',1),(hi,'2026-11-10',2),(lo,'2026-11-10',3),(X3,'2026-11-17',4)],1)
order_check('v6 C: three nights, two positions swapped rejected',[(X1,'2026-11-03',1),(X2,'2026-11-10',3),(X3,'2026-11-17',2)],1)
order_check('v6 C: first and last swapped rejected',[(X1,'2026-11-03',3),(X2,'2026-11-10',2),(X3,'2026-11-17',1)],1)
order_check('v6 E: missing position rejected',[(X1,'2026-11-03',1),(X2,'2026-11-10',2),(X3,'2026-11-17',4)],1)
order_check('v6 E: out-of-sequence position rejected',[(X1,'2026-11-03',0),(X2,'2026-11-10',1),(X3,'2026-11-17',2)],1)
order_check('v6 E: session with wrong date rejected',[(X1,'2026-11-03',1),(X2,'2026-11-17',2),(X3,'2026-11-17',3)],1)
tx_fail('v6 E: duplicated position blocked by structure',f"INSERT INTO game_sessions(id,game_date) VALUES('{X1}','2026-11-03'),('{X2}','2026-11-10'); ALTER TABLE monthly_snapshots DISABLE TRIGGER USER; ALTER TABLE monthly_snapshot_sessions DISABLE TRIGGER USER; INSERT INTO monthly_snapshots(id,period_month,version,stats_version,period_label,source_fingerprint,payload_hash,approval_id,generated_by,approved_by,total_nights,total_maps,total_rounds,total_players,total_kills,total_team_kills,total_captures,total_capblocks,total_conquests) VALUES('{snap}','2026-11-01',1,'DEA-STATS-1.0','t','t','t','{uid(999)}','{A}','{A}',2,0,0,0,0,0,0,0,0); INSERT INTO monthly_snapshot_sessions VALUES('{snap}','{X1}','2026-11-03',1,1),('{snap}','{X2}','2026-11-10',1,1); SELECT CASE WHEN count(*) FILTER (WHERE c LIKE 'noites:%')>0 THEN 1/0 END FROM dea_monthly_payload_divergences('{snap}',ARRAY['{X1}'::uuid,'{X2}'::uuid]) c",'division by zero')
check('v6: artificial November nights rolled back',f"SELECT count(*) FROM game_sessions WHERE id IN ('{X1}','{X2}','{X3}','{X4}')",0)
# ---- 3. Reconciliation (tampered payload approved by a compromised builder still cannot publish) ----
def tamper(label,fn,expect):
 h,r=copy.deepcopy(header),copy.deepcopy(rows); fn(h,r)
 check('divergence detected: '+label,publish(h=h,r=r),fail=expect)
def setp(i,k,d):
 def f(h,r): r['monthly_snapshot_players'][i][k]+=d
 return f
for k in ['kills','deaths','team_kills','captures','capblocks','conquests','victory','victory_bonus','rounds_played','maps_played','ranking_points','score','nights']:
 tamper('player '+k,setp(0,k,1),'jogadores: conjunto ou totais')
tamper('player missing (header adjusted)',lambda h,r:(r['monthly_snapshot_players'].pop(),h.update(total_players=2)),'jogadores: conjunto ou totais')
tamper('foreign player injected',lambda h,r:(r['monthly_snapshot_players'].append(dict(r['monthly_snapshot_players'][0],player_id=uid(99),position=4)),h.update(total_players=4)),'jogadores: conjunto ou totais')
tamper('team kills',lambda h,r:r['monthly_snapshot_teams'][0].update(kills=999),'exércitos: totais')
tamper('map session attached to wrong map',lambda h,r:r['monthly_snapshot_map_sessions'][1].update(map_id=M1),'mapas: ocorrências por noite')
tamper('map session missing',lambda h,r:r['monthly_snapshot_map_sessions'].pop(),'mapas: ocorrências por noite')
tamper('map from another month',lambda h,r:r['monthly_snapshot_map_sessions'].append(dict(map_id=M2,map_session_id=uid(77),position=3)),'mapas: ocorrências por noite')
tamper('map occurrences count',lambda h,r:r['monthly_snapshot_maps'][0].update(sessions=5),'mapas: conjunto ou ocorrências')
tamper('map missing',lambda h,r:r['monthly_snapshot_maps'].pop(),'mapas: conjunto ou ocorrências')
tamper('map detail kills',lambda h,r:r['monthly_snapshot_map_players'][0].update(kills=50),'detalhe por mapa: jogadores ou totais')
tamper('map detail player on wrong map',lambda h,r:r['monthly_snapshot_map_players'][1].update(map_id=M2),'detalhe por mapa: jogadores ou totais')
tamper('map detail player missing',lambda h,r:r['monthly_snapshot_map_players'].pop(),'detalhe por mapa: jogadores ou totais')
tamper('night date',lambda h,r:r['monthly_snapshot_sessions'][0].update(game_date='2026-09-06'),'noites: data ou revisão')
tamper('night revision',lambda h,r:r['monthly_snapshot_sessions'][0].update(source_revision=12345),'noites: data ou revisão')
tamper('night order',lambda h,r:r['monthly_snapshot_sessions'][0].update(position=7),'noites: ordem')
for k,lab in [('total_maps','mapas'),('total_rounds','partidas'),('total_kills','matou'),('total_team_kills','matou amigo'),('total_captures','capturas'),('total_capblocks','bloqueios'),('total_conquests','conquistas')]:
 tamper('header '+k,lambda h,r,k=k:h.update({k:h[k]+1}),'cabeçalho: '+lab)
tamper('header label',lambda h,r:h.update(period_label='OUTUBRO 2026'),'cabeçalho: rótulo')
tamper('NEW: header total_players NULL',lambda h,r:h.update(total_players=None),'violates not-null constraint')
tamper('conquerors total',lambda h,r:r['monthly_snapshot_conquerors'][0].update(quantity=9),'conquistadores: jogador ou quantidade')
tamper('humiliations total',lambda h,r:r['monthly_snapshot_humiliations'][0].update(quantity=9),'humilhações: pares')
tamper('trend kills',lambda h,r:r['monthly_snapshot_trend'][0].update(kills=1),'tendência: noites e indicadores')
tamper('evolution unknown player',lambda h,r:r['monthly_snapshot_evolution'].append(dict(position=3,label='12/09',player_id=uid(99),player_name='Intruso',points=1)),'evolução: jogadores, posições ou pontos')
# NEW record-level changes that keep every general total equal
HU,CQ,TR,EV='monthly_snapshot_humiliations','monthly_snapshot_conquerors','monthly_snapshot_trend','monthly_snapshot_evolution'
def upd(t,i,**kw): return lambda h,r:r[t][i].update(**kw)
def both(*fs): return lambda h,r:[f(h,r) for f in fs]
tamper('NEW humiliations: attacker/victim inverted (same total)',upd(HU,0,victim_player_id=P1,attacker_player_id=P2,victim_name='Alfa',attacker_name='Bravo'),'humilhações: pares')
tamper('NEW humiliations: quantity moved between pairs (same total)',both(upd(HU,0,quantity=1),upd(HU,1,quantity=2)),'humilhações: pares')
tamper('NEW humiliations: victim replaced, name kept (same total)',upd(HU,0,victim_player_id=P3),'humilhações: pares')
tamper('NEW humiliations: displayed name differs from player',upd(HU,0,victim_name='Charlie'),'humilhações: nomes')
tamper('NEW conquerors: quantity moved between players (same total)',both(upd(CQ,0,quantity=2),upd(CQ,1,quantity=2)),'conquistadores: jogador ou quantidade')
tamper('NEW conquerors: players swapped (same total)',both(upd(CQ,0,player_id=P3,nickname='Charlie'),upd(CQ,1,player_id=P1,nickname='Alfa')),'conquistadores: jogador ou quantidade')
tamper('NEW conquerors: displayed name differs from player',upd(CQ,0,nickname='Bravo'),'conquistadores: nome')
tamper('NEW conquerors: order inverted',both(upd(CQ,0,position=2),upd(CQ,1,position=1)),'conquistadores: ordem')
tamper('NEW trend: kills moved between nights (same total)',both(upd(TR,0,kills=15),upd(TR,1,kills=10)),'tendência: noites e indicadores')
tamper('NEW trend: captures moved between nights (same total)',both(upd(TR,0,captures=3),upd(TR,1,captures=3)),'tendência: noites e indicadores')
tamper('NEW trend: rounds moved between nights (same total)',both(upd(TR,0,rounds=1),upd(TR,1,rounds=2)),'tendência: noites e indicadores')
tamper('NEW trend: night labels swapped',both(upd(TR,0,label='12'),upd(TR,1,label='05')),'tendência: noites e indicadores')
tamper('NEW trend: period key changed',upd(TR,0,period_key='2026-09-06'),'tendência: noites e indicadores')
tamper('NEW trend: sessions moved between nights (same total)',both(upd(TR,0,sessions=2),upd(TR,1,sessions=0)),'tendência: noites e indicadores')
tamper('NEW evolution: points moved between players (same night total)',both(upd(EV,3,points=9),upd(EV,4,points=5)),'evolução: jogadores, posições ou pontos')
tamper('NEW evolution: points moved between nights (same player total)',both(upd(EV,0,points=4),upd(EV,3,points=11)),'evolução: jogadores, posições ou pontos')
tamper('NEW evolution: night label changed',upd(EV,0,label='06/09'),'evolução: jogadores, posições ou pontos')
tamper('NEW evolution: row missing',lambda h,r:r[EV].pop(),'evolução: jogadores, posições ou pontos')
tamper('NEW evolution: player replaced, name kept',upd(EV,2,player_id=uid(99)),'evolução: jogadores, posições ou pontos')
tamper('NEW evolution: displayed name differs from player',upd(EV,0,player_name='Bravo'),'evolução: nome')
tamper('NEW players: ranking positions not 1..n',upd('monthly_snapshot_players',0,position=9),'jogadores: posições')
none_published()
# ---- 4. Actor and permissions ----
check('non-admin actor rejected',publish(actor=NA),fail='Administrador obrigatório')
check('null actor rejected',publish(actor=None),fail='Administrador obrigatório')
for role in ['anon','authenticated']:
 check(f'{role} cannot execute publication',f"SET ROLE {role}; SELECT dea_publish_month('{month}','{A}','{uid(98)}','{{}}','{{}}')",fail='permission denied')
 check(f'NEW: {role} cannot execute approval',f"SET ROLE {role}; SELECT dea_approve_month_preview('{month}','{A}','x','x','{{}}','{{}}')",fail='permission denied')
 check(f'NEW: {role} cannot read approvals',f"SET ROLE {role}; SELECT count(*) FROM monthly_preview_approvals",fail='permission denied')
 check(f'{role} cannot execute divergence check',f"SET ROLE {role}; SELECT * FROM dea_monthly_payload_divergences('{uid(1)}',ARRAY[]::uuid[])",fail='permission denied')
 check(f'{role} cannot execute payload hash',f"SET ROLE {role}; SELECT dea_month_payload_hash('{{}}','{{}}')",fail='permission denied')
none_published()
# ---- NEW 5. Concurrency with night operations (independent psql processes) ----
def race(first,second,hold=2.0,delay=.5):
 a=subprocess.Popen(BASE+['-c',f"BEGIN; {first}; SELECT pg_sleep({hold}); COMMIT"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(delay); t0=time.monotonic(); b=subprocess.run(BASE+['-c',second],text=True,capture_output=True); el=time.monotonic()-t0
 oa,ea=a.communicate(); return a.returncode,ea,b,el
def note(name,el): passed.append(name);print('PASS',name,f'(waited {el:.2f}s)')
begin=lambda s,op='rebuild':f"SET ROLE service_role; SELECT dea_begin_night_operation('{s}','{A}','{op}')"
sql(f"INSERT INTO game_sessions(id,game_date) VALUES('{SC}','2026-09-20')")
check('NEW: daily guard already refuses operations on closed nights',begin(SA),fail='Noite fechada')
opid=sql(begin(SC)).splitlines()[-1]
check('NEW: committed running operation (open night of the month) blocks publication',publish(),fail='Operação pendente no mês')
sql(f"SET ROLE service_role; SELECT dea_finish_night_operation('{opid}',false)")
check('NEW: failed operation blocks publication',publish(),fail='Operação pendente no mês')
sql(f"ALTER TABLE dea_night_operations DISABLE TRIGGER USER; UPDATE dea_night_operations SET status='superseded' WHERE id='{opid}'; INSERT INTO dea_night_operations(game_session_id,actor_user_id,operation,status) VALUES('{SA}','{A}','legacy','running'); ALTER TABLE dea_night_operations ENABLE TRIGGER USER")
check('NEW: inconsistent running operation on a closed night (forced) blocks publication',publish(),fail='Operação pendente no mês')
sql("ALTER TABLE dea_night_operations DISABLE TRIGGER USER; UPDATE dea_night_operations SET status='completed' WHERE operation='legacy'; ALTER TABLE dea_night_operations ENABLE TRIGGER USER")
none_published()
rc,ea,b,el=race(begin(SC),publish())
assert rc==0,ea; assert b.returncode!=0 and 'Operação pendente no mês' in b.stderr and el>1.2,(el,b.stderr)
note('NEW: operation starting first -> publication waits for its lock, then rejects',el)
sql(f"SET ROLE service_role; SELECT dea_finish_night_operation((SELECT id FROM dea_night_operations WHERE status='running'),true)")
none_published()
check('NEW: no running operation left before publication',"SELECT count(*) FROM dea_night_operations WHERE status='running'",0)
# publication first; operation and night reopening must wait, then be refused
rc,ea,b,el=race(publish(),begin(SC))
assert rc==0,ea; assert b.returncode!=0 and 'Mês fechado' in b.stderr and el>1.2,(el,b.stderr)
note('NEW: publication first -> operation waits for the month lock, then rejects',el)
check('NEW: no operation started during/after publication',"SELECT count(*) FROM dea_night_operations WHERE status='running'",0)
sid=sql("SELECT current_snapshot_id FROM monthly_closures").splitlines()[-1]
check('NEW: operation on closed night still rejected',begin(SA),fail='Noite fechada')
sql(f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{A}','isolated concurrency test')")
rc,ea,b,el=race(publish(),f"UPDATE game_session_closures SET status='reopened',reopened_by='{A}',reopen_reason='race' WHERE game_session_id='{SA}'")
assert rc==0,ea; assert b.returncode!=0 and 'Mês fechado' in b.stderr and el>1.2,(el,b.stderr)
note('NEW: publication first -> night reopening waits, then rejects',el)
sql(f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{A}','isolated concurrency test 2')")
rc,ea,b,el=race(publish(),publish())
assert rc==0,ea; assert b.returncode!=0 and 'Mês fechado' in b.stderr and el>1.2,(el,b.stderr)
note('NEW: two concurrent publications -> second waits, then rejects (no duplicate version)',el)
# ---- 6. Legitimate publication results ----
sid=sql("SELECT current_snapshot_id FROM monthly_closures").splitlines()[-1]
check('legitimate publications: closed, version 3',"SELECT status||':'||current_version FROM monthly_closures",'closed:3')
check('approved preview hash stored with version',f"SELECT h.payload_hash='{approved}' AND a.payload_hash=h.payload_hash AND a.consumed_snapshot_id=h.id FROM monthly_snapshots h JOIN monthly_preview_approvals a ON a.id=h.approval_id WHERE h.id='{sid}'",'t')
check('approver, closer and audit actor all equal session actor',f"SELECT bool_and(h.approved_by='{A}' AND h.generated_by='{A}' AND a.approved_by='{A}' AND c.closed_by='{A}') FROM monthly_snapshots h JOIN monthly_preview_approvals a ON a.id=h.approval_id CROSS JOIN monthly_closures c",'t')
check('published version reconciles (zero divergences)',f"SELECT count(*) FROM dea_monthly_payload_divergences('{sid}',ARRAY['{SA}'::uuid,'{SB}'::uuid])",0)
check('NEW: consumed approval cannot be reused',f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{A}','reuse test'); SELECT dea_publish_month('{month}','{A}',(SELECT approval_id FROM monthly_snapshots WHERE id='{sid}'),{lit(header)},{lit(rows)})",fail='Aprovação já utilizada')
check('NEW: approvals are immutable',f"SET ROLE service_role; UPDATE monthly_preview_approvals SET payload_hash='x'",fail='permission denied')
check('NEW: approvals cannot be deleted even by owner',"DELETE FROM monthly_preview_approvals",fail='Aprovação mensal apenas')
sql(f"SET ROLE service_role; SELECT dea_monthly_reopen('{month}','{A}','republish test')")
sql(f"SET ROLE service_role; SELECT dea_publish_month('{month}','{A}',(SELECT {approve()}),{lit(header)},{lit(rows)})")
check('NEW: republication creates version 4 and keeps 1..3',"SELECT (SELECT current_version FROM monthly_closures)||':'||(SELECT count(*) FROM monthly_snapshots)||':'||(SELECT count(*) FROM monthly_preview_approvals WHERE consumed_at IS NOT NULL)",'4:4:4')
check('closed month rejects second publication',publish(),fail='Mês')
check('published rows immutable',f"SET ROLE service_role; UPDATE monthly_snapshot_players SET kills=kills+1 WHERE snapshot_id='{sid}'",fail='imutáveis')
print(f'PASS: {len(passed)} v6 checks (v5 targeted + v6 order)')
