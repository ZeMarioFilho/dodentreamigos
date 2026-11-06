"""Additive monthly protection tests. Requires the fresh no-TCP cluster from run.sh."""
import argparse, json, os, subprocess, time

parser = argparse.ArgumentParser()
parser.add_argument("--empty", action="store_true")
parser.add_argument("--populated", action="store_true")
args = parser.parse_args()
assert args.empty != args.populated, "choose exactly one mode"
BASE = ["psql", "-X", "-h", os.environ["PGSOCK"], "-p", os.environ["PGPORT_V4"], "-U", "lovable", "-d", os.environ["PGDB"], "-v", "ON_ERROR_STOP=1", "-Atq"]
passed = []
A = "00000000-0000-0000-0000-000000000001"
NA = "00000000-0000-0000-0000-000000000002"
MONTHLY = ["monthly_closures","monthly_snapshots","monthly_snapshot_sessions","monthly_snapshot_players","monthly_snapshot_teams","monthly_snapshot_maps","monthly_snapshot_map_sessions","monthly_snapshot_map_players","monthly_snapshot_evolution","monthly_snapshot_trend","monthly_snapshot_humiliations","monthly_snapshot_conquerors","monthly_closure_history","daily_humiliation_manifests","daily_humiliation_pairs","monthly_preview_approvals"]
SOURCES = ["game_sessions","game_session_closures","map_sessions","rounds","round_events","source_files","unrecognized_events","round_player_participation","map_round_conquerors","manual_bonuses","round_player_stats","round_team_stats","map_session_player_stats","map_session_team_stats","game_session_player_stats","game_session_team_stats","game_session_recaps","dea_night_operations","dea_operation_history","players","maps","map_images","player_avatars","military_avatars","weapons"]
PROTECTED = MONTHLY + SOURCES

def run(q):
    return subprocess.run(BASE + ["-c", q], text=True, capture_output=True)
def sql(q, fail=None):
    p = run(q)
    if fail:
        assert p.returncode != 0 and fail in p.stderr, (q[:220], p.stdout, p.stderr)
    else:
        assert p.returncode == 0, (q[:220], p.stderr)
    return p.stdout.strip()
def check(name, q, expected=None, fail=None):
    out = sql(q, fail)
    if expected is not None:
        assert out.splitlines()[-1] == str(expected), (name, out, expected)
    passed.append(name)
    print("PASS", name)
def as_auth(actor, statement):
    claim = "NULL" if actor is None else f"'{actor}'"
    return f"SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub',{claim},true); {statement}"
def lit(value):
    return "'" + json.dumps(value, ensure_ascii=False).replace("'", "''") + "'::jsonb"
def provision(month, actor=A):
    return as_auth(actor, f"SELECT public.dea_provision_monthly_control('{month}'::date)")
def reopen(month="2026-09-01", reason="Correção artificial autorizada", actor=A):
    return as_auth(actor, f"SELECT public.dea_monthly_reopen_authenticated('{month}'::date,'{reason}')")
def snapshot_counts():
    return ":".join(sql(f"SELECT count(*) FROM {t}") for t in MONTHLY[1:12])

# Catalog, ownership, memberships, default ACLs and effective privileges.
check("16 monthly tables inventoried", f"SELECT count(*) FROM unnest(ARRAY[{','.join(repr(t) for t in MONTHLY)}]::text[]) t WHERE to_regclass('public.'||t) IS NOT NULL", 16)
check("41 protected tables have the dedicated statement trigger", "SELECT count(*) FROM pg_trigger WHERE tgname='dea_reject_truncate' AND NOT tgisinternal", 41)
check("all trigger functions reject TRUNCATE explicitly", "SELECT count(*) FROM pg_proc WHERE oid='public.dea_reject_truncate()'::regprocedure AND prosrc LIKE '%TG_OP = ''TRUNCATE''%'", 1)
check("executor remains NOLOGIN NOINHERIT", "SELECT NOT rolcanlogin AND NOT rolinherit FROM pg_roles WHERE rolname='dea_monthly_executor'", "t")
check("executor has no memberships", "SELECT count(*) FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid WHERE r.rolname='dea_monthly_executor' OR m.member='dea_monthly_executor'::regrole", 0)
check("protected tables are not owned by operational roles", f"SELECT count(*) FROM pg_class c JOIN pg_roles r ON r.oid=c.relowner WHERE c.oid IN ({','.join(chr(39)+'public.'+t+chr(39)+'::regclass' for t in PROTECTED)}) AND r.rolname IN ('anon','authenticated','service_role','dea_monthly_executor')", 0)
check("new definer functions have the reviewed NOLOGIN owner", "SELECT count(*) FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.oid IN ('public.dea_provision_monthly_control(date)'::regprocedure,'public.dea_monthly_reopen_authenticated(date,text)'::regprocedure,'public.dea_reject_truncate()'::regprocedure) AND r.rolname='dea_monthly_executor'", 3)
check("new sensitive functions are not SECURITY INVOKER accidentally", "SELECT count(*) FROM pg_proc WHERE oid IN ('public.dea_provision_monthly_control(date)'::regprocedure,'public.dea_monthly_reopen_authenticated(date,text)'::regprocedure) AND prosecdef", 2)
print("INFO default_privileges", sql("SELECT coalesce(json_agg(json_build_object('owner',r.rolname,'acl',d.defaclacl)),'[]') FROM pg_default_acl d JOIN pg_roles r ON r.oid=d.defaclrole WHERE d.defaclobjtype='r'"))
for role in ["anon", "authenticated", "service_role", "dea_monthly_executor"]:
    check(f"no effective TRUNCATE privilege remains for {role}", f"SELECT count(*) FROM unnest(ARRAY[{','.join(repr(t) for t in PROTECTED)}]::text[]) t WHERE has_table_privilege('{role}','public.'||t,'TRUNCATE')", 0)

if args.empty:
    check("migration itself created no controls", "SELECT count(*) FROM monthly_closures", 0)
    for table in PROTECTED:
        for role in ["service_role", "dea_monthly_executor"]:
            check(f"empty {table}: {role} TRUNCATE rejected", f"SET ROLE {role}; TRUNCATE public.{table}", fail="TRUNCATE proibido")
            check(f"empty {table}: still empty after {role}", f"SELECT count(*) FROM public.{table}", 0)
    check("empty multi-table TRUNCATE rejected", "SET ROLE service_role; TRUNCATE public.monthly_snapshots,public.monthly_snapshot_players", fail="TRUNCATE proibido")
    check("empty CASCADE TRUNCATE rejected", "SET ROLE service_role; TRUNCATE public.monthly_snapshots CASCADE", fail="TRUNCATE proibido")
    print(f"PASS: {len(passed)} additive checks (empty schema)")
    raise SystemExit(0)

# Populated v6 fixture produced by the unmodified baseline suite.
check("baseline left an official closed version", "SELECT status='closed' AND current_version>=1 AND current_snapshot_id IS NOT NULL FROM monthly_closures WHERE period_month='2026-09-01'", "t")
initial_sid = sql("SELECT current_snapshot_id FROM monthly_closures WHERE period_month='2026-09-01'")
initial_version = int(sql("SELECT current_version FROM monthly_closures WHERE period_month='2026-09-01'"))
initial_counts = snapshot_counts()
for table in PROTECTED:
    before = sql(f"SELECT count(*) FROM public.{table}")
    check(f"populated {table}: service_role TRUNCATE rejected", f"SET ROLE service_role; TRUNCATE public.{table}", fail="TRUNCATE proibido")
    check(f"populated {table}: contents preserved", f"SELECT count(*) FROM public.{table}", before)
for table in MONTHLY:
    before = sql(f"SELECT count(*) FROM public.{table}")
    check(f"populated {table}: executor TRUNCATE rejected", f"SET ROLE dea_monthly_executor; TRUNCATE public.{table}", fail="TRUNCATE proibido")
    check(f"populated {table}: executor contents preserved", f"SELECT count(*) FROM public.{table}", before)
check("populated multi-table TRUNCATE rejected", "SET ROLE service_role; TRUNCATE public.monthly_snapshots,public.monthly_snapshot_players,public.monthly_closure_history", fail="TRUNCATE proibido")
check("populated CASCADE TRUNCATE rejected", "SET ROLE service_role; TRUNCATE public.monthly_snapshots CASCADE", fail="TRUNCATE proibido")
check("table owner is also stopped by the trigger", "TRUNCATE public.monthly_snapshots", fail="TRUNCATE proibido")
check("snapshots intact after owner attempt", "SELECT count(*) FROM monthly_snapshots", initial_version)
# Inherited privilege can restore the ACL right, but never bypass the statement trigger.
sql("CREATE ROLE dea_test_truncate_parent NOLOGIN; GRANT TRUNCATE ON public.monthly_snapshots TO dea_test_truncate_parent; GRANT dea_test_truncate_parent TO service_role")
check("inherited TRUNCATE privilege is visible in the artificial threat case", "SELECT has_table_privilege('service_role','public.monthly_snapshots','TRUNCATE')", "t")
check("inherited privilege still cannot TRUNCATE", "SET ROLE service_role; TRUNCATE public.monthly_snapshots", fail="TRUNCATE proibido")
sql("REVOKE dea_test_truncate_parent FROM service_role; DROP ROLE dea_test_truncate_parent")
check("artificial inherited grant removed", "SELECT count(*) FROM pg_roles WHERE rolname='dea_test_truncate_parent'", 0)

# Privacy: exact Front 1 projections work; table wildcards and sensitive columns do not.
for role in ["anon", "authenticated"]:
    for col in ["source_fingerprint","payload_hash","approval_id","generated_by","approved_by","approved_at","created_at"]:
        check(f"privacy {role}: {col} denied", f"SET ROLE {role}; SELECT {col} FROM monthly_snapshots LIMIT 1", fail="permission denied")
    check(f"privacy {role}: source_revision denied", f"SET ROLE {role}; SELECT source_revision FROM monthly_snapshot_sessions LIMIT 1", fail="permission denied")
    check(f"privacy {role}: wildcard header denied", f"SET ROLE {role}; SELECT * FROM monthly_snapshots LIMIT 1", fail="permission denied")
    check(f"privacy {role}: public header projection works", f"SET ROLE {role}; SELECT count(*) FROM (SELECT id,period_month,version,stats_version,period_label,total_nights,total_maps,total_rounds,total_players,total_kills,total_team_kills,total_captures,total_capblocks,total_conquests FROM monthly_snapshots) p", initial_version)
    check(f"privacy {role}: public session projection works", f"SET ROLE {role}; SELECT count(*) FROM (SELECT snapshot_id,game_session_id,game_date,position FROM monthly_snapshot_sessions) p", 2)
    check(f"privacy {role}: monthly_public_status works", f"SET ROLE {role}; SELECT status||':'||current_version FROM monthly_public_status WHERE period_month='2026-09-01'", f"closed:{initial_version}")
check("privacy view exposes exactly four reviewed columns", "SELECT string_agg(column_name,',' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name='monthly_public_status'", "period_month,status,current_version,closed_at")
check("service_role retains administrative header reads", "SET ROLE service_role; SELECT count(*) FROM (SELECT source_fingerprint,payload_hash,approval_id,generated_by,approved_by FROM monthly_snapshots) p", initial_version)
check("executor retains internal header reads", "SET ROLE dea_monthly_executor; SELECT count(*) FROM (SELECT source_fingerprint,payload_hash,approval_id,generated_by,approved_by FROM monthly_snapshots) p", initial_version)
check("authenticated admin also cannot bypass column ACL directly", as_auth(A,"SELECT payload_hash FROM monthly_snapshots LIMIT 1"), fail="permission denied")

# Provisioning: admin/non-admin/anon, validation, existing states, idempotency and audit atomicity.
created = json.loads(sql(provision("2025-02-01")).splitlines()[-1])
assert created == {"month":"2025-02","result":"created","status":"open","currentVersion":0}, created
passed.append("provision admin creates canonical open/0 control"); print("PASS", passed[-1])
check("provisioned control has no current snapshot", "SELECT current_snapshot_id IS NULL AND closed_at IS NULL AND reopened_at IS NULL FROM monthly_closures WHERE period_month='2025-02-01'", "t")
check("provision audit actor and operation recorded", f"SELECT operation='control_provisioned' AND actor_user_id='{A}' AND snapshot_id IS NULL FROM monthly_closure_history WHERE period_month='2025-02-01' ORDER BY created_at DESC LIMIT 1", "t")
existing = json.loads(sql(provision("2025-02-01")).splitlines()[-1])
assert existing["result"] == "existing" and existing["status"] == "open", existing
passed.append("provision repeat is idempotent and reports existing"); print("PASS", passed[-1])
check("repeat preserved one control", "SELECT count(*) FROM monthly_closures WHERE period_month='2025-02-01'", 1)
check("repeat audited without mutating control", "SELECT count(*) FROM monthly_closure_history WHERE period_month='2025-02-01' AND operation='control_provision_existing'", 1)
check("non-admin provision rejected", provision("2031-03-01",NA), fail="Administrador autenticado obrigatório")
check("unauthenticated provision rejected", provision("2031-03-01",None), fail="Administrador autenticado obrigatório")
check("anon cannot execute provision even with forged JWT", "SET ROLE anon; SELECT set_config('request.jwt.claim.sub','"+A+"',true); SELECT public.dea_provision_monthly_control('2031-03-01')", fail="permission denied")
check("service_role cannot execute user-bound provision", "SET ROLE service_role; SELECT public.dea_provision_monthly_control('2031-03-01')", fail="permission denied")
check("non-canonical month rejected", provision("2031-03-15"), fail="Período inválido")
check("NULL month rejected", as_auth(A,"SELECT public.dea_provision_monthly_control(NULL::date)"), fail="Período inválido")
check("rejected provisions created nothing", "SELECT count(*) FROM monthly_closures WHERE period_month='2031-03-01'", 0)
closed_before = sql("SELECT status||':'||current_version||':'||current_snapshot_id FROM monthly_closures WHERE period_month='2026-09-01'")
closed_existing = json.loads(sql(provision("2026-09-01")).splitlines()[-1])
assert closed_existing["result"] == "existing" and closed_existing["status"] == "closed", closed_existing
passed.append("provision never converts closed to open"); print("PASS", passed[-1])
check("closed control byte-level state fields preserved", "SELECT status||':'||current_version||':'||current_snapshot_id FROM monthly_closures WHERE period_month='2026-09-01'", closed_before)
# Forced audit failure rolls back both control and audit.
sql("CREATE TRIGGER test_audit_failure BEFORE INSERT ON monthly_closure_history FOR EACH ROW EXECUTE FUNCTION improvement_history_append_only()")
check("audit failure rejects provisioning", provision("2031-02-01"), fail="Append only")
sql("DROP TRIGGER test_audit_failure ON monthly_closure_history")
check("audit failure rolled back the new control", "SELECT count(*) FROM monthly_closures WHERE period_month='2031-02-01'", 0)
check("direct authenticated INSERT remains denied", as_auth(A,"INSERT INTO monthly_closures(period_month) VALUES('2031-02-01')"), fail="permission denied")
check("direct service_role INSERT cannot bypass flow", "SET ROLE service_role; INSERT INTO monthly_closures(period_month) VALUES('2031-02-01')", fail="Transição mensal apenas")

# Two independent concurrent calls: exactly one creation; the other preserves and audits existing.
def concurrent_provisions():
    procs = [subprocess.Popen(BASE+["-c",f"BEGIN; {provision('2031-01-01')}; SELECT pg_sleep(1); COMMIT"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE) for _ in range(2)]
    results = []
    for p in procs:
        out,err=p.communicate(timeout=20); assert p.returncode==0,err
        results.append(json.loads(out.strip().splitlines()[-2] if out.strip().splitlines()[-1]=="COMMIT" else out.strip().splitlines()[-1]))
    return results
race_results = concurrent_provisions()
assert sorted(r["result"] for r in race_results) == ["created","existing"], race_results
passed.append("concurrent provisioning yields one created + one existing"); print("PASS", passed[-1])
check("concurrent provisioning stored one control", "SELECT count(*) FROM monthly_closures WHERE period_month='2031-01-01'", 1)
check("concurrent provisioning stored two audit decisions", "SELECT count(*) FROM monthly_closure_history WHERE period_month='2031-01-01' AND operation IN ('control_provisioned','control_provision_existing')", 2)

# Reopening identity, transition, audit and version preservation.
check("legacy p_actor RPC denied to service_role", f"SET ROLE service_role; SELECT public.dea_monthly_reopen('2026-09-01','{A}','forged')", fail="permission denied")
check("legacy p_actor RPC denied to authenticated admin", as_auth(A,f"SELECT public.dea_monthly_reopen('2026-09-01','{NA}','forged')"), fail="permission denied")
check("new reopen denied to anon even with forged JWT", "SET ROLE anon; SELECT set_config('request.jwt.claim.sub','"+A+"',true); SELECT public.dea_monthly_reopen_authenticated('2026-09-01','forged')", fail="permission denied")
check("new reopen denied to service_role", "SET ROLE service_role; SELECT public.dea_monthly_reopen_authenticated('2026-09-01','forged')", fail="permission denied")
check("new reopen requires authentication", reopen(actor=None), fail="Administrador autenticado obrigatório")
check("new reopen rejects non-admin", reopen(actor=NA), fail="Administrador autenticado obrigatório")
check("new reopen rejects blank reason", reopen(reason="   "), fail="Justificativa obrigatória")
check("new reopen rejects non-canonical month", reopen(month="2026-09-15"), fail="Período inválido")
check("actor parameter cannot be injected into the new signature", as_auth(A,f"SELECT public.dea_monthly_reopen_authenticated('2026-09-01','forged','{NA}'::uuid)"), fail="does not exist")
sql("CREATE TRIGGER test_audit_failure BEFORE INSERT ON monthly_closure_history FOR EACH ROW EXECUTE FUNCTION improvement_history_append_only()")
check("reopen audit failure aborts transition", reopen(), fail="Append only")
sql("DROP TRIGGER test_audit_failure ON monthly_closure_history")
check("failed reopen leaves month closed", "SELECT status='closed' FROM monthly_closures WHERE period_month='2026-09-01'", "t")
counts_before_reopen = snapshot_counts()
sql(reopen(reason="Reabertura artificial com ator da sessão"))
check("authenticated reopen transitions closed to reopened", f"SELECT status='reopened' AND reopened_by='{A}' AND reopen_reason='Reabertura artificial com ator da sessão' FROM monthly_closures WHERE period_month='2026-09-01'", "t")
check("reopen preserves current version and snapshot", f"SELECT current_version={initial_version} AND current_snapshot_id='{initial_sid}' FROM monthly_closures WHERE period_month='2026-09-01'", "t")
check("reopen preserves every snapshot/relational row", "SELECT 1", 1)
assert snapshot_counts() == counts_before_reopen
check("reopen audit actor is the JWT admin", f"SELECT operation='reopened' AND actor_user_id='{A}' AND snapshot_id='{initial_sid}' FROM monthly_closure_history WHERE period_month='2026-09-01' ORDER BY created_at DESC LIMIT 1", "t")
check("reopen does not reopen nights", "SELECT count(*) FROM game_session_closures WHERE status<>'closed'", 0)
check("repeated reopen is rejected", reopen(), fail="Mês não está fechado")
reopened_existing = json.loads(sql(provision("2026-09-01")).splitlines()[-1])
assert reopened_existing["result"] == "existing" and reopened_existing["status"] == "reopened", reopened_existing
passed.append("provision never converts reopened to open"); print("PASS", passed[-1])

# Rebuild the already verified artificial payload from the current snapshot for a post-additive publication race.
def approval_and_payload():
    header = json.loads(sql(f"SELECT jsonb_build_object('period_label',period_label,'total_nights',total_nights,'total_maps',total_maps,'total_rounds',total_rounds,'total_players',total_players,'total_kills',total_kills,'total_team_kills',total_team_kills,'total_captures',total_captures,'total_capblocks',total_capblocks,'total_conquests',total_conquests) FROM monthly_snapshots WHERE id='{initial_sid}'"))
    rows = {}
    for table in MONTHLY[2:12]:
        rows[table] = json.loads(sql(f"SELECT coalesce(jsonb_agg(to_jsonb(t)-'snapshot_id'),'[]'::jsonb) FROM (SELECT * FROM {table} WHERE snapshot_id='{initial_sid}') t"))
    fingerprint = sql(f"SELECT source_fingerprint FROM monthly_snapshots WHERE id='{initial_sid}'")
    seen_hash = sql(f"SELECT public.dea_month_payload_hash({lit(header)},{lit(rows)})")
    approval = sql(f"SET ROLE service_role; SELECT public.dea_approve_month_preview('2026-09-01','{A}','{fingerprint}','{seen_hash}',{lit(header)},{lit(rows)})").splitlines()[-1]
    return approval,header,rows
approval, header, rows = approval_and_payload()
publish = f"BEGIN; SET ROLE service_role; SELECT public.dea_publish_month('2026-09-01','{A}','{approval}',{lit(header)},{lit(rows)}); SELECT pg_sleep(1.2); COMMIT"
p = subprocess.Popen(BASE+["-c",publish],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
time.sleep(.25)
t0=time.monotonic(); blocked=run(reopen(reason="Corrida artificial com publicação")); elapsed=time.monotonic()-t0
out,err=p.communicate(timeout=30)
assert p.returncode==0,(out,err)
assert blocked.returncode!=0 and "Mês não está fechado" in blocked.stderr and elapsed>.5,(elapsed,blocked.stderr)
passed.append("publication first serializes reopen; reopen then rejects closed state"); print("PASS",passed[-1])
check("post-additive legitimate publication created next version", f"SELECT status='closed' AND current_version={initial_version+1} FROM monthly_closures WHERE period_month='2026-09-01'", "t")
check("publication preserved all previous snapshot versions", "SELECT count(*) FROM monthly_snapshots", initial_version+1)
check("closed month still blocks night reopening", f"SET ROLE service_role; UPDATE game_session_closures SET status='reopened',reopened_by='{A}',reopen_reason='ordem inválida' WHERE game_session_id=(SELECT game_session_id FROM game_session_closures LIMIT 1)", fail="Mês fechado")
# A fresh authenticated reopen still works after publication.
sql(reopen(reason="Reabertura artificial após publicação"))
check("reopen remains legitimate after publication", f"SELECT status='reopened' AND current_version={initial_version+1} FROM monthly_closures WHERE period_month='2026-09-01'", "t")
check("no automatic backfill for protected historical months", "SELECT count(*) FROM monthly_closures WHERE period_month IN ('2026-06-01','2026-07-01','2026-08-01','2026-10-01')", 0)
print(f"PASS: {len(passed)} additive checks (populated schema, concurrency, privacy, regression)")
