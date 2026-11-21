#!/usr/bin/env bash
# Runs the Jax red team against a throwaway local copy. Never touches the live server.
set -u
cd "$(dirname "$0")/.."
DB_NAME=jaxredteam
if ! psql "postgres://t:t@localhost/$DB_NAME" -c 'select 1' >/dev/null 2>&1; then
  # Local Postgres: make a test user and database if they don't exist yet.
  (service postgresql start || pg_ctlcluster 16 main start) >/dev/null 2>&1 || true
  su postgres -c "psql -tc \"SELECT 1 FROM pg_roles WHERE rolname='t'\" | grep -q 1 || psql -c \"CREATE ROLE t LOGIN PASSWORD 't' SUPERUSER\"" >/dev/null
  su postgres -c "psql -tc \"SELECT 1 FROM pg_database WHERE datname='$DB_NAME'\" | grep -q 1 || createdb -O t $DB_NAME" >/dev/null
fi
[ -d node_modules ] || npm install --no-audit --no-fund >/dev/null
node redteam/attack.mjs
