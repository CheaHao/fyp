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

  const listings = await client.query(
    'SELECT pl.product_listing_id, pl.supermarket_id, s.name as supermarket FROM product_listings pl JOIN supermarkets s ON s.supermarket_id = pl.supermarket_id WHERE pl.product_id = $1',
    [productId]
  );
  console.log('LISTINGS:', JSON.stringify(listings.rows, null, 2));

  const listingIds = listings.rows.map(r => r.product_listing_id);
  if (listingIds.length > 0) {
    const history = await client.query(
      'SELECT COUNT(*) as count, MIN(observed_at) as earliest, MAX(observed_at) as latest FROM price_histories WHERE product_listing_id = ANY($1)',
      [listingIds]
    );
    console.log('HISTORY:', JSON.stringify(history.rows, null, 2));

    const curr = await client.query(
      'SELECT cp.price, cp.observed_at FROM current_prices cp WHERE cp.product_listing_id = ANY($1)',
      [listingIds]
    );
    console.log('CURRENT PRICES:', JSON.stringify(curr.rows, null, 2));
  }

  const preds = await client.query(
    'SELECT COUNT(*) as count FROM price_predictions WHERE product_id = $1',
    [productId]
  );
  console.log('PREDICTIONS:', JSON.stringify(preds.rows, null, 2));

  await client.end();
}

main().catch(console.error);
