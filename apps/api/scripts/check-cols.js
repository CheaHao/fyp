const { Client } = require('pg');
// Try connecting with the DATABASE_URL from the env loaded by the NestJS app
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const url = process.env.DATABASE_URL;
console.log('DATABASE_URL:', url ? url.replace(/:[^:@]+@/, ':***@') : 'NOT SET');

const c = new Client(url);
c.connect()
  .then(() =>
    c.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name='opendosm_items' ORDER BY ordinal_position",
    ),
  )
  .then((r) => {
    console.log(
      'opendosm_items columns:',
      r.rows.map((x) => x.column_name),
    );
    return c.query('SELECT * FROM drizzle.__drizzle_migrations ORDER BY created_at');
  })
  .then((r) => {
    console.log('Migrations applied:', r.rows.length);
    r.rows.forEach((m) => console.log(' ', m.hash?.substring(0, 20), m.created_at));
    c.end();
  })
  .catch((e) => {
    console.error(e.message);
    c.end();
  });
