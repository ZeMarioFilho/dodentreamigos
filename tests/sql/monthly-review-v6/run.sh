#!/bin/sh
# Rebuilds the isolated v6 database (fixture schema + full v6 migration in one transaction) and runs the targeted checks. Never production.
set -e
P="psql -h ${PGSOCK:-/tmp/v4} -p ${PGPORT_V4:-55440} -U lovable"
$P -d postgres -q -c "DROP DATABASE IF EXISTS dea_v6" -c "DROP ROLE IF EXISTS dea_monthly_executor" -c "CREATE DATABASE dea_v6"
$P -d dea_v6 -v ON_ERROR_STOP=1 -qf "$(dirname "$0")/fixture.sql" >/dev/null
$P -d dea_v6 -v ON_ERROR_STOP=1 -1 -qf "${MIGRATION:-/tmp/v6/v6.sql}"
PGDB=dea_v6 python3 "$(dirname "$0")/test_v6.py"
