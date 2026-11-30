import { Client } from 'pg';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

/**
 * v3.1-only checks. J: each unexpected owner/privilege/security condition is injected
 * inside a transaction on the installed database and must make the v3.1 block abort.
 * K: full installs in fresh local databases prove the whole script rolls back.
 * Nothing here weakens or repairs privileges outside a rolled-back transaction.
 */
type Ctx = {
  db: Client; q: (sql: string, values?: unknown[]) => Promise<any[]>;
  check: (id: string, fn: () => Promise<unknown>) => Promise<void>;
  sql: string; output: string; owner: string; socket: string; migrations: string[]; v3Path: string; v31Path: string;
};
const fs = [
  'public.dea_diagnostic_updated_at()',
  'public.dea_guard_diagnostic_write()',
  'public.dea_validate_daily_snapshots(uuid,jsonb)',
  'public.dea_replace_daily_snapshots(uuid[],jsonb,jsonb,uuid)',
];
const short = (f: string) => f.slice(7, f.indexOf('('));
const T = 'daily_snapshot_diagnostics';
const assert = (value: unknown, message: string) => { if (!value) throw new Error(message); };

export async function runV31Postconditions(ctx: Ctx) {
  const { db, q, check, sql, output, owner } = ctx;
  const start = sql.indexOf('-- v3.1 postconditions');
  assert(start > 0, 'v3.1 block marker');
  const block31 = sql.slice(start, sql.lastIndexOf('COMMIT;'));
  const block3 = sql.slice(sql.indexOf('DO $$'), start);
  const run = async (text: string) => { try { await db.query(text); return null; } catch (e) { return String(e); } };

  await check('J00-positive', async () => { const error = await run(block31); assert(error === null, String(error)); });

  const cases: [string, string, string][] = [];
  for (const r of ['anon', 'authenticated', 'service_role']) {
    cases.push([`J-maintain-direct-${r}`, `GRANT MAINTAIN ON ${T} TO ${r}`, 'privilégio MAINTAIN inesperado']);
    cases.push([`J-truncate-direct-${r}`, `GRANT TRUNCATE ON ${T} TO ${r}`, 'privilégio TRUNCATE inesperado']);
    cases.push([`J-delete-direct-${r}`, `GRANT DELETE ON ${T} TO ${r}`, 'privilégio DELETE inesperado']);
  }
  cases.push(
    ['J-maintain-public', `GRANT MAINTAIN ON ${T} TO PUBLIC`, 'concedido a PUBLIC'],
    ['J-delete-public', `GRANT DELETE ON ${T} TO PUBLIC`, 'concedido a PUBLIC'],
    ['J-maintain-inherited', `CREATE ROLE j_m NOLOGIN; GRANT MAINTAIN ON ${T} TO j_m; GRANT j_m TO authenticated`, 'privilégio MAINTAIN inesperado'],
    ['J-maintain-setonly', `CREATE ROLE j_ms NOLOGIN; GRANT MAINTAIN ON ${T} TO j_ms; GRANT j_ms TO service_role WITH INHERIT FALSE`, 'via j_ms'],
    ['J-truncate-setonly', `CREATE ROLE j_ts NOLOGIN; GRANT TRUNCATE ON ${T} TO j_ts; GRANT j_ts TO authenticated WITH INHERIT FALSE`, 'via j_ts'],
    ['J-delete-setonly', `CREATE ROLE j_ds NOLOGIN; GRANT DELETE ON ${T} TO j_ds; GRANT j_ds TO anon WITH INHERIT FALSE`, 'via j_ds'],
    ['J-owner-table-service_role', `ALTER TABLE ${T} OWNER TO service_role`, 'owner inesperado de daily_snapshot_diagnostics'],
    ['J-owner-table-other', `CREATE ROLE j_owner NOLOGIN; ALTER TABLE ${T} OWNER TO j_owner`, 'owner inesperado de daily_snapshot_diagnostics'],
    ['J-owner-reachable', `GRANT ${owner} TO authenticated WITH INHERIT FALSE`, 'alcança o owner postgres'],
    ['J-superuser-reachable', 'CREATE ROLE j_su SUPERUSER NOLOGIN; GRANT j_su TO anon WITH INHERIT FALSE', 'alcança superusuário'],
    ['J-exec-service-updated_at', `GRANT EXECUTE ON FUNCTION ${fs[0]} TO service_role`, 'EXECUTE inesperado'],
    ['J-exec-setonly', `CREATE ROLE j_e NOLOGIN; GRANT EXECUTE ON FUNCTION ${fs[2]} TO j_e; GRANT j_e TO authenticated WITH INHERIT FALSE`, 'via j_e'],
    ['J-search-path-reset', `ALTER FUNCTION ${fs[2]} RESET search_path`, 'configuração inesperada'],
  );
  for (const f of fs) {
    const n = short(f);
    cases.push(
      [`J-owner-function-${n}`, `CREATE ROLE j_fo NOLOGIN; ALTER FUNCTION ${f} OWNER TO j_fo`, 'owner inesperado da função'],
      [`J-secdef-${n}`, `ALTER FUNCTION ${f} SECURITY DEFINER`, 'SECURITY DEFINER inesperado'],
      [`J-search-path-${n}`, `ALTER FUNCTION ${f} SET search_path = public, pg_temp`, 'configuração inesperada'],
      [`J-exec-public-${n}`, `GRANT EXECUTE ON FUNCTION ${f} TO PUBLIC`, 'EXECUTE para PUBLIC'],
      [`J-exec-anon-${n}`, `GRANT EXECUTE ON FUNCTION ${f} TO anon`, 'EXECUTE inesperado'],
      [`J-exec-authenticated-${n}`, `GRANT EXECUTE ON FUNCTION ${f} TO authenticated`, 'EXECUTE inesperado'],
    );
  }
  const comparison: Record<string, { v3Detects: boolean; v31Error: string }> = {};
  for (const [id, setup, expected] of cases) await check(id, async () => {
    let v3Error: string | null = null, v31Error: string | null = null;
    await q('BEGIN');
    try {
      await db.query(setup);
      await q('SAVEPOINT original_v3');
      v3Error = await run(block3);
      await q('ROLLBACK TO SAVEPOINT original_v3');
      v31Error = await run(block31);
    } finally { await q('ROLLBACK'); }
    assert(v31Error?.includes(expected), `Expected "${expected}", got ${v31Error ?? 'success'}`);
    const restored = await run(block31);
    assert(restored === null, `State not restored after rollback: ${restored}`);
    comparison[id] = { v3Detects: v3Error !== null, v31Error: v31Error! };
    writeFileSync(`${output}/${id}.json`, JSON.stringify({ setup, expected, v3Error, v31Error, transactionRolledBack: true, restoredBlockPasses: true }, null, 2));
  });
  // The PG<17 branch cannot occur on this server; only the threshold literal is raised in a test copy.
  await check('J-version-branch', async () => {
    const copy = block31.replace("current_setting('server_version_num')::int < 170000", "current_setting('server_version_num')::int < 990000");
    assert(copy !== block31, 'threshold literal');
    const error = await run(copy);
    assert(error?.includes('PostgreSQL 17+ obrigatório'), String(error));
    writeFileSync(`${output}/J-version-branch.json`, JSON.stringify({ note: 'test-only copy with raised threshold', error }, null, 2));
  });
  writeFileSync(`${output}/J-comparison.json`, JSON.stringify(comparison, null, 2));

  // ---- K: full-script installs in fresh databases via psql -f with ON_ERROR_STOP ----
  const baseline = readFileSync('tests/sql/daily-v3/baseline.sql', 'utf8');
  const fingerprint = async (c: Client) => (await c.query(`SELECT jsonb_build_object(
    'relations',(SELECT jsonb_agg(jsonb_build_object('name',c.relname,'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),'acl',c.relacl::text) ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'),
    'functions',(SELECT jsonb_agg(jsonb_build_object('sig',p.oid::regprocedure::text,'owner',pg_get_userbyid(p.proowner),'acl',p.proacl::text,'secdef',p.prosecdef,'config',p.proconfig,'def',md5(pg_get_functiondef(p.oid)))ORDER BY p.oid::regprocedure::text) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'),
    'triggers',(SELECT jsonb_agg(t.tgname||':'||t.tgrelid::regclass::text ORDER BY t.tgname,t.tgrelid) FROM pg_trigger t WHERE NOT t.tgisinternal),
    'policies',(SELECT jsonb_agg(schemaname||'.'||tablename||'.'||policyname ORDER BY schemaname,tablename,policyname) FROM pg_policies)) f`)).rows[0].f;
  let seq = 0;
  async function install(path: string, roles: string, prep: string, user: string, mode: 'psql' | 'session') {
    const name = `dea_k_${++seq}`;
    await db.query(`CREATE DATABASE ${name}`);
    const c = new Client({ host: ctx.socket, port: 55489, user: owner, database: name });
    await c.connect();
    try {
      await c.query(baseline);
      for (const file of ctx.migrations) await c.query(readFileSync(`supabase/migrations/${file}`, 'utf8'));
      await c.query('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role');
      await c.query('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role');
      if (prep) await c.query(prep);
      const before = await fingerprint(c);
      let exitCode: number | null, stderr: string;
      if (mode === 'psql') {
        const result = spawnSync('psql', ['-X', '-q', '-h', ctx.socket, '-p', '55489', '-U', user, '-d', name, '-v', 'ON_ERROR_STOP=1', '-f', path], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '/bin' } });
        exitCode = result.status; stderr = result.stderr;
      } else {
        // Same script through one session: the error leaves an aborted transaction until ROLLBACK.
        let error = ''; try { await c.query(readFileSync(path, 'utf8')); } catch (e) { error = String(e); }
        let aborted = false; try { await c.query('SELECT 1'); } catch (e) { aborted = String(e).includes('current transaction is aborted'); }
        await c.query('ROLLBACK');
        exitCode = error ? (aborted ? 3 : -1) : 0; stderr = error;
      }
      const after = await fingerprint(c);
      const installed = (await c.query(`SELECT to_regclass('public.${T}') IS NOT NULL ok`)).rows[0].ok as boolean;
      return { name, exitCode, stderr, installed, unchanged: JSON.stringify(before) === JSON.stringify(after), before, after };
    } finally { await c.end(); await db.query(`DROP DATABASE ${name}`); void roles; }
  }
  const scenarios: { id: string; roles: string; drop: string; prep: string; user?: string; v31: string | null; v3Fails: boolean; mode?: 'session' }[] = [
    { id: 'K-clean', roles: '', drop: '', prep: '', v31: null, v3Fails: false },
    { id: 'K-maintain-default-inherited', roles: 'CREATE ROLE k_maint NOLOGIN; GRANT k_maint TO authenticated', drop: 'DROP ROLE k_maint', prep: 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT MAINTAIN ON TABLES TO k_maint', v31: 'privilégio MAINTAIN inesperado', v3Fails: false },
    { id: 'K-maintain-default-session', roles: 'CREATE ROLE k_maint NOLOGIN; GRANT k_maint TO authenticated', drop: 'DROP ROLE k_maint', prep: 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT MAINTAIN ON TABLES TO k_maint', v31: 'privilégio MAINTAIN inesperado', v3Fails: false, mode: 'session' },
    { id: 'K-delete-truncate-setonly', roles: 'CREATE ROLE k_del NOLOGIN; GRANT k_del TO service_role WITH INHERIT FALSE', drop: 'DROP ROLE k_del', prep: 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT DELETE, TRUNCATE ON TABLES TO k_del', v31: 'inesperado em daily_snapshot_diagnostics', v3Fails: false },
    { id: 'K-exec-setonly', roles: 'CREATE ROLE k_exec NOLOGIN; GRANT k_exec TO anon WITH INHERIT FALSE', drop: 'DROP ROLE k_exec', prep: 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO k_exec', v31: 'EXECUTE inesperado', v3Fails: false },
    { id: 'K-owner-other-superuser', roles: 'CREATE ROLE k_other_owner LOGIN SUPERUSER', drop: 'DROP ROLE k_other_owner', prep: '', user: 'k_other_owner', v31: 'owner inesperado de daily_snapshot_diagnostics', v3Fails: false },
    { id: 'K-truncate-default-inherited', roles: 'CREATE ROLE k_trunc NOLOGIN; GRANT k_trunc TO authenticated', drop: 'DROP ROLE k_trunc', prep: 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT TRUNCATE ON TABLES TO k_trunc', v31: 'ACL efetiva inesperada', v3Fails: true },
  ];
  for (const s of scenarios) await check(s.id, async () => {
    if (s.roles) await db.query(s.roles);
    try {
      const v31 = await install(ctx.v31Path, s.roles, s.prep, s.user ?? owner, s.mode ?? 'psql');
      const v3 = await install(ctx.v3Path, s.roles, s.prep, s.user ?? owner, s.mode ?? 'psql');
      writeFileSync(`${output}/${s.id}.json`, JSON.stringify({ scenario: s, v31, v3 }, null, 2));
      if (s.v31 === null) {
        assert(v31.exitCode === 0 && v31.installed, `v3.1 clean install failed: ${v31.stderr}`);
      } else {
        assert(v31.exitCode === 3, `v3.1 expected abort, exit ${v31.exitCode}: ${v31.stderr}`);
        assert(v31.stderr.includes(s.v31), `v3.1 expected "${s.v31}", got ${v31.stderr}`);
        assert(!v31.installed && v31.unchanged, 'v3.1 failed install left catalog changes');
      }
      assert(s.v3Fails ? v3.exitCode === 3 && !v3.installed && v3.unchanged : v3.exitCode === 0 && v3.installed, `v3 comparison mismatch: exit ${v3.exitCode} ${v3.stderr}`);
    } finally { if (s.drop) await db.query(s.drop); }
  });
  await check('K-cluster-restored', async () => {
    assert((await q("SELECT count(*) n FROM pg_roles WHERE rolname LIKE 'k\\_%' OR rolname LIKE 'j\\_%'"))[0].n === '0', 'leftover roles');
    assert((await q("SELECT count(*) n FROM pg_database WHERE datname LIKE 'dea\\_k\\_%'"))[0].n === '0', 'leftover databases');
    const error = await run(block31); assert(error === null, String(error));
  });
}
