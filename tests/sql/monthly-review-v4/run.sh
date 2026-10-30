#!/bin/sh
# Rebuilds the isolated v4 database from the fixture schema and the full v4 migration, then runs the targeted checks.
set -e
P="psql -h ${PGSOCK:-/tmp/v4} -p ${PGPORT_V4:-55440} -U lovable"
$P -d postgres -q -c "DROP DATABASE IF EXISTS dea_v4" -c "DROP ROLE IF EXISTS dea_monthly_executor" -c "CREATE DATABASE dea_v4"
$P -d dea_v4 -v ON_ERROR_STOP=1 -qf "${FIXTURE:-$(dirname "$0")/fixture.sql}" >/dev/null
$P -d dea_v4 -v ON_ERROR_STOP=1 -1 -qf "${MIGRATION:-/mnt/documents/DEA_Etapa2_Migration_Mensal_Revisada_v4.sql}"
python3 "$(dirname "$0")/test_v4.py"
