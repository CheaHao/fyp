require('dotenv').config({ path: '.env' });
const { Client } = require('pg');

const client = new Client({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  database: process.env.DB_NAME || 'valuetrack',
  user: process.env.DB_USER || 'valuetrack',
  password: process.env.DB_PASSWORD || 'valuetrack',
});

async function main() {
  await client.connect();
  const productId = '96816195-0445-47ce-b6d3-611b349669d9';

  const res = await client.query(`
    SELECT DATE(ph.observed_at AT TIME ZONE 'UTC') as date,
           AVG(ph.price)::numeric(10,2) as price,
           ph.currency
    FROM price_histories ph
    JOIN product_listings pl ON pl.product_listing_id = ph.product_listing_id
    WHERE pl.product_id = $1
      AND ph.observed_at >= '2026-05-06'::date
      AND ph.observed_at < ('2026-06-05'::date + interval '1 day')
    GROUP BY DATE(ph.observed_at AT TIME ZONE 'UTC'), ph.currency
    ORDER BY date ASC
  `, [productId]);

  console.log('Daily history rows:', res.rows.length);
  if (res.rows.length > 0) {
    console.log('Sample:', res.rows.slice(0, 3));
  }

  const preds = await client.query(
    'SELECT horizon_days, yhat, pct_change, target_date FROM price_predictions WHERE product_id = $1 ORDER BY horizon_days',
    [productId]
  );
  console.log('Predictions:', JSON.stringify(preds.rows, null, 2));

  await client.end();
}

main().catch(console.error);
