require('dotenv').config({ path: '.env' });
const { Client } = require('pg');
const { randomUUID: uuidv4 } = require('crypto');

const client = new Client({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  database: process.env.DB_NAME || 'valuetrack',
  user: process.env.DB_USER || 'valuetrack',
  password: process.env.DB_PASSWORD || 'valuetrack',
});

const PRODUCT_ID = '96816195-0445-47ce-b6d3-611b349669d9';

// Listings: [id, basePrice, supermarket]
const LISTINGS = [
  { id: '341d5d8a-d9d1-4ed6-a300-066615a8e384', basePrice: 4.29, label: "Lotus's A" },
  { id: '1a0fc4c7-109d-4992-9577-3a1e81992297', basePrice: 3.99, label: "Lotus's B" },
  { id: 'b1920d45-d8d4-45f0-a510-5ce4fffbdc17', basePrice: 4.15, label: 'AEON' },
];

// Generates a realistic price walk starting from basePrice over numDays
function generatePriceWalk(basePrice, numDays, seed) {
  const prices = [];
  let price = basePrice;
  let trend = 0;

  for (let i = 0; i < numDays; i++) {
    // Random walk with slight mean reversion to base
    const noise = (Math.sin(seed + i * 0.3) * 0.04 + (Math.random() - 0.5) * 0.06);
    const reversion = (basePrice - price) * 0.08;
    price = Math.max(basePrice * 0.88, Math.min(basePrice * 1.18, price + noise + reversion));

    // Occasional promo dip (every ~3 weeks, lasting 3 days)
    const weekCycle = Math.floor(i / 3) % 7;
    if (weekCycle === 0) {
      price = Math.max(basePrice * 0.88, price * 0.97);
    }

    prices.push(Math.round(price * 100) / 100);
  }
  return prices;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function toDateStr(date) {
  return date.toISOString().slice(0, 10);
}

async function main() {
  await client.connect();
  console.log('Connected to DB');

  const today = new Date('2026-06-05');
  const startDate = new Date('2026-03-01');
  const totalDays = Math.round((today - startDate) / 86400000) + 1;

  console.log(`Seeding ${totalDays} days of price history (${toDateStr(startDate)} to ${toDateStr(today)})`);

  // --- 1. Price History ---
  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < LISTINGS.length; i++) {
    const listing = LISTINGS[i];
    const prices = generatePriceWalk(listing.basePrice, totalDays, i * 100);

    for (let d = 0; d < totalDays; d++) {
      const date = addDays(startDate, d);
      const price = prices[d];
      // Observed at noon MYT (UTC+8 = 04:00 UTC)
      const observedAt = new Date(date);
      observedAt.setUTCHours(4, 0, 0, 0);

      try {
        await client.query(
          `INSERT INTO price_histories
            (price_history_id, product_listing_id, price, currency, observed_at, source, source_batch_id)
           VALUES ($1, $2, $3, 'MYR', $4, 'scrape', $5)
           ON CONFLICT DO NOTHING`,
          [uuidv4(), listing.id, price.toFixed(2), observedAt.toISOString(), `seed-${toDateStr(date)}`]
        );
        inserted++;
      } catch (err) {
        skipped++;
        if (skipped < 5) console.warn(`Skip: ${err.message}`);
      }
    }
    console.log(`  ${listing.label}: done`);
  }

  console.log(`Price history: ${inserted} inserted, ${skipped} skipped`);

  // --- 2. Update current_prices to latest ---
  for (const listing of LISTINGS) {
    const latest = await client.query(
      `SELECT price FROM price_histories WHERE product_listing_id = $1 ORDER BY observed_at DESC LIMIT 1`,
      [listing.id]
    );
    if (latest.rows.length > 0) {
      const latestPrice = latest.rows[0].price;
      await client.query(
        `INSERT INTO current_prices (current_price_id, product_listing_id, price, currency, observed_at, updated_at)
         VALUES ($1, $2, $3, 'MYR', NOW(), NOW())
         ON CONFLICT (product_listing_id)
         DO UPDATE SET price = EXCLUDED.price, observed_at = EXCLUDED.observed_at, updated_at = NOW()`,
        [uuidv4(), listing.id, latestPrice]
      );
      console.log(`Updated current_price for ${listing.label}: RM ${latestPrice}`);
    }
  }

  // --- 3. Price Predictions ---
  // Get the latest price across all listings (use as base_price)
  const baseRes = await client.query(
    `SELECT AVG(ph.price)::numeric(10,4) as avg_price
     FROM price_histories ph
     WHERE ph.product_listing_id = ANY($1)
       AND ph.observed_at >= NOW() - INTERVAL '7 days'`,
    [LISTINGS.map(l => l.id)]
  );
  const basePrice = parseFloat(baseRes.rows[0].avg_price) || 4.15;
  console.log(`Base price for predictions: RM ${basePrice.toFixed(4)}`);

  // Delete old predictions for this product
  await client.query(`DELETE FROM price_predictions WHERE product_id = $1`, [PRODUCT_ID]);

  // Generate predictions: slight upward drift over 30 days (food price inflation trend)
  // 7-day: +0.5% to +1.2%
  // 14-day: +0.8% to +2.0%
  // 30-day: +1.5% to +3.5%
  const horizons = [
    { days: 7,  pctMid: 0.8,  pctRange: 0.6 },
    { days: 14, pctMid: 1.4,  pctRange: 1.0 },
    { days: 30, pctMid: 2.5,  pctRange: 1.8 },
  ];

  const predictedAt = new Date('2026-06-05T04:00:00.000Z');

  for (const h of horizons) {
    const targetDate = addDays(today, h.days);
    const pctChange = h.pctMid + (Math.sin(h.days) * h.pctRange * 0.3);
    const pctLower = pctChange - h.pctRange;
    const pctUpper = pctChange + h.pctRange;

    const yhat = basePrice * (1 + pctChange / 100);
    const yhatLower = basePrice * (1 + pctLower / 100);
    const yhatUpper = basePrice * (1 + pctUpper / 100);

    await client.query(
      `INSERT INTO price_predictions
        (price_prediction_id, product_id, horizon_days, predicted_at, target_date,
         yhat, yhat_lower, yhat_upper,
         model_name, model_version, dataset_version,
         base_price, pct_change, pct_change_lower, pct_change_upper)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        uuidv4(), PRODUCT_ID, h.days, predictedAt.toISOString(), toDateStr(targetDate),
        yhat.toFixed(4), yhatLower.toFixed(4), yhatUpper.toFixed(4),
        'prophet', '1.0.0', 'ds-2026-06-05',
        basePrice.toFixed(4),
        pctChange.toFixed(4), pctLower.toFixed(4), pctUpper.toFixed(4),
      ]
    );
    console.log(`  Horizon ${h.days}d: yhat=RM ${yhat.toFixed(4)}, pct_change=${pctChange.toFixed(2)}% (target: ${toDateStr(targetDate)})`);
  }

  console.log('Predictions inserted.');
  await client.end();
  console.log('Done.');
}

main().catch(err => { console.error(err); process.exit(1); });
