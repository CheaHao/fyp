const { Client } = require('pg');
const c = new Client('postgresql://valuetrack:valuetrack@localhost:5433/valuetrack');
c.connect()
  .then(() =>
    c.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name='price_predictions' ORDER BY ordinal_position",
    ),
  )
  .then((r) => {
    console.log('COLUMNS:', r.rows.map((x) => x.column_name).join(','));
    c.end();
  })
  .catch((e) => {
    console.log('ERR:', e.message);
    c.end();
  });
