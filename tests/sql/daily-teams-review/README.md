# Daily team SQL review

Run from the project root:

```sh
python3 -m pip install --target /tmp/dea-sql-review-libs duckdb==2.0.0 pglast==8.8
bunx vitest run src/lib/dea/snapshots.noncombat.test.ts
```

The Python helper parses PostgreSQL SQL/PLpgSQL, extracts four validation
SELECTs plus the diagnostic CTEs from the pending v2 proposal, and runs them
against Pandas relations registered with in-memory DuckDB. No CREATE, INSERT,
UPDATE, DELETE, RPC or migration is executed. PostgreSQL enum casts become
VARCHAR only in the query adapter; actual enum compatibility is inspected
against the versioned schema. DuckDB requires one explicit cast-column alias.

This is artificial query-parity evidence, not PostgreSQL transactional,
trigger, permission, concurrent-operation or hosted-schema certification.