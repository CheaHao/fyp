const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://valuetrack:valuetrack@localhost:5433/valuetrack',
});
pool
  .query(
    `
  SELECT cp.current_price_id, cp.product_listing_id, pl.product_id, pl.supermarket_id, p.name as product_name, s.name as supermarket_name
  FROM current_prices cp
  LEFT JOIN product_listings pl ON cp.product_listing_id = pl.product_listing_id
  LEFT JOIN products p ON pl.product_id = p.product_id
  LEFT JOIN supermarkets s ON pl.supermarket_id = s.supermarket_id
  LIMIT 5
`,
  )
  .then((r) => {
    console.log(JSON.stringify(r.rows, null, 2));
    pool.end();
  })
  .catch((e) => {
    console.error(e.message);
    pool.end();
  });
