const { Pool } = require('pg');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const sqlFile = fs.readFileSync(
  path.resolve(__dirname, '../src/database/migrations/0007_even_jack_murdock.sql'),
  'utf8',
);

const statements = sqlFile
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter(Boolean);

async function main() {
  const client = await pool.connect();
  try {
    for (const stmt of statements) {
      console.log('Running:', stmt.substring(0, 80) + '...');
      try {
        await client.query(stmt);
        console.log('  OK');
      } catch (err) {
        if (err.message.includes('already exists')) {
          console.log('  SKIPPED (already exists)');
        } else {
          throw err;
        }
      }
    }
    // Insert hash into drizzle tracking table
    const hash = crypto.createHash('sha256').update(sqlFile).digest('hex');
    await client.query(
      'INSERT INTO "drizzle"."__drizzle_migrations" (hash, created_at) VALUES ($1, $2)',
      [hash, 1773623164644],
    );
    console.log('\nMigration 0007 applied successfully!');
  } catch (err) {
    console.error('Failed:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
