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

The suite executes 136 checks: A=8, B=56, C=25, D=21, E=12, F=12,
plus two daily closure regression checks. C compares all fields across six
snapshot sets, normalizing numeric(12,4) K/D and excluding generated IDs and
calculated_at. Diagnostic identity/status is compared; reason wording differs
by design. Rollback compares nine full surfaces, including generated metadata.

Built-in PostgreSQL role memberships are not unexpected API-role inheritance;
B21 checks memberships of anon/authenticated/service_role only.

Passing local checks does not certify production schema parity, UI flows,
statistical-engine correctness beyond fixtures, or broad concurrency stress.