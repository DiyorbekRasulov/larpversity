#!/usr/bin/env bash
# Builds a throwaway database from the migrations and seed, then checks the
# spaced review rules. Uses the usual PG* environment variables.
set -euo pipefail
cd "$(dirname "$0")/../.."

DB=larpversity_test
run() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

run -d postgres -c "drop database if exists $DB" -c "create database $DB"
run -d $DB -f supabase/tests/supabase-stub.sql

# Everything before spaced review, then old answers, then the migration that
# has to turn those answers into a schedule.
for file in supabase/migrations/*.sql; do
  if [[ $file == *_spaced_review.sql ]]; then
    run -d $DB -f supabase/seed.sql
    run -d $DB -f supabase/tests/old-answers.sql
  fi
  run -d $DB -f "$file"
done

run -d $DB -f supabase/tests/spaced-review.sql
run -d postgres -c "drop database $DB"
echo "Database checks passed."
