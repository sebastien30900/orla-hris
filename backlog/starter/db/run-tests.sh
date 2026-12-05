#!/usr/bin/env bash
# Recreates a test database, applies the migrations, the seed and the SQL tests.
# Usage: PGHOST=localhost PGPORT=5432 PGUSER=postgres ./db/run-tests.sh
set -euo pipefail
cd "$(dirname "$0")"
export PGOPTIONS='-c client_min_messages=warning'
DB=${TEST_DB:-vela_test}
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in migrations/*.sql seed/orfeo.sql tests/*.sql; do
  psql -q -d "$DB" -v ON_ERROR_STOP=1 -f "$f" > /dev/null
  echo "ok  $f"
done
