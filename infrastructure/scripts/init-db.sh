#!/bin/bash
set -e

echo "=== ValueTrack Database Initialization ==="

# Wait for PostgreSQL to be ready
until pg_isready -h "${PGHOST:-localhost}" -p "${PGPORT:-5432}" -U "${PGUSER:-valuetrack}"; do
  echo "Waiting for PostgreSQL..."
  sleep 2
done

echo "PostgreSQL is ready."

# Run Drizzle migrations
echo "Running database migrations..."
cd /app
npx drizzle-kit migrate

echo "=== Database initialization complete ==="
