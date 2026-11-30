#!/bin/bash
set -euo pipefail
# Never inherit ambient database settings: only the fresh local socket is used.
unset PGHOST PGHOSTADDR PGPORT PGUSER PGPASSWORD PGDATABASE PGSERVICE PGSERVICEFILE PGPASSFILE PGSSLMODE PGOPTIONS DATABASE_URL SUPABASE_DB_URL
OWNER=${DEA_LOCAL_OWNER:-local_owner}
ROOT=$(pwd)
WORK=$(mktemp -d /tmp/dea-daily-v3.XXXXXX)
OUT=${DEA_TEST_OUTPUT:-/tmp/dea-daily-v3-evidence}
mkdir -p "$OUT" "$WORK/socket"
chown -R 1000:1000 "$WORK"
runpg() { setpriv --reuid=1000 --regid=1000 --clear-groups "$@"; }
on_error() {
  local code=$?
  echo "Execution incomplete: infrastructure failure (exit $code, line $1)" | tee -a "$OUT/runner-error.log"
  printf '{"completed":false,"infrastructureError":"shell infrastructure failure","exitCode":2}\n' >"$OUT/shell-summary.json"
  exit 2
}
trap 'on_error $LINENO' ERR
cleanup() {
  runpg pg_ctl -D "$WORK/data" -m fast stop >>"$OUT/cleanup.log" 2>&1 || true
  cp "$WORK/postgres.log" "$OUT/postgres.log" 2>/dev/null || true
  rm -rf "$WORK"
  echo "Cluster removed: $WORK" >>"$OUT/cleanup.log"
}
trap cleanup EXIT
runpg initdb -D "$WORK/data" -U "$OWNER" -A trust --no-locale --encoding=UTF8 >"$OUT/initdb.log"
printf "listen_addresses = ''\nunix_socket_directories = '%s'\nport = 55489\nlog_statement = 'all'\n" "$WORK/socket" >>"$WORK/data/postgresql.conf"
runpg pg_ctl -D "$WORK/data" -l "$WORK/postgres.log" start >"$OUT/start.log"
# Every connection specifies the fresh socket and database, ignoring ambient PG config.
P=(psql -X -h "$WORK/socket" -p 55489 -U "$OWNER" -d postgres -v ON_ERROR_STOP=1)
"${P[@]}" -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS" -c "CREATE DATABASE dea_daily_v3" >"$OUT/roles.log"
export DEA_LOCAL_SOCKET="$WORK/socket" DEA_TEST_OUTPUT="$OUT" DEA_LOCAL_OWNER="$OWNER"
code=0
bun tests/sql/daily-v3/suite.ts >"$OUT/suite.log" 2>&1 || code=$?
cat "$OUT/suite.log"
exit "$code"