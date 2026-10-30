#!/bin/sh
# v3 regression (145 checks) on v6. The original /tmp v3 bootstrap was lost with the sandbox restart, so the base schema is the
# isolated fixture dump (pre-monthly production-shaped schema incl. daily security). Never production.
set -e
D=$(dirname "$0")
P="psql -h /tmp/dea-etapa2/socket -p 55439 -U lovable -v ON_ERROR_STOP=1"
$P -d postgres -q -c "DROP DATABASE IF EXISTS dea_v6_reg" -c "DROP ROLE IF EXISTS dea_monthly_executor" -c "CREATE DATABASE dea_v6_reg"
$P -d dea_v6_reg -qf $D/../fixture.sql >/dev/null
$P -d dea_v6_reg -1 -qf "${MIGRATION:-/tmp/v6/v6.sql}"
python3 $D/test_revision.py && python3 $D/test_extra.py && python3 $D/test_links.py
