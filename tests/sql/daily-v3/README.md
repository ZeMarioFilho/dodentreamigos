# SQL v3 local homologation

Run from project root with PostgreSQL 17 tools, Bun and installed pg package:

```sh
bash tests/sql/daily-v3/run.sh
```

The runner creates a new /tmp cluster under the sandbox user (uid 1000),
disables TCP, connects only via its explicit socket and destroys it on exit.
No Supabase configuration, keys or real data are read. Logs and JSON evidence
default to /tmp/dea-daily-v3-evidence; override with DEA_TEST_OUTPUT.

baseline.sql is a minimal **synthetic** substitute for the unversioned initial
schema. It is not a complete production baseline. Five necessary versioned
migrations are applied unchanged, followed by the hash-pinned v3 proposal.
Neither daily v2 nor monthly v6/additional v1 is applied.

The reviewed suite executes 154 checks: the original 136 plus ownership,
MAINTAIN, negative ACL/owner cases, restrictive deletion and explicit lock
observations. C compares all fields across six
snapshot sets, normalizing numeric(12,4) K/D and excluding generated IDs and
calculated_at. Diagnostic identity/status is compared; reason wording differs
by design. Rollback compares nine full surfaces, including generated metadata.

Built-in PostgreSQL role memberships are not unexpected API-role inheritance;
B21 checks memberships of anon/authenticated/service_role only.

Passing local checks does not certify production schema parity, UI flows,
statistical-engine correctness beyond fixtures, or broad concurrency stress.

EvidenceRunner persists every outcome immediately. Exit codes: 0 completed
without failures, 1 completed with failures, 2 infrastructure/incomplete.
Skipped cases are separate. Run runner self-tests with Vitest; they spawn real
processes with pass/fail/skip/infrastructure fixtures, never a database.
Shell initialization failures emit shell-summary.json; suite failures preserve
summary.json and the original process code. Every exit destroys the cluster.

Concurrency uses pg_stat_activity, pg_blocking_pids and pg_locks with a bounded
observation loop; timing alone never proves blocking. Both clients have a
15-second statement timeout and transactions are rolled back on failure.
Different payloads test two valid internally consistent derived results, not
an independent SQL recomputation of individual event facts.

The v3 hash remains unchanged. Its final DO does not cover MAINTAIN (PG17+),
function ownership/security flags or role capabilities explicitly. Independent
local preflight ownershipGuard rejects these cases; it is NOT deployed by v3.
Do not treat a successful v3 installation as proof of these additional checks.

## v3.1

`DEA_LOCAL_OWNER=postgres DEA_SQL_VARIANT=v3_1 bash tests/sql/daily-v3/run.sh`
runs the same 154 regression checks against the hash-pinned v3.1 (G-v3-maintain-gap
becomes G-v3_1-maintain-detected) plus postconditions-v3_1.ts: J cases inject one
unexpected owner/privilege/security condition inside a rolled-back transaction; K cases
install the full script with psql -f ON_ERROR_STOP in fresh local databases and compare
the public catalog before/after. v3.1 requires owner `postgres`, so run it with that owner.
run.sh unsets ambient PG*/database URL variables before starting.
