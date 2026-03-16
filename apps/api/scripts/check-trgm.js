require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const ext = await pool.query("SELECT extname FROM pg_extension WHERE extname = 'pg_trgm'");
  console.log('pg_trgm:', ext.rows.length > 0 ? 'INSTALLED' : 'NOT INSTALLED');

  if (ext.rows.length === 0) {
    console.log('Creating pg_trgm extension...');
    await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    console.log('pg_trgm extension created');
  }

  await pool.end();
}

main().catch((e) => {
  console.error(e);
  pool.end();
});
