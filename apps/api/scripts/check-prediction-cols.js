require('dotenv').config({ path: '../../.env' });
const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL });

p.query(
  "SELECT column_name FROM information_schema.columns WHERE table_name='price_predictions' ORDER BY ordinal_position",
)
  .then((r) => {
    console.log('price_predictions columns:');
    r.rows.forEach((row) => console.log(' -', row.column_name));
    console.log('Total:', r.rows.length, 'columns');
    const has_base = r.rows.some((x) => x.column_name === 'base_price');
    console.log('Migration applied:', has_base ? 'YES' : 'NO (need to run migration 0008)');
    return p.end();
  })
  .catch((e) => {
    console.error(e.message);
    p.end();
  });
