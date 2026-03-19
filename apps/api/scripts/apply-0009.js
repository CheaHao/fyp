/**
 * Migration 0009: Add opening_hours column to stores table.
 *
 * Usage: node apps/api/scripts/apply-0009.js
 */
const { Client } = require('pg');

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await client.connect();

  try {
    const { rows } = await client.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'stores' AND column_name = 'opening_hours'
    `);

    if (rows.length === 0) {
      await client.query('ALTER TABLE "stores" ADD COLUMN "opening_hours" text');
      console.log('Added opening_hours column to stores table.');
    } else {
      console.log('opening_hours column already exists, skipping.');
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
