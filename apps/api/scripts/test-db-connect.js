const { Client } = require('pg');

const client = new Client({
  host: 'localhost',
  port: 5433,
  database: 'valuetrack',
  user: 'valuetrack',
  password: 'valuetrack',
  connectionTimeoutMillis: 5000,
  ssl: false,
  // force plain auth, no SSL handshake

});

client.connect()
  .then(() => client.query('SELECT NOW() as now, current_database() as db'))
  .then(r => { console.log('Connected:', r.rows[0]); return client.end(); })
  .catch(e => { console.error('Connection error:', e.message, '\nCode:', e.code); process.exit(1); });
