require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Client } = require('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const r = await c.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name='product_listings' ORDER BY ordinal_position",
  );
  console.log('product_listings columns:');
  r.rows.forEach((row) => console.log(' ', row.column_name));

  const r2 = await c.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name='discovered_products' ORDER BY ordinal_position",
  );
  console.log('\ndiscovered_products columns:');
  r2.rows.forEach((row) => console.log(' ', row.column_name));

  await c.end();
})();
