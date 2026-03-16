const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  const sms = [
    { id: '872ac28c-035b-4e62-91b6-1be41cecb2c9', name: 'AEON' },
    { id: '84adff98-2239-494d-9691-ac94f8041b48', name: 'Lotus' },
    { id: 'a0363cab-65b1-4d5a-a2f7-bc85db0de296', name: 'Mydin' },
    { id: '3bf3cdaf-ec18-4b8f-95b6-95568f581ee9', name: 'Jaya Grocer' },
  ];
  for (const sm of sms) {
    console.log('\n=== ' + sm.name + ' ===');
    const res = await pool.query(
      'SELECT name, brand, price, category_hint FROM discovered_products WHERE supermarket_id = $1 LIMIT 3',
      [sm.id],
    );
    res.rows.forEach((r) =>
      console.log(
        '  name=' +
          r.name +
          ' | brand=' +
          (r.brand || 'NULL') +
          ' | price=' +
          r.price +
          ' | cat=' +
          r.category_hint,
      ),
    );
  }

  // Check Jaya Grocer brand frequency
  console.log('\n=== Jaya Grocer brand patterns ===');
  const jgBrands = await pool.query(
    "SELECT brand, COUNT(*) as cnt FROM discovered_products WHERE supermarket_id = '3bf3cdaf-ec18-4b8f-95b6-95568f581ee9' GROUP BY brand ORDER BY cnt DESC LIMIT 10",
  );
  jgBrands.rows.forEach((r) => console.log('  ' + r.brand + ': ' + r.cnt));

  // Check AEON brand frequency
  console.log('\n=== AEON brand patterns ===');
  const aeonBrands = await pool.query(
    "SELECT brand, COUNT(*) as cnt FROM discovered_products WHERE supermarket_id = '872ac28c-035b-4e62-91b6-1be41cecb2c9' GROUP BY brand ORDER BY cnt DESC LIMIT 10",
  );
  aeonBrands.rows.forEach((r) => console.log('  ' + r.brand + ': ' + r.cnt));

  await pool.end();
})();
