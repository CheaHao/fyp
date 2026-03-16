// ─── Bootstrap Drizzle Migration Tracking Table ─────────────────────────────
//
// One-time script to transition from `db:push` to `db:migrate`.
// Creates the Drizzle `__drizzle_migrations` tracking table and inserts
// records for migrations 0000–0006 (already applied via db:push),
// so that `db:migrate` will only run new migrations (0007+).
//
// Usage:  node scripts/bootstrap-migrations.js
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const migrationsDir = path.resolve(__dirname, '../src/database/migrations');

async function main() {
  const client = await pool.connect();
  try {
    // Read the journal
    const journal = JSON.parse(
      fs.readFileSync(path.join(migrationsDir, 'meta', '_journal.json'), 'utf8'),
    );

    // Only bootstrap entries 0–6 (already applied via db:push)
    const alreadyApplied = journal.entries.filter((e) => e.idx <= 6);

    console.log(`Found ${alreadyApplied.length} migrations to mark as applied.`);

    // Create schema + table (same DDL Drizzle uses)
    await client.query('CREATE SCHEMA IF NOT EXISTS "drizzle"');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
        id SERIAL PRIMARY KEY,
        hash text NOT NULL,
        created_at bigint
      )
    `);

    // Check if already bootstrapped
    const existing = await client.query(
      'SELECT count(*)::int AS cnt FROM "drizzle"."__drizzle_migrations"',
    );
    if (existing.rows[0].cnt > 0) {
      console.log('Migration tracking table already has entries — skipping bootstrap.');
      return;
    }

    // Insert a record for each already-applied migration
    for (const entry of alreadyApplied) {
      const sqlFile = fs.readFileSync(path.join(migrationsDir, `${entry.tag}.sql`), 'utf8');
      const hash = crypto.createHash('sha256').update(sqlFile).digest('hex');

      await client.query(
        'INSERT INTO "drizzle"."__drizzle_migrations" (hash, created_at) VALUES ($1, $2)',
        [hash, entry.when],
      );
      console.log(`  ✓ ${entry.tag} (created_at=${entry.when})`);
    }

    console.log('\nBootstrap complete. You can now run `db:migrate` for new migrations.');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
