#!/bin/sh
# Rebuilds the isolated v5 database (fixture schema + full v5 migration in one transaction) and runs the targeted checks. Never production.
set -e
P="psql -h ${PGSOCK:-/tmp/v4} -p ${PGPORT_V4:-55440} -U lovable"
$P -d postgres -q -c "DROP DATABASE IF EXISTS dea_v5" -c "DROP ROLE IF EXISTS dea_monthly_executor" -c "CREATE DATABASE dea_v5"
$P -d dea_v5 -v ON_ERROR_STOP=1 -qf "$(dirname "$0")/fixture.sql" >/dev/null
$P -d dea_v5 -v ON_ERROR_STOP=1 -1 -qf "${MIGRATION:-/tmp/v5/v5.sql}"
PGDB=dea_v5 python3 "$(dirname "$0")/test_v5.py"
