const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5433,
  database: 'valuetrack',
  user: 'valuetrack',
  password: 'valuetrack',
});

async function main() {
  const sm = await pool.query('SELECT supermarket_id, name FROM supermarkets ORDER BY name');
  console.log('SUPERMARKETS:', JSON.stringify(sm.rows));
  const st = await pool.query('SELECT store_id, supermarket_id, name, opening_hours FROM stores ORDER BY name');
  console.log('STORES:', JSON.stringify(st.rows));
  await pool.end();
}

main().catch(e => { console.error(e.message); process.exit(1); });
