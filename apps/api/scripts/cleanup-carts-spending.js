/**
 * Cleanup script: truncate all cart, cart_items, spending_transactions, and spending_items rows.
 * Run this BEFORE applying the schema migration that adds the unique constraint on carts.user_id.
 *
 * Usage: node apps/api/scripts/cleanup-carts-spending.js
 */

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Delete in FK-safe order (children first)
    const r1 = await client.query('DELETE FROM spending_items');
    console.log(`Deleted ${r1.rowCount} spending_items rows`);

    const r2 = await client.query('DELETE FROM spending_transactions');
    console.log(`Deleted ${r2.rowCount} spending_transactions rows`);

    const r3 = await client.query('DELETE FROM cart_items');
    console.log(`Deleted ${r3.rowCount} cart_items rows`);

    const r4 = await client.query('DELETE FROM carts');
    console.log(`Deleted ${r4.rowCount} carts rows`);

    await client.query('COMMIT');
    console.log('Cleanup complete');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Cleanup failed, rolled back:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
