require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  const client = await pool.connect();

  const dist = await client.query(`
    SELECT c.category_name, COUNT(*) AS count
    FROM products p
    JOIN categories c ON c.category_id = p.category_id
    GROUP BY c.category_name
    ORDER BY count DESC
  `);
  let total = 0;
  console.log('=== Category Distribution ===');
  dist.rows.forEach((r) => {
    console.log(`  ${r.category_name}: ${r.count}`);
    total += parseInt(r.count);
  });
  console.log(`  ---\n  TOTAL: ${total}`);

  const catCount = await client.query('SELECT COUNT(*) FROM categories');
  console.log(`  Categories: ${catCount.rows[0].count}`);

  client.release();
  await pool.end();
})();
