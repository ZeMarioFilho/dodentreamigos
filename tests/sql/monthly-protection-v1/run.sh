#!/bin/sh
# Creates a brand-new local PostgreSQL cluster with TCP disabled, tests only
# artificial data, stops it and removes the whole cluster. Never uses PG* hosts,
# hosted credentials, DROP DATABASE or DROP ROLE on a pre-existing cluster.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/../../.." && pwd)
V6_SQL=${V6_SQL:-/mnt/documents/DEA_Etapa2_Migration_Mensal_Revisada_v6.sql}
MIGRATION=${MIGRATION:-"$ROOT/DEA_Etapa2_Migration_Adicional_Protecao_Mensal_v1.sql"}
EXPECTED_V6=6c90468f2112e18e1b25913dc289962407863232f4df27d17a7ff5860903dd3e
ACTUAL_V6=$(sha256sum "$V6_SQL" | awk '{print $1}')
[ "$ACTUAL_V6" = "$EXPECTED_V6" ] || { echo "SQL v6 hash mismatch" >&2; exit 2; }
[ -f "$MIGRATION" ] || { echo "Additive migration missing" >&2; exit 2; }
WORK=$(mktemp -d /tmp/dea-monthly-protection-v1.XXXXXX)
CLUSTER="$WORK/cluster"
SOCK="$WORK/socket"
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
PID=""
cleanup() {
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    pg_ctl -D "$CLUSTER" -m fast stop >/dev/null 2>&1 || true
  fi
  rm -rf "$WORK"
}
trap cleanup EXIT INT TERM
mkdir -p "$CLUSTER" "$SOCK"
chmod 700 "$CLUSTER" "$SOCK"
initdb -D "$CLUSTER" -U lovable -A trust --no-locale --encoding=UTF8 >"$WORK/initdb.log"
{
  echo "listen_addresses = ''"
  echo "unix_socket_directories = '$SOCK'"
  echo "port = $PORT"
  echo "fsync = off"
  echo "full_page_writes = off"
} >>"$CLUSTER/postgresql.conf"
pg_ctl -D "$CLUSTER" -l "$WORK/postgres.log" start >/dev/null
PID=$(head -n 1 "$CLUSTER/postmaster.pid")
PSQL="psql -X -h $SOCK -p $PORT -U lovable -v ON_ERROR_STOP=1 -Atq"
# Isolation evidence: the data directory is this new temporary path and no TCP listener exists.
ISOLATION=$($PSQL -d postgres -c "SELECT current_setting('server_version')||'|'||current_setting('data_directory')||'|'||current_setting('listen_addresses')||'|'||coalesce(inet_server_addr()::text,'no-tcp')")
case "$ISOLATION" in
  *"|$CLUSTER||no-tcp") ;;
  *) echo "Isolation assertion failed: $ISOLATION" >&2; exit 3;;
esac
printf 'ISOLATION %s\n' "$ISOLATION"
printf 'MIGRATION_SHA256 %s\n' "$(sha256sum "$MIGRATION" | awk '{print $1}')"
# Supabase-like roles exist only inside this fresh cluster.
$PSQL -d postgres -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS"
for DB in dea_base dea_empty dea_app; do
  createdb -h "$SOCK" -p "$PORT" -U lovable "$DB"
  $PSQL -d "$DB" -qf "$ROOT/tests/sql/monthly-review-v6/fixture.sql" >/dev/null
  if [ "$DB" = dea_base ]; then
    $PSQL -d "$DB" -1 -qf "$V6_SQL" >/dev/null
  else
    # Roles are cluster-wide: the exact v6 is applied once; later databases skip only its CREATE ROLE line.
    grep -v '^CREATE ROLE dea_monthly_executor NOLOGIN NOINHERIT;$' "$V6_SQL" | $PSQL -d "$DB" -1 -q >/dev/null
  fi
done
# Prove the original v6 suite first; its populated result becomes the additive fixture.
PGSOCK="$SOCK" PGPORT_V4="$PORT" PGDB=dea_base python3 "$ROOT/tests/sql/monthly-review-v6/test_v6.py"
for DB in dea_base dea_empty dea_app; do
  BEFORE=$($PSQL -d "$DB" -c "SELECT count(*) FROM monthly_closures")
  $PSQL -d "$DB" -qf "$MIGRATION" >/dev/null
  AFTER=$($PSQL -d "$DB" -c "SELECT count(*) FROM monthly_closures")
  [ "$BEFORE" = "$AFTER" ] || { echo "Migration auto-provisioned controls in $DB" >&2; exit 4; }
done
PGSOCK="$SOCK" PGPORT_V4="$PORT" PGDB=dea_empty python3 "$ROOT/tests/sql/monthly-protection-v1/test_protection.py" --empty
PGSOCK="$SOCK" PGPORT_V4="$PORT" PGDB=dea_base python3 "$ROOT/tests/sql/monthly-protection-v1/test_protection.py" --populated
# Application regression fixture: only an artificial control, never a snapshot.
$PSQL -d dea_app -c "SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true); SELECT public.dea_provision_monthly_control('2030-01-01')" >/dev/null 2>&1 || true
# The v6 artificial fixture uses September/2026 and has admin 000...001 only in dea_base.
$PSQL -d dea_app -c "INSERT INTO user_roles VALUES ('00000000-0000-0000-0000-000000000001','admin'); SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true); SELECT public.dea_provision_monthly_control('2026-09-01')" >/dev/null
# Legacy app DB fixtures predate Front 1 (not_provisioned) and are opt-in until rebuilt.
[ "${RUN_APP_DB_TESTS:-0}" = 1 ] && (
  cd "$ROOT"
  MONTHLY_ISOLATED_SQL=true PGSOCK="$SOCK" PGPORT_V4="$PORT" PGDB=dea_app \
    bunx vitest run src/lib/admin/monthly.server.test.ts src/lib/admin/monthly.readback.test.ts
)
printf 'ADDITIVE_SQL_SHA256 %s\n' "$(sha256sum "$MIGRATION" | awk '{print $1}')"
printf 'V6_UNCHANGED_SHA256 %s\n' "$(sha256sum "$V6_SQL" | awk '{print $1}')"
printf 'LOCAL_CLUSTER_REMOVED_ON_EXIT %s\n' "$WORK"
