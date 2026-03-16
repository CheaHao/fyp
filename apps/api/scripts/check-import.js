const { Client } = require('pg');
require('dotenv').config({ path: '../../.env' });

async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const r1 = await c.query(
    "SELECT COUNT(*) as total FROM price_histories WHERE source = 'opendosm'",
  );
  console.log('Total opendosm prices:', r1.rows[0].total);

  const r2 = await c.query(
    "SELECT source_batch_id, COUNT(*) as cnt FROM price_histories WHERE source = 'opendosm' GROUP BY source_batch_id ORDER BY source_batch_id",
  );
  for (const row of r2.rows) {
    console.log('  ' + row.source_batch_id + ': ' + row.cnt);
  }

  const r3 = await c.query(
    "SELECT COUNT(*) as total FROM product_listings WHERE supermarket_id IN (SELECT supermarket_id FROM supermarkets WHERE name = 'OpenDOSM (DOSM)')",
  );
  console.log('Product listings under OpenDOSM:', r3.rows[0].total);

  // Check for any active locks
  const r4 = await c.query(
    "SELECT count(*) as active FROM pg_stat_activity WHERE state != 'idle' AND pid != pg_backend_pid()",
  );
  console.log('Active DB connections:', r4.rows[0].active);

  await c.end();
}

main().catch(console.error);
