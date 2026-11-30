import { Client } from 'pg';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSnapshots, type SnapshotInput } from '../../../src/lib/dea/snapshots';
import { EvidenceRunner } from './runner';
import { observeBlocking } from './locks';
import { runV31Postconditions } from './postconditions-v3_1';

const socket = process.env.DEA_LOCAL_SOCKET;
const output = process.env.DEA_TEST_OUTPUT;
if (!socket?.startsWith('/tmp/dea-daily-v3.') || !output) throw new Error('Local isolation required');
mkdirSync(output, { recursive: true });
// Variant/owner are explicit so v3 and v3.1 run the same regression under the same baseline.
const variant = process.env.DEA_SQL_VARIANT ?? 'v3';
const owner = process.env.DEA_LOCAL_OWNER ?? 'local_owner';
const variants: Record<string, { path: string; hash: string }> = {
  v3: { path: 'supabase/pending/DEA_Correcao_Consolidacao_Equipes_v3.sql', hash: '69bb5888d76f17a9fa152edbd775419d53c8a41c7300b4239a6c1b5065f179f7' },
  v3_1: { path: 'supabase/pending/DEA_Correcao_Consolidacao_Equipes_v3_1.sql', hash: 'f3d2f510ed988a4f609e9622217af997d10fdcc7c5ba1362bcff78411b92d66f' },
};
const selected = variants[variant];
if (!selected) throw new Error(`Unknown SQL variant ${variant}`);
const config = { host: socket, port: 55489, user: owner, database: 'dea_daily_v3' };
const db = new Client(config);
const runner = new EvidenceRunner(output);
const evidence = runner.evidence;
const check = runner.check.bind(runner);
try {
await db.connect();
const assert = (value: unknown, message = 'Assertion failed') => { if (!value) throw new Error(message); };
const q = async (sql: string, values: unknown[] = []) => (await db.query(sql, values)).rows;
const uuid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const admin = uuid(1), user = uuid(2);
const tables = ['round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats','game_session_player_stats','game_session_team_stats'];
const keys = ['roundPlayer','roundTeam','mapPlayer','mapTeam','gamePlayer','gameTeam'] as const;
const sqlPath = selected.path;
const sql = readFileSync(sqlPath, 'utf8');
const hash = createHash('sha256').update(sql).digest('hex');
assert(hash === selected.hash, `${variant} hash`);
assert(createHash('sha256').update(readFileSync(variants.v3.path)).digest('hex') === variants.v3.hash, 'original v3 hash');
const isolation = await q("SELECT version(),current_setting('data_directory') directory,current_setting('listen_addresses') tcp,inet_server_addr() address");
assert(isolation[0].tcp === '' && isolation[0].address === null, 'TCP disabled');
await db.query(readFileSync('tests/sql/daily-v3/baseline.sql','utf8'));
const migrations = [
 '20260914173025_ec7ccf3c-dc1e-4edb-bbf1-e445fa5cb570.sql',
 '20260922135238_4349c681-c68f-43d8-b01b-90e8c8fc70e0.sql',
 '20260922225255_19bd359d-0d89-441d-85d0-3c13e7a28faa.sql',
 '20261009151531_7286b001-30d7-4918-8aa1-c91dc83d962f.sql',
 '20261030151404_bd1962e4-fcaf-4ff5-b49a-db6911a50249.sql',
];
for (const file of migrations) await db.query(readFileSync(`supabase/migrations/${file}`,'utf8'));
const closureBefore = (await q("SELECT pg_get_functiondef('dea_guard_daily_closure()'::regprocedure) definition"))[0].definition;
writeFileSync(`${output}/initial.json`,JSON.stringify({ isolation, migrations, hash, counts: await q("SELECT (SELECT count(*) FROM game_sessions) sessions,(SELECT count(*) FROM dea_operation_history) history"), closureBefore },null,2));
// Deliberately excessive default ACLs prove v3 clears both direct and PUBLIC grants.
await q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role');
await q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role');
await check('A01', async () => { await db.query(sql); });
const installed = (await q("SELECT to_regclass('public.daily_snapshot_diagnostics') name"))[0].name;
if (!installed) {
  writeFileSync(`${output}/results.json`,JSON.stringify(evidence,null,2));
  await db.end(); throw new Error('Installation failed; dependent groups blocked');
}
await q('INSERT INTO user_roles(user_id,role) VALUES ($1,\'admin\'),($2,\'user\')',[admin,user]);
await check('A02',async()=>assert((await q("SELECT count(*) n FROM information_schema.columns WHERE table_name='daily_snapshot_diagnostics'"))[0].n==='7'));
await check('A03',async()=>assert((await q("SELECT count(*) n FROM pg_constraint WHERE conrelid='daily_snapshot_diagnostics'::regclass AND contype='p'"))[0].n==='1'));
await check('A04',async()=>assert((await q("SELECT count(*) n FROM pg_constraint WHERE conrelid='daily_snapshot_diagnostics'::regclass AND contype='f' AND confrelid='game_sessions'::regclass"))[0].n==='1'));
await check('A06',async()=>assert((await q("SELECT relrowsecurity FROM pg_class WHERE oid='daily_snapshot_diagnostics'::regclass"))[0].relrowsecurity));
await check('A07',async()=>assert((await q("SELECT qual FROM pg_policies WHERE tablename='daily_snapshot_diagnostics'"))[0].qual.includes('has_role')));
await check('A08',async()=>assert((await q("SELECT count(*) n FROM pg_trigger WHERE tgrelid='daily_snapshot_diagnostics'::regclass AND NOT tgisinternal AND tgenabled='O'"))[0].n==='2'));

let sequence = 100;
async function source(teams: string[] = ['allies','axis'], winner: 'allies'|'axis'|'draw'|null = 'allies', extra: 'empty-round'|'empty-map'|'partial-round'|null = null) {
  const g=uuid(sequence++),m=uuid(sequence++),r=uuid(sequence++);
  const input: SnapshotInput={gameSessions:[{id:g,game_date:'2030-01-01'}],mapSessions:[{id:m,game_session_id:g,map_id:uuid(900)}],rounds:[{id:r,map_session_id:m,round_number:1,winner_team:winner,allies_tickpoints:10,axis_tickpoints:5}],participations:teams.map(t=>({round_id:r,player_id:uuid(sequence++),team:'axis',team_at_end:t})),events:[],conquerors:[],players:[]};
  if(extra==='empty-map')input.mapSessions.push({id:uuid(sequence++),game_session_id:g,map_id:uuid(900)});
  if(extra==='empty-round'||extra==='partial-round') {const nr=uuid(sequence++);input.rounds.push({id:nr,map_session_id:m,round_number:2,winner_team:null,allies_tickpoints:0,axis_tickpoints:0});if(extra==='partial-round')input.participations.push({round_id:nr,player_id:uuid(sequence++),team:'axis',team_at_end:'unknown'});}
  await q('INSERT INTO game_sessions(id,game_date) VALUES($1,$2)',[g,'2030-01-01']);
  for(const map of input.mapSessions)await q('INSERT INTO map_sessions(id,game_session_id,map_id) VALUES($1,$2,$3)',[map.id,g,map.map_id]);
  for(const round of input.rounds)await q('INSERT INTO rounds(id,map_session_id,round_number,winner_team,allies_tickpoints,axis_tickpoints) VALUES($1,$2,$3,$4,$5,$6)',[round.id,round.map_session_id,round.round_number,round.winner_team,round.allies_tickpoints,round.axis_tickpoints]);
  for(const p of input.participations){await q('INSERT INTO players(id) VALUES($1)',[p.player_id]);await q('INSERT INTO round_player_participation(round_id,player_id,team,team_at_end,team_at_win) VALUES($1,$2,$3,$4,$5)',[p.round_id,p.player_id,p.team,p.team_at_end,p.team_at_win??null]);}
  input.events=input.participations.map((p,n)=>({id:n+1,round_id:p.round_id,event_type:'Capblock',player_id:p.player_id,target_player_id:null,team:null,metadata:null}));
  const payload=buildSnapshots(input);
  const revision=(await q('SELECT source_revision FROM game_sessions WHERE id=$1',[g]))[0].source_revision;
  return {g,input,payload,revision};
}
type Fixture=Awaited<ReturnType<typeof source>>;
async function rpc(f:Fixture,payload:unknown=f.payload, actor:string|null=admin, sessions:(string|null)[]=[f.g],revision=f.revision,client=db){
  await client.query('SET ROLE service_role');
  try{await client.query('SELECT dea_replace_daily_snapshots($1::uuid[],$2::jsonb,$3::jsonb,$4::uuid)',[sessions,JSON.stringify(payload),JSON.stringify({[f.g]:revision}),actor]);}
  finally{await client.query('RESET ROLE');}
}
async function photo(g:string){
 const data:Record<string,unknown>={};
 for(const t of [...tables,'daily_snapshot_diagnostics','dea_operation_history'])data[t]=await q(`SELECT to_jsonb(t) row FROM ${t} t WHERE game_session_id=$1 ORDER BY to_jsonb(t)::text`,[g]);
 data.game_sessions=await q('SELECT to_jsonb(t) row FROM game_sessions t WHERE id=$1',[g]);
 return JSON.stringify(data);
}
async function reject(id:string,f:Fixture,fn:()=>Promise<unknown>,match:string){await check(id,async()=>{
 const before=await photo(f.g);let error='';try{await fn();}catch(e){error=String(e);}
 assert(error.includes(match),`Expected ${match}, got ${error||'success'}`);
 const after=await photo(f.g);assert(before===after,'Rollback mismatch');
 writeFileSync(`${output}/${id}.json`,JSON.stringify({error,before:JSON.parse(before),after:JSON.parse(after),identical:true},null,2));
});}
async function parity(id:string,f:Fixture){await check(id,async()=>{
 await rpc(f);
 for(let i=0;i<tables.length;i++){
  const actual=await q(`SELECT to_jsonb(t)-'id'-'calculated_at' row FROM ${tables[i]} t WHERE game_session_id=$1`,[f.g]);
  const expected=f.payload[keys[i]];
  const normalize=(rows:Record<string,unknown>[])=>rows.map(row=>JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,k==='kd'?Math.round(Number(v)*10000)/10000:v])))).sort();
  assert(JSON.stringify(normalize(actual.map(x=>x.row)))===JSON.stringify(normalize(expected)),`Parity ${tables[i]}`);
 }
 const diag=(await q('SELECT diagnostics FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[f.g]))[0].diagnostics;
 assert(JSON.stringify(diag.map((d:any)=>[d.scope,d.scopeId,d.status]).sort())===JSON.stringify(f.payload.diagnostics.map(d=>[d.scope,d.scopeId,d.status]).sort()),'Diagnostic identity/status');
 assert((await q('SELECT snapshot_source_revision=source_revision valid FROM game_sessions WHERE id=$1',[f.g]))[0].valid);
 writeFileSync(`${output}/${id}.json`,JSON.stringify({input:f.input,payload:f.payload,persisted:JSON.parse(await photo(f.g))},null,2));
});}
const basic=await source();await parity('C01',basic);
await reject('A05',basic,()=>q("INSERT INTO daily_snapshot_diagnostics(game_session_id,diagnostics,source_revision,stats_version) VALUES($1,'{}',0,'x')",[basic.g]),'check constraint');
const roles=['anon','authenticated','service_role'];const privs=['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'];
for(const role of roles)for(const p of privs)await check(`B-ACL-${role}-${p}`,async()=>assert((await q('SELECT has_table_privilege($1,$2,$3) allowed',[role,'daily_snapshot_diagnostics',p]))[0].allowed===(role==='authenticated'&&p==='SELECT'||role==='service_role'&&['SELECT','INSERT','UPDATE'].includes(p))));
for(const role of roles)for(const fun of ['dea_diagnostic_updated_at()','dea_guard_diagnostic_write()','dea_validate_daily_snapshots(uuid,jsonb)','dea_replace_daily_snapshots(uuid[],jsonb,jsonb,uuid)'])await check(`B-FUNCTION-${role}-${fun}`,async()=>assert((await q('SELECT has_function_privilege($1,$2,\'EXECUTE\') allowed',[role,fun]))[0].allowed===(role==='service_role'&&fun!=='dea_diagnostic_updated_at()')));
async function asRole(role:string,sub:string,sql:string,params:unknown[]=[]){await q(`SET ROLE ${role}`);try{await q("SELECT set_config('request.jwt.claim.sub',$1,false)",[sub]);return await q(sql,params);}finally{await q('RESET ROLE');}}
await check('B06',async()=>assert((await asRole('authenticated',user,'SELECT * FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[basic.g])).length===0));
await check('B07',async()=>assert((await asRole('authenticated',admin,'SELECT * FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[basic.g])).length===1));
for(const [id,role,statement]of [ ['B01','anon','SELECT * FROM daily_snapshot_diagnostics'],['B02','anon','INSERT INTO daily_snapshot_diagnostics DEFAULT VALUES'],['B03','anon','UPDATE daily_snapshot_diagnostics SET stats_version=stats_version'],['B04','anon','DELETE FROM daily_snapshot_diagnostics'],['B05','anon','TRUNCATE daily_snapshot_diagnostics'],['B08','authenticated','INSERT INTO daily_snapshot_diagnostics DEFAULT VALUES'],['B09','authenticated','UPDATE daily_snapshot_diagnostics SET stats_version=stats_version'],['B10','authenticated','DELETE FROM daily_snapshot_diagnostics'],['B11','authenticated','TRUNCATE daily_snapshot_diagnostics'],['B15','service_role','DELETE FROM daily_snapshot_diagnostics'],['B16','service_role','TRUNCATE daily_snapshot_diagnostics']]) await reject(id,basic,()=>asRole(role,admin,statement),'permission denied');
await check('B12',async()=>assert((await asRole('service_role',admin,'SELECT * FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[basic.g])).length===1));
const fresh=await source();
await check('B13',async()=>{await asRole('service_role',admin,"INSERT INTO daily_snapshot_diagnostics(game_session_id,diagnostics,source_revision,stats_version) VALUES($1,'[]',0,'x')",[fresh.g]);});
await check('B14',async()=>{await asRole('service_role',admin,"UPDATE daily_snapshot_diagnostics SET stats_version='y' WHERE game_session_id=$1",[fresh.g]);});
await check('B21',async()=>assert((await q("SELECT * FROM pg_auth_members WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role'))")).length===0));
await check('B22',async()=>assert((await q("SELECT rolname,rolsuper FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')")).every(x=>!x.rolsuper)));
await check('B23',async()=>assert((await q("SELECT pg_get_userbyid(relowner) owner FROM pg_class WHERE oid='daily_snapshot_diagnostics'::regclass"))[0].owner===owner));
const block=sql.slice(sql.indexOf('DO $$'),sql.lastIndexOf('COMMIT;'));
await check('B24',async()=>{await db.query(block);});
await check('B25',async()=>{await q('BEGIN');try{await q('CREATE ROLE excessive NOLOGIN; GRANT DELETE ON daily_snapshot_diagnostics TO excessive; GRANT excessive TO authenticated');let error='';try{await db.query(block);}catch(e){error=String(e);}assert(error.includes('ACL efetiva inesperada'),error);}finally{await q('ROLLBACK');}assert(!(await q("SELECT has_table_privilege('authenticated','daily_snapshot_diagnostics','DELETE') allowed"))[0].allowed);});
await check('B-PUBLIC',async()=>assert((await q("SELECT count(*) n FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.oid='daily_snapshot_diagnostics'::regclass AND grantee=0"))[0].n==='0'));
await check('B-PUBLIC-functions',async()=>assert((await q("SELECT count(*) n FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE p.proname IN ('dea_diagnostic_updated_at','dea_guard_diagnostic_write','dea_validate_daily_snapshots','dea_replace_daily_snapshots') AND grantee=0"))[0].n==='0'));
for(const [id,teams,winner,extra]of [
 ['C02',['allies'],null,null],['C03',['axis'],null,null],['C04',[],null,null],['C05',[],'allies',null],['C06',[],'axis',null],['C07',['unknown'],null,null],['C08',['spectator'],null,null],['C09',['allies','axis'],'draw',null],['C10',['axis'],'allies',null],['C11',['allies','axis'],'allies',null],['C12',['allies'],null,null],['C13',['axis'],null,null],['C14',[],null,null],['C15',['allies'],'allies','partial-round'],['C16',['allies'],'allies','empty-round'],['C18',['allies','axis'],'allies',null],['C19',['allies'],'allies','partial-round'],['C20',['allies'],'allies','empty-map'],['C21',[],null,null],['C-mixed-Allies',['spectator','unknown','allies'],'allies',null],['C-mixed-Axis',['spectator','unknown','axis'],'axis',null]
] as const){const f=await source([...teams],winner,extra);if(id==='C10'){const p=f.input.participations[0];if(p){p.team_at_win='allies';await q('UPDATE round_player_participation SET team_at_win=\'allies\' WHERE player_id=$1',[p.player_id]);f.payload=buildSnapshots(f.input);f.revision=(await q('SELECT source_revision FROM game_sessions WHERE id=$1',[f.g]))[0].source_revision;}}await parity(id,f);}
const mutate=(key:string,field:string,value:unknown)=>{const p=structuredClone(basic.payload) as any;p[key][0][field]=value;return p;};
for(const [id,key,field,value,match]of [
 ['D05','roundPlayer','stats_version','bad','versão'],['D07','roundPlayer','map_session_id',fresh.input.mapSessions[0].id,'Relacionamento'],['D08','mapPlayer','game_session_id',fresh.g,'Escopo'],['D09','roundPlayer','team_at_end','axis','Participação'],['D11','roundTeam','players',999,'Quantidade'],['D12','roundPlayer','result','loss','Agregação'],['D13','roundTeam','tick_score',999,'Quantidade'],['D14','mapTeam','kills',999,'totais'],['D15','gameTeam','kills',999,'totais'],['D16','diagnostics','status','inconclusive','Diagnósticos'],['C17','mapTeam','kills',999,'totais'],['C22','gameTeam','kills',999,'totais'],['C23','gamePlayer','kills',999,'individual']
])await reject(id,basic,()=>rpc(basic,mutate(key,field,value)),match);
await reject('D01',basic,()=>rpc(basic,basic.payload,admin,[]),'Escopo vazio');
await reject('D02',basic,()=>rpc(basic,basic.payload,admin,[null]),'Escopo vazio');
await reject('D03',basic,()=>rpc(basic,basic.payload,admin,[basic.g,basic.g]),'Escopo vazio');
await reject('D04',basic,()=>rpc(basic,basic.payload,admin,[uuid(99999)]),'Escopo');
await reject('D06',basic,()=>{const p=structuredClone(basic.payload) as any;delete p.gameTeam;return rpc(basic,p);},'Conjunto ausente');
const singleArmy=await source(['allies'],null);await rpc(singleArmy);
await reject('D10',singleArmy,()=>{const p=structuredClone(singleArmy.payload);const row=p.roundTeam[0];if(!row)throw new Error('fixture');p.roundTeam.push({...row,team:'axis',players:0});return rpc(singleArmy,p);},'Equipe ausente ou artificial');
await reject('D17',basic,()=>rpc(basic,basic.payload,admin,[basic.g],'-1'),'Origem alterada');
await reject('D21',basic,()=>rpc(basic,basic.payload,user),'Administrador');
for(const status of ['running','failed']){const op=uuid(sequence++);await q('INSERT INTO dea_night_operations(id,game_session_id,actor_user_id,operation,status) VALUES($1,$2,$3,\'test\',$4)',[op,basic.g,admin,status]);await reject(status==='running'?'D18':'D19',basic,()=>rpc(basic),'Origem em operação');await q('DELETE FROM dea_night_operations WHERE id=$1',[op]);}
// Inject faults into each write stage; compare all nine surfaces, including IDs/timestamps.
await q("CREATE FUNCTION local_injected_fault() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'LOCAL_INJECTED_FAILURE'; END $$");
for(const [index,t]of [...tables,'daily_snapshot_diagnostics','dea_operation_history'].entries()){
 const id=index<6?`E0${index+1}`:index===6?'E09':'E10';
 await q(`CREATE TRIGGER zz_local_fault BEFORE INSERT OR UPDATE ON ${t} FOR EACH ROW EXECUTE FUNCTION local_injected_fault()`);
 await reject(id,basic,()=>rpc(basic),'LOCAL_INJECTED_FAILURE');
 await q(`DROP TRIGGER zz_local_fault ON ${t}`);
}
await reject('E07',basic,()=>rpc(basic,mutate('mapTeam','kills',999)),'totais');
await reject('E08',basic,()=>rpc(basic,mutate('diagnostics','status','inconclusive')),'Diagnósticos');
await check('E12',async()=>{const before=await photo(basic.g);await q('BEGIN');await rpc(basic);await q('ROLLBACK');assert(before===await photo(basic.g));writeFileSync(`${output}/E12.json`,JSON.stringify({before:JSON.parse(before),after:JSON.parse(await photo(basic.g)),identical:true}));});
await check('F01',async()=>assert((await q("SELECT source_revision FROM game_sessions WHERE id=$1",[fresh.g]))[0].source_revision===fresh.revision));
await check('F02',async()=>{const before=(await q('SELECT updated_at FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[fresh.g]))[0].updated_at;await asRole('service_role',admin,"UPDATE daily_snapshot_diagnostics SET stats_version='z' WHERE game_session_id=$1",[fresh.g]);const after=(await q('SELECT updated_at FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[fresh.g]))[0].updated_at;assert(after>before,'timestamp trigger');});
await reject('F03',fresh,()=>asRole('service_role',admin,'UPDATE daily_snapshot_diagnostics SET game_session_id=$1 WHERE game_session_id=$2',[singleArmy.g,fresh.g]),'Identidade');
await check('F05',async()=>assert(!(await q("SELECT has_function_privilege('service_role','dea_diagnostic_updated_at()','EXECUTE') allowed"))[0].allowed));
await q('INSERT INTO game_session_recaps(game_session_id,content,stats_version) VALUES($1,\'synthetic\',\'DEA-STATS-1.0\')',[basic.g]);
await q('INSERT INTO game_session_closures(game_session_id,status,closed_by,stats_version) VALUES($1,\'closed\',$2,\'DEA-STATS-1.0\')',[basic.g,admin]);
await reject('D20',basic,()=>rpc(basic),'Noite fechada');
await reject('F04',basic,()=>q('DELETE FROM daily_snapshot_diagnostics WHERE game_session_id=$1',[basic.g]),'Noite fechada');
await reject('F06',basic,()=>asRole('service_role',admin,"UPDATE daily_snapshot_diagnostics SET stats_version='bad' WHERE game_session_id=$1",[basic.g]),'Noite fechada');
await reject('E11',basic,()=>rpc(basic),'Noite fechada');
await check('F07',async()=>{await q('UPDATE game_session_closures SET status=\'reopened\',reopened_by=$1,reopen_reason=\'synthetic test\' WHERE game_session_id=$2',[admin,basic.g]);await rpc(basic);});
await check('F08',async()=>{await q('INSERT INTO dea_night_operations(game_session_id,actor_user_id,operation,status) VALUES($1,$2,\'test\',\'running\')',[basic.g,admin]);try{let err='';try{await rpc(basic);}catch(e){err=String(e);}assert(err.includes('Origem em operação'));}finally{await q('DELETE FROM dea_night_operations WHERE game_session_id=$1',[basic.g]);}});
await check('F09',async()=>{await q('INSERT INTO dea_night_operations(game_session_id,actor_user_id,operation,status) VALUES($1,$2,\'test\',\'failed\')',[basic.g,admin]);try{let err='';try{await rpc(basic);}catch(e){err=String(e);}assert(err.includes('Origem em operação'));}finally{await q('DELETE FROM dea_night_operations WHERE game_session_id=$1',[basic.g]);}});
await check('F11',async()=>{await q('UPDATE rounds SET allies_tickpoints=11 WHERE id=$1',[basic.input.rounds[0].id]);let err='';try{await rpc(basic);}catch(e){err=String(e);}assert(err.includes('Origem alterada'));});
await check('closure-unchanged',async()=>assert(closureBefore===(await q("SELECT pg_get_functiondef('dea_guard_daily_closure()'::regprocedure) definition"))[0].definition));
const oneTeam=await source(['allies'],null);await rpc(oneTeam);
await reject('closure-one-team-denied',oneTeam,()=>q('INSERT INTO game_session_closures(game_session_id,status,closed_by,stats_version) VALUES($1,\'closed\',$2,\'DEA-STATS-1.0\')',[oneTeam.g,admin]),'Consolidação incompleta');
await check('F10',async()=>{
 const f=await source();await rpc(f);const a=new Client(config),b=new Client(config);await a.connect();await b.connect();
 try{await a.query("SET statement_timeout='15s'");await b.query("SET statement_timeout='15s'");const apid=(await a.query('SELECT pg_backend_pid() pid')).rows[0].pid,bpid=(await b.query('SELECT pg_backend_pid() pid')).rows[0].pid;await a.query('BEGIN');await rpc(f,f.payload,admin,[f.g],f.revision,a);const pending=rpc(f,f.payload,admin,[f.g],f.revision,b).then(()=>null,error=>String(error));const blocking=await observeBlocking(db,bpid,apid);await a.query('COMMIT');assert(await pending===null,'Second identical payload failed');await rpc(f);writeFileSync(`${output}/F10.json`,JSON.stringify({blocking,final:JSON.parse(await photo(f.g))},null,2));}finally{await a.query('ROLLBACK');await a.end();await b.end();}
});
await check('F12',async()=>{const a=await source(),b=await source();const c1=new Client(config),c2=new Client(config);await c1.connect();await c2.connect();try{await Promise.all([rpc(a,a.payload,admin,[a.g],a.revision,c1),rpc(b,b.payload,admin,[b.g],b.revision,c2)]);assert((await q('SELECT count(*) n FROM daily_snapshot_diagnostics WHERE game_session_id=ANY($1::uuid[])',[[a.g,b.g]]))[0].n==='2');}finally{await c1.end();await c2.end();}});
// Additional review: ownership and privileges are checked independently of immutable v3.
const functionNames=['dea_diagnostic_updated_at','dea_guard_diagnostic_write','dea_validate_daily_snapshots','dea_replace_daily_snapshots'];
const version=Number((await q("SHOW server_version_num"))[0].server_version_num);
async function ownershipGuard(){
 const table=(await q("SELECT pg_get_userbyid(relowner) owner FROM pg_class WHERE oid='daily_snapshot_diagnostics'::regclass"))[0];
 assert(table.owner===owner,'Unexpected table owner');
 const functions=await q("SELECT proname,pg_get_userbyid(proowner) owner,prosecdef FROM pg_proc WHERE proname=ANY($1::text[])",[functionNames]);
 assert(functions.length===4&&functions.every(f=>f.owner===owner&&!f.prosecdef),'Unexpected function owner/security');
 for(const role of roles){
  const capabilities=(await q('SELECT rolsuper,rolcreaterole FROM pg_roles WHERE rolname=$1',[role]))[0];
  assert(!capabilities.rolsuper&&!capabilities.rolcreaterole,'Unexpected role capability');
  assert((await q('SELECT * FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=$1)',[role])).length===0,'Unexpected membership');
  if(version>=170000)assert(!(await q("SELECT has_table_privilege($1,'daily_snapshot_diagnostics','MAINTAIN') allowed",[role]))[0].allowed,'Unexpected MAINTAIN');
 }
 await db.query(block);
}
await check('G-owner-functions',ownershipGuard);
for(const role of roles){
 if(version>=170000)await check(`G-MAINTAIN-${role}`,async()=>assert(!(await q("SELECT has_table_privilege($1,'daily_snapshot_diagnostics','MAINTAIN') allowed",[role]))[0].allowed));
 else runner.skip(`G-MAINTAIN-${role}`,'PostgreSQL before 17');
}
for(const [id,alter,expected] of [
 ['G-unexpected-direct','GRANT DELETE ON daily_snapshot_diagnostics TO authenticated','ACL efetiva inesperada'],
 ['G-unexpected-inherited','CREATE ROLE unexpected_parent NOLOGIN; GRANT DELETE ON daily_snapshot_diagnostics TO unexpected_parent; GRANT unexpected_parent TO authenticated','Unexpected membership'],
 ['G-unexpected-table-owner','ALTER TABLE daily_snapshot_diagnostics OWNER TO service_role','Unexpected table owner'],
 ['G-unexpected-function-owner','ALTER FUNCTION dea_validate_daily_snapshots(uuid,jsonb) OWNER TO service_role','Unexpected function owner'],
 ...(version>=170000?[['G-unexpected-maintain','GRANT MAINTAIN ON daily_snapshot_diagnostics TO authenticated','Unexpected MAINTAIN']]:[]),
] as string[][])await check(id,async()=>{
 await q('BEGIN');try{await q(alter);let error='';try{await ownershipGuard();}catch(e){error=String(e);}assert(error.includes(expected),`Guard missed ${id}: ${error}`);writeFileSync(`${output}/${id}.json`,JSON.stringify({error,transactionRolledBack:true}));}finally{await q('ROLLBACK');}await ownershipGuard();
});
if(variant==='v3_1')await check('G-v3_1-maintain-detected',async()=>{
 await q('BEGIN');try{await q('GRANT MAINTAIN ON daily_snapshot_diagnostics TO authenticated');let error='';try{await db.query(block);}catch(e){error=String(e);}assert(error.includes('privilégio MAINTAIN inesperado'),error);writeFileSync(`${output}/G-v3_1-maintain-detected.json`,JSON.stringify({error,transactionRolledBack:true}));}finally{await q('ROLLBACK');}
 assert(!(await q("SELECT has_table_privilege('authenticated','daily_snapshot_diagnostics','MAINTAIN') allowed"))[0].allowed);
});
else await check('G-v3-maintain-gap',async()=>{
 if(version<170000)return;
 await q('BEGIN');try{await q('GRANT MAINTAIN ON daily_snapshot_diagnostics TO authenticated');await db.query(block);assert((await q("SELECT has_table_privilege('authenticated','daily_snapshot_diagnostics','MAINTAIN') allowed"))[0].allowed);writeFileSync(`${output}/G-v3-maintain-gap.json`,JSON.stringify({v3PostconditionMissesMaintain:true,independentGuardRejects:true}));}finally{await q('ROLLBACK');}
});
// Restrictive FK is intentional pending the user's retention decision.
const diagnosticOnly=uuid(sequence++);
await q("INSERT INTO game_sessions(id,game_date) VALUES($1,'2031-01-01')",[diagnosticOnly]);
await q("INSERT INTO daily_snapshot_diagnostics(game_session_id,diagnostics,source_revision,stats_version) VALUES($1,'[]',0,'DEA-STATS-1.0')",[diagnosticOnly]);
const deletionFixture={...basic,g:diagnosticOnly};
await reject('H-delete-diagnostic-session',deletionFixture,()=>q('DELETE FROM game_sessions WHERE id=$1',[diagnosticOnly]),'foreign key constraint');
await reject('H-delete-dependent-session',singleArmy,()=>q('DELETE FROM game_sessions WHERE id=$1',[singleArmy.g]),'foreign key constraint');
await check('H-fk-no-action',async()=>assert((await q("SELECT confdeltype FROM pg_constraint WHERE conrelid='daily_snapshot_diagnostics'::regclass AND contype='f'"))[0].confdeltype==='a'));
// Explicit two-session synchronization; failed competitors retain all nine surfaces.
for(const scenario of ['different-payload','source-change','operation-running','operation-failed'] as const)await check(`I-${scenario}`,async()=>{
 const f=await source();await rpc(f);const a=new Client(config),b=new Client(config);await a.connect();await b.connect();
 try{
  await a.query("SET statement_timeout='15s'");await b.query("SET statement_timeout='15s'");
  const apid=(await a.query('SELECT pg_backend_pid() pid')).rows[0].pid,bpid=(await b.query('SELECT pg_backend_pid() pid')).rows[0].pid;
  await a.query('BEGIN');
  let contender=f.payload;
  if(scenario==='different-payload'){
   await rpc(f,f.payload,admin,[f.g],f.revision,a);
   const changed=structuredClone(f.input);changed.events.push({...changed.events[0],id:999});contender=buildSnapshots(changed);
   assert(JSON.stringify(contender)!==JSON.stringify(f.payload),'Payloads must differ');
  }else if(scenario==='source-change')await a.query('UPDATE rounds SET allies_tickpoints=allies_tickpoints+1 WHERE id=$1',[f.input.rounds[0].id]);
  else {await a.query('SELECT dea_assert_night_mutable($1)',[f.g]);await a.query("INSERT INTO dea_night_operations(game_session_id,actor_user_id,operation,status) VALUES($1,$2,'synthetic',$3)",[f.g,admin,scenario==='operation-running'?'running':'failed']);}
  const before=await photo(f.g);
  const pending=rpc(f,contender,admin,[f.g],f.revision,b).then(()=>null,error=>String(error));
  const blocking=await observeBlocking(db,bpid,apid);
  assert(blocking.locks.some((l:any)=>l.locktype==='advisory'&&!l.granted),'Expected month advisory lock waiter');
  assert(before===await photo(f.g),'Uncommitted writer exposed partial changes');
  await a.query('COMMIT');const error=await pending;
  if(scenario==='different-payload'){
   assert(error===null,String(error));f.payload=contender;await parity('I-different-parity',f);
  }else{
   assert(error?.includes(scenario==='source-change'?'Origem alterada':'Origem em operação'),String(error));
   const after=JSON.parse(await photo(f.g)),original=JSON.parse(before);
   for(const t of [...tables,'daily_snapshot_diagnostics'])assert(JSON.stringify(after[t])===JSON.stringify(original[t]),`Partial write ${t}`);
   assert(JSON.stringify(after.dea_operation_history)===JSON.stringify(original.dea_operation_history),'Unexpected RPC history');
   if(scenario==='source-change')assert(Number(after.game_sessions[0].row.source_revision)===Number(original.game_sessions[0].row.source_revision)+1,'Revision increment');
  }
  writeFileSync(`${output}/I-${scenario}.json`,JSON.stringify({blocking,error,before:JSON.parse(before),after:JSON.parse(await photo(f.g))},null,2));
 }finally{await a.query('ROLLBACK');await a.end();await b.end();}
});

if(variant==='v3_1')await runV31Postconditions({db,q,check,sql,output,owner,socket,migrations,v3Path:variants.v3.path,v31Path:variants.v3_1.path});
writeFileSync(`${output}/results.json`,JSON.stringify(evidence,null,2));
writeFileSync(`${output}/catalog.json`,JSON.stringify({table:await q("SELECT * FROM pg_policies WHERE tablename='daily_snapshot_diagnostics'"),roles:await q("SELECT rolname,rolsuper,rolinherit,rolbypassrls FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role','local_owner')"),triggers:await q("SELECT tgname,tgenabled,pg_get_triggerdef(oid) definition FROM pg_trigger WHERE tgrelid='daily_snapshot_diagnostics'::regclass")},null,2));
console.log(JSON.stringify(evidence,null,2));
runner.finish();
} catch (error) { runner.finish(error); }
finally { await db.end(); }