#!/bin/sh
# v3 regression (145 checks) adapted to v5: rebuilds dea_v5_reg on the isolated etapa2 cluster, applies daily security + full v5. Never production.
set -e
D=$(dirname "$0")
P="psql -h /tmp/dea-etapa2/socket -p 55439 -U lovable -v ON_ERROR_STOP=1"
$P -d postgres -q -c "DROP DATABASE IF EXISTS dea_monthly_v3" -c "DROP DATABASE IF EXISTS dea_v5_reg" -c "DROP ROLE IF EXISTS dea_monthly_executor" -c "CREATE DATABASE dea_v5_reg"
$P -d dea_v5_reg -qf /tmp/dea-monthly-v3/bootstrap.sql >/dev/null
# v4/v5 reconcile map occurrences: the v3 bootstrap lacked this production column.
$P -d dea_v5_reg -qc "ALTER TABLE public.map_sessions ADD COLUMN IF NOT EXISTS map_id uuid"
$P -d dea_v5_reg -qc "CREATE TYPE stats_team AS ENUM('allies','axis'); CREATE TYPE stats_team_scope AS ENUM('allies','axis','total'); CREATE TYPE stats_result AS ENUM('win','loss','draw');"
$P -d dea_v5_reg -qf /tmp/dea-monthly-v3/daily-schema.sql >/dev/null
$P -d dea_v5_reg -qf /dev-server/supabase/migrations/20261030151404_bd1962e4-fcaf-4ff5-b49a-db6911a50249.sql >/dev/null
$P -d dea_v5_reg -1 -qf "${MIGRATION:-/tmp/v5/v5.sql}"
python3 $D/test_revision.py && python3 $D/test_extra.py && python3 $D/test_links.py
